import {
	NodeApiError,
	type IDataObject,
	type IExecuteSingleFunctions,
	type IN8nHttpFullResponse,
	type INodeExecutionData,
	type JsonObject,
} from 'n8n-workflow';

const REDACTED = '[redacted]';

// Values that look like credentials. The API echoes a credential in two places,
// both the request's own key: error 102 ("API Key received in header: <key>")
// and error 144 (a deleted Profile Key). Those are removed as the credential's
// values and by the Ayrshare key shape, four groups of 7 or 8 capital letters
// or digits, which also covers a per-operation Profile Key. JWTs and bearer
// tokens are cheap extra guards. Nothing else is matched, so the API's own
// help text, such as error 189's note on PEM files, stays readable.
const SECRET_PATTERNS = [
	/(API Key received in header:[ \t]*)[^\n]+/gi,
	/\b(?:[A-Z0-9]{7,8}-){3}[A-Z0-9]{7,8}\b/g,
	/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g,
	/\bBearer\s+[\w.~+/=-]{16,}/gi,
];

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
	return result;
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

// The API names the request header a key goes in. In n8n the key is a field of
// the Ayrshare credential, so error text names that field.
const HEADER_FIELDS: ReadonlyArray<readonly [RegExp, string]> = [
	[/\bX-Twitter-OAuth2-Client-Id\b/gi, 'X/Twitter OAuth 2.0 Client ID'],
	[/\bX-Twitter-OAuth2-Client-Secret\b/gi, 'X/Twitter OAuth 2.0 Client Secret'],
	[/\bX-Twitter-OAuth1-Api-Key\b/gi, 'X/Twitter OAuth 1.0a API Key (Deprecated)'],
	[/\bX-Twitter-OAuth1-Api-Secret\b/gi, 'X/Twitter OAuth 1.0a API Secret (Deprecated)'],
];

function headersAsFields(value: string): string {
	let result = value.replace(/\bin the request headers\b/gi, 'in the Ayrshare credential');
	for (const [header, field] of HEADER_FIELDS) {
		result = result.replace(header, field).replace(
			`${field} headers`,
			`${field} fields of the Ayrshare credential`,
		);
	}
	return result;
}

const FIX_X_KEYS =
	"X/Twitter needs one full pair of your own X app keys. In the Ayrshare credential in n8n, fill in the OAuth 2.0 Client ID and Client Secret (recommended), or the OAuth 1.0a API Key and API Secret (deprecated). If you don't use X/Twitter, leave these fields empty.";
const FIX_X_SEARCH_KEYS =
	'In n8n, fill in X/Twitter OAuth 1.0a API Key (Deprecated) and X/Twitter OAuth 1.0a API Secret (Deprecated) in the Ayrshare credential.';

/**
 * What to do in n8n about an error caused by a key, by Ayrshare error code. A
 * `title` replaces an API message that only makes sense to someone who sets the
 * headers. The API's own message stays in the error's details.
 */
const KEY_ERRORS: Readonly<Record<string, { title?: string; fix: string; hideDetails?: boolean }>> = {
	'102': {
		title: "Your Ayrshare API Key isn't valid",
		fix: 'Open the Ayrshare credential in n8n and paste the API Key from Ayrshare Dashboard → Settings → API Key.',
		// only the rejected key, which is removed, or a note about the header
		hideDetails: true,
	},
	'144': {
		title: "The Profile Key isn't valid",
		fix: 'Check the Profile Key in the Ayrshare credential, or in this node if you set one here. It must belong to the same Ayrshare account as the API Key.',
	},
	'419': { fix: FIX_X_KEYS },
	'421': { fix: FIX_X_KEYS },
	'423': { fix: FIX_X_KEYS },
	'431': { title: 'Keyword search needs your own X app keys', fix: FIX_X_SEARCH_KEYS },
};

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
 * platform or under a list key such as `history`, alone or in a list. Their
 * error codes are added to `codes`.
 */
