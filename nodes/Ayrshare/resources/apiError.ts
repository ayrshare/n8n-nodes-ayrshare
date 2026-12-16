import {
	NodeApiError,
	type IDataObject,
	type IExecuteSingleFunctions,
	type IN8nHttpFullResponse,
	type INodeExecutionData,
	type JsonObject,
} from 'n8n-workflow';

const REDACTED = '[redacted]';

// Names of values that are secret, as they appear in URLs, headers and JSON text.
const SECRET_NAMES =
	'api[-_]?key|api[-_]?secret|profile[-_]?key|access[-_]?token|refresh[-_]?token|oauth[-_]?token|client[-_]?secret|secret|password';

// Values that look like credentials. Ayrshare API and Profile Keys are four
// groups of 7 or 8 capital letters or digits; the others are JWTs, bearer and
// basic auth tokens and PEM keys. A matched prefix such as `token=` is kept.
const SECRET_PATTERNS = [
	/(API Key received in header:\s*)\S+/gi,
	// `name=value` in a URL, or `name="value"` in an OAuth header
	new RegExp(`\\b((?:${SECRET_NAMES}|token|key)=["']?)[^&\\s"']+`, 'gi'),
	// `"name": "value"` in JSON text, for names that end in a secret name too (such
	// as `xClientSecret`); escaped characters in the value are part of it
	new RegExp(
		`("[\\w-]*(?:${SECRET_NAMES}|token|authorization)"\\s*:\\s*")(?:[^"\\\\]|\\\\.)*`,
		'gi',
	),
	// `Name: value` in a header, such as X-Twitter-OAuth2-Client-Secret
	new RegExp(`\\b((?:${SECRET_NAMES})\\s*:\\s*)[^\\s,;"']+`, 'gi'),
	/\b(Authorization\s*:\s*(?:Basic|Bearer)\s+)[^\s,;"']+/gi,
	/\b(?:[A-Z0-9]{7,8}-){3}[A-Z0-9]{7,8}\b/g,
	/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g,
	/\bBearer\s+[\w.~+/=-]{16,}/gi,
	/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
];

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** True when base64 text decodes to bytes holding a colon, as `user:password` does. */
function decodesToPair(value: string): boolean {
	let bits = 0;
	let count = 0;
	for (const char of value.replace(/=+$/, '')) {
		const index = BASE64.indexOf(char);
		if (index < 0) return false;
		bits = ((bits << 6) | index) & 0xffff;
		count += 6;
		if (count >= 8) {
			count -= 8;
			if (((bits >> count) & 0xff) === 0x3a) return true;
		}
	}
	return false;
}

// A Basic auth value, in any case of `Basic`: base64 that decodes to
// `user:password`. Plain text such as "Basic Authentication" does not decode to
// a pair, so it stays readable.
const BASIC_AUTH = /\b(basic\s+)([A-Za-z0-9+/]{4,}={0,2})(?![\w+/=])/gi;

// Keys whose values are never shown, at any depth of an error response: these
// names and names that end in them, such as `clientSecret` or `access_token`.
const SECRET_KEYS =
	/(api[-_]?key|profile[-_]?key|authorization|token|secret|private[-_]?key|password)$/i;

function isObject(value: unknown): value is IDataObject {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Removes credential values from text: the given values, and anything that looks like one. */
export function redactText(text: string, secrets: string[] = []): string {
	let result = text;
	for (const secret of secrets) {
		if (secret.length >= 6) result = result.split(secret).join(REDACTED);
	}
	for (const pattern of SECRET_PATTERNS) {
		result = result.replace(pattern, (match: string, prefix?: unknown) =>
			typeof prefix === 'string' ? `${prefix}${REDACTED}` : REDACTED,
		);
	}
	return result.replace(BASIC_AUTH, (match: string, prefix: string, value: string) =>
		decodesToPair(value) ? `${prefix}${REDACTED}` : match,
	);
}

/** A copy of an error response with credential values removed, for the error's details. */
export function redactBody(value: unknown, secrets: string[] = [], depth = 0): unknown {
	if (typeof value === 'string') return redactText(value, secrets);
	if (depth > 20) return undefined;
	if (Array.isArray(value)) return value.map((item) => redactBody(item, secrets, depth + 1));
	if (!isObject(value)) return value;
	const copy: IDataObject = {};
	for (const [key, item] of Object.entries(value)) {
		// a key can hold a secret too, as in a response keyed by Profile Key;
		// number repeats so two redacted keys don't overwrite each other
		let name = redactText(key, secrets);
		for (let n = 2; name !== key && name in copy; n++) name = `${redactText(key, secrets)} ${n}`;
		copy[name] = SECRET_KEYS.test(key)
			? REDACTED
			: (redactBody(item, secrets, depth + 1) as IDataObject);
	}
	return copy;
}

function text(value: unknown): string | undefined {
	if (value === undefined || value === null || value === '') return undefined;
	if (typeof value === 'string') return value.trim() || undefined;
	if (typeof value === 'number' || typeof value === 'boolean') return String(value);
	return JSON.stringify(value);
}

/** True for an Ayrshare error object: `{status: "error", code, message, ...}`. */
function isApiError(value: unknown): value is IDataObject {
	return (
		isObject(value) &&
		(value.status === 'error' || (value.code !== undefined && 'message' in value))
	);
}

/** Text ending in one full stop. */
function sentence(value: string): string {
	let result = value.trimEnd();
	while (result.endsWith('.')) result = result.slice(0, -1).trimEnd();
	return `${result}.`;
}

/** An error's details: `details`, or `detail`, where the API puts X's own explanation. */
function detailsOf(error: IDataObject | undefined): string | undefined {
	return text(error?.details ?? error?.detail);
}

/**
 * One line for an error: its message, details and code, prefixed with where it
 * came from. None for a block with none of them.
 */
function describe(error: IDataObject, prefix?: string): string | undefined {
	const parts: string[] = [];
	const message = text(error.message);
	const details = detailsOf(error);
	if (message) parts.push(sentence(message));
	if (details && details !== message) parts.push(sentence(details));
	if (error.code !== undefined) parts.push(`(code ${text(error.code)})`);
	if (!parts.length) return undefined;
	const line = parts.join(' ');
	return prefix ? `${prefix}: ${line}` : line;
}

/**
 * The errors inside an Ayrshare response, each as one line: the response's own
 * error, the per-platform errors of an `errors` list, and errors keyed by
 * platform or under a list key such as `history`.
 */
export function collectErrors(body: unknown): string[] {
	if (!isObject(body)) return [];
	// a Set, because the API can send one error both keyed and in `errors`
	const lines = new Set<string>();
	const add = (line: string | undefined) => line && lines.add(line);
	const nested = Array.isArray(body.errors) ? body.errors : [];
	for (const error of nested) {
		if (!isObject(error)) continue;
		add(describe(error, text(error.platform) ?? text(error.id)));
	}
	for (const [key, value] of Object.entries(body)) {
		if (key === 'errors' || !isApiError(value)) continue;
		add(describe(value, key));
		// a platform's block can list its own errors
		const inner = Array.isArray(value.errors) ? value.errors : [];
		for (const error of inner) if (isObject(error)) add(describe(error, key));
	}
	return [...lines];
}

/** The message and description of a failed Ayrshare request, without credential values. */
export function describeApiError(
	body: unknown,
	statusCode: number,
	secrets: string[] = [],
): { message: string; description: string } {
	// remove secrets first, so secret-named fields never reach the text and a
	// plain-text body is cut only after its secrets are gone
	const clean = redactBody(body, secrets);
	const own = isObject(clean) ? clean : undefined;
	const nested = collectErrors(clean);
	let message = text(own?.message) ?? (nested.length === 1 ? nested[0] : undefined);
	if (message === undefined && typeof clean === 'string' && clean.trim() && !/^\s*</.test(clean)) {
		message = clean.trim().slice(0, 300);
	}
	message ??= `The Ayrshare API returned HTTP ${statusCode}`;

	const lines: string[] = [];
	const details = detailsOf(own);
	if (details && details !== message) lines.push(details);
	for (const line of nested) if (line !== message) lines.push(line);
	const code = own?.code !== undefined ? `Ayrshare error code ${text(own.code)}, ` : '';
	lines.push(`${code}HTTP ${statusCode}`);

	return {
		message: redactText(message, secrets),
		description: redactText(lines.join('\n'), secrets),
	};
}

// The credential fields whose values are secret. Settings such as the allowed
// domains are left out, so they are not blanked out of links in error text.
const SECRET_CREDENTIAL_FIELDS = ['apiKey', 'profileKey', 'xClientSecret', 'xApiKey', 'xApiSecret'];

/** The credential values to keep out of error text. */
async function credentialSecrets(context: IExecuteSingleFunctions): Promise<string[]> {
	try {
		const credentials = await context.getCredentials('ayrshareApi');
		return SECRET_CREDENTIAL_FIELDS.map((field) => credentials[field])
			.filter((value): value is string => typeof value === 'string')
			.map((value) => value.trim())
			.filter((value) => value.length >= 6);
	} catch {
		return [];
	}
}

/** Builds the node error for a failed Ayrshare request. */
export async function apiError(
	context: IExecuteSingleFunctions,
	body: unknown,
	statusCode: number,
): Promise<NodeApiError> {
	const secrets = await credentialSecrets(context);
	const { message, description } = describeApiError(body, statusCode, secrets);
	const response = isObject(body)
		? body
		: typeof body === 'string'
			? { message: body }
			: { body: body ?? null };
	return new NodeApiError(context.getNode(), redactBody(response, secrets) as JsonObject, {
		message,
		description,
		httpCode: String(statusCode),
	});
}

/**
 * Runs first on every operation's response. The node asks n8n not to throw on
 * an HTTP error status, so the response body reaches this function, which
 * throws an error that shows the API's message, details and error code.
 *
 * n8n splits a JSON array body into one item per element only for an operation
 * with no postReceive. Every operation now has this one, so it does the same
 * split, and a successful response keeps the shape it had without the check.
 */
export async function throwOnApiError(
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
	response: IN8nHttpFullResponse,
): Promise<INodeExecutionData[]> {
	// any status outside 2xx, including a redirect n8n did not follow
	if (response.statusCode < 200 || response.statusCode >= 300) {
		throw await apiError(this, response.body, response.statusCode);
	}
	const body: unknown = response.body;
	if (Array.isArray(body) && items.length === 1 && (items[0].json as unknown) === body) {
		return (body as IDataObject[]).map((json) => ({ json }));
	}
	return items;
}