export function collectErrors(body: unknown, codes = new Set<string>()): string[] {
	if (!isObject(body)) return [];
	// a Set, because the API can send one error both keyed and in `errors`
	const lines = new Set<string>();
	const add = (error: IDataObject, prefix?: string) => {
		const line = describe(error, prefix);
		if (line) lines.add(line);
		const code = text(error.code);
		if (code) codes.add(code);
	};
	const nested = Array.isArray(body.errors) ? body.errors : [];
	for (const error of nested) {
		if (!isObject(error)) continue;
		add(error, text(error.platform) ?? text(error.id));
	}
	for (const [key, value] of Object.entries(body)) {
		if (key === 'errors') continue;
		// a list keyed by platform, one entry per item, as Comment Delete sends
		if (Array.isArray(value)) {
			for (const error of value) {
				if (!isApiError(error)) continue;
				// a post sent with a Profile Key comes back in a `posts` list, and
				// each entry lists its own errors
				const name = key === 'posts' ? undefined : key;
				add(error, text(error.platform) ?? name);
				const inner = Array.isArray(error.errors) ? error.errors : [];
				for (const item of inner) if (isObject(item)) add(item, text(item.platform) ?? name);
			}
			continue;
		}
		if (!isApiError(value)) continue;
		add(value, key);
		// a platform's block can list its own errors
		const inner = Array.isArray(value.errors) ? value.errors : [];
		for (const error of inner) if (isObject(error)) add(error, key);
	}
	return [...lines];
}

/**
 * The message and description of a failed Ayrshare request, without credential
 * values, and `summary`: all of it as one text, for an error item.
 */
export function describeApiError(
	body: unknown,
	statusCode: number,
	secrets: string[] = [],
): { message: string; description: string; summary: string } {
	// remove secrets first, so secret-named fields never reach the text and a
	// plain-text body is cut only after its secrets are gone
	const clean = redactBody(body, secrets);
	const own = isObject(clean) ? clean : undefined;
	const nestedCodes = new Set<string>();
	const nested = collectErrors(clean, nestedCodes);
	const keyError = KEY_ERRORS[text(own?.code) ?? ''];
	let message = keyError?.title ?? text(own?.message);
	// with several errors and no message of the response's own, the first error
	// is the title and the description lists them all
	let titleIsListed = false;
	if (message === undefined && nested.length) {
		const more = nested.length - 1;
		titleIsListed = more > 0;
		message = more
			? `${nested[0]} (and ${more} more ${more === 1 ? 'error' : 'errors'})`
			: nested[0];
	}
	if (message === undefined && typeof clean === 'string' && clean.trim() && !/^\s*</.test(clean)) {
		message = clean.trim().slice(0, 300);
	}
	const fallback = `The Ayrshare API returned HTTP ${statusCode}`;
	message ??= fallback;

	const lines: string[] = [];
	if (keyError) lines.push(keyError.fix);
	const details = keyError?.hideDetails ? undefined : detailsOf(own);
	if (details && details !== message) lines.push(details);
	for (const line of nested) if (line !== message) lines.push(line);
	// what to do about a key that only some of the networks reported, once each
	for (const nestedCode of nestedCodes) {
		const fix = KEY_ERRORS[nestedCode]?.fix;
		if (fix && !lines.includes(fix)) lines.push(fix);
	}
	const code = own?.code !== undefined ? `Ayrshare error code ${text(own.code)}, ` : '';
	lines.push(`${code}HTTP ${statusCode}`);

	// the title, unless the lines already hold it, then the lines, without
	// repeating the status that the fallback title already gives
	const summary = titleIsListed ? [...lines] : [message, ...lines];
	if (message === fallback && summary[summary.length - 1] === `HTTP ${statusCode}`) summary.pop();

	return {
		message: redactText(headersAsFields(message), secrets),
		description: redactText(headersAsFields(lines.join('\n')), secrets),
		summary: redactText(headersAsFields(summary.join('\n')), secrets),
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

/** Whether the node is set to continue on fail. False if n8n can't say. */
function continuesOnFail(context: IExecuteSingleFunctions): boolean {
	try {
		return context.continueOnFail();
	} catch {
		return false;
	}
}

/**
 * Builds the node error for a failed Ayrshare request.
 *
 * With "Continue On Fail" on, n8n outputs a failed item as
 * `{ "error": <error message> }` and drops the description, so the message is
 * then the whole summary: title, details, per-network errors and error code.
 * When the node stops on the error, the message stays the short title, and the
 * rest shows as the description under it.
 */
export async function apiError(
	context: IExecuteSingleFunctions,
	body: unknown,
	statusCode: number,
): Promise<NodeApiError> {
	const secrets = await credentialSecrets(context);
	const described = describeApiError(body, statusCode, secrets);
	const { description } = described;
	const message = continuesOnFail(context) ? described.summary : described.message;
	const response = isObject(body)
		? body
		: typeof body === 'string'
			? { message: body }
			: { body: body ?? null };
	const error = new NodeApiError(context.getNode(), redactBody(response, secrets) as JsonObject, {
		message,
		description,
		httpCode: String(statusCode),
	});
	// NodeApiError swaps a message that contains a Node.js error code anywhere,
	// such as ETIMEDOUT in a media download error or EEXIST in "preexisting",
	// for its own general text, so the API's text is set again
	error.message = message;
	return error;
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
