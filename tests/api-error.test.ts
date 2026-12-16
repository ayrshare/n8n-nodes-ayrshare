import { describe, expect, it } from 'vitest';
import type {
	IDataObject,
	IExecuteSingleFunctions,
	IN8nHttpFullResponse,
	INodeExecutionData,
	INodePropertyOptions,
	INodePropertyRouting,
} from 'n8n-workflow';
import { Ayrshare } from '../nodes/Ayrshare/Ayrshare.node';
import {
	describeApiError,
	redactBody,
	redactText,
	throwOnApiError,
} from '../nodes/Ayrshare/resources/apiError';

// fake values, built at run time so secret scanners don't flag them
const API_KEY = ['AB12CD34', 'EF56GH78', 'IJ90KL12', 'MN34OP56'].join('-');
const PROFILE_KEY = ['pk', 'fake', 'value', '1234'].join('-');
const BEARER = ['fakebearer', 'token', 'value'].join('.');

function context(credentials: IDataObject = { apiKey: API_KEY, profileKey: PROFILE_KEY }) {
	return {
		getNode: () => ({ name: 'Ayrshare', type: 'CUSTOM.ayrshare', typeVersion: 1 }),
		getCredentials: async () => credentials,
	} as unknown as IExecuteSingleFunctions;
}

async function thrown(body: unknown, statusCode: number) {
	const response = { body, statusCode, headers: {} } as IN8nHttpFullResponse;
	try {
		await throwOnApiError.call(context(), [], response);
	} catch (error) {
		return error as {
			message: string;
			description: string;
			httpCode: string;
			errorResponse?: unknown;
		};
	}
	throw new Error('expected an error');
}

describe('every operation', () => {
	const node = new Ayrshare().description;
	const operations = node.properties
		.filter((p) => p.name === 'operation')
		.flatMap((p) => p.options as Array<INodePropertyOptions & { routing?: INodePropertyRouting }>);

	it('asks n8n to hand error responses to the node', () => {
		expect(node.requestDefaults?.ignoreHttpStatusErrors).toBe(true);
	});

	it('runs the API error check first, so an error response is never output as data', () => {
		expect(operations.length).toBeGreaterThan(90);
		for (const operation of operations) {
			expect(operation.routing?.output?.postReceive?.[0], String(operation.value)).toBe(
				throwOnApiError,
			);
		}
	});
});

describe('throwOnApiError', () => {
	it('passes a successful response through', async () => {
		const items: INodeExecutionData[] = [{ json: { status: 'success' } }];
		const response = {
			body: { status: 'success' },
			statusCode: 200,
			headers: {},
		} as IN8nHttpFullResponse;
		expect(await throwOnApiError.call(context(), items, response)).toBe(items);
	});

	it('splits a successful array body into one item per element, as n8n does by default', async () => {
		const body = [{ id: 'a' }, { id: 'b' }];
		const response = { body, statusCode: 200, headers: {} } as IN8nHttpFullResponse;
		expect(await throwOnApiError.call(context(), [{ json: body as never }], response)).toEqual([
			{ json: { id: 'a' } },
			{ json: { id: 'b' } },
		]);
	});

	it('shows the details and the error code, not only the general message', async () => {
		const error = await thrown(
			{
				action: 'boost',
				status: 'error',
				code: 418,
				message: 'Unable to boost post. Please try again.',
				details: 'No TikTok ad account is connected.',
			},
			400,
		);
		expect(error.message).toBe('Unable to boost post. Please try again.');
		expect(error.description).toBe(
			'No TikTok ad account is connected.\nAyrshare error code 418, HTTP 400',
		);
		expect(error.httpCode).toBe('400');
	});

	it('lists each platform of a nested errors list', async () => {
		const error = await thrown(
			{
				status: 'error',
				errors: [
					{
						action: 'post',
						status: 'error',
						code: 156,
						message: 'Not linked',
						platform: 'instagram',
					},
					{
						action: 'post',
						status: 'error',
						code: 272,
						message: 'Too long',
						details: 'Max 280',
						platform: 'twitter',
					},
				],
				postIds: [{ status: 'success', platform: 'facebook', id: '1' }],
				id: 'post-1',
			},
			400,
		);
		expect(error.message).toBe('The Ayrshare API returned HTTP 400');
		expect(error.description).toBe(
			'instagram: Not linked. (code 156)\ntwitter: Too long. Max 280. (code 272)\nHTTP 400',
		);
	});

	it('uses the only nested error as the message', async () => {
		const error = await thrown(
			{ status: 'error', errors: [{ code: 156, message: 'Not linked', platform: 'tiktok' }] },
			400,
		);
		expect(error.message).toBe('tiktok: Not linked. (code 156)');
		expect(error.description).toBe('HTTP 400');
	});

	it('shows errors keyed by platform or list key', async () => {
		const error = await thrown(
			{
				facebook: { status: 'error', code: 186, message: 'Post not found' },
				instagram: { id: 'ok' },
			},
			400,
		);
		expect(error.message).toBe('facebook: Post not found. (code 186)');
		const history = await thrown(
			{ history: { status: 'error', code: 221, message: 'History not found' }, count: 0 },
			400,
		);
		expect(history.message).toBe('history: History not found. (code 221)');
	});

	it("shows a platform block's own errors", async () => {
		const error = await thrown(
			{
				linkedin: {
					status: 'error',
					code: 101,
					message: 'Missing',
					errors: [{ code: 7, message: 'Inner', details: 'More' }],
				},
				status: 'error',
				code: 101,
			},
			400,
		);
		expect(error.description).toBe(
			'linkedin: Missing. (code 101)\nlinkedin: Inner. More. (code 7)\nAyrshare error code 101, HTTP 400',
		);
	});

	it('shows details that are an object or a list as JSON', async () => {
		const error = await thrown(
			{ status: 'error', code: 101, message: 'Bad', details: { field: 'post' } },
			400,
		);
		expect(error.description).toBe('{"field":"post"}\nAyrshare error code 101, HTTP 400');
	});

	it('handles a rate limit', async () => {
		const error = await thrown(
			{ action: 'request', status: 'error', code: 105, message: 'Too many requests' },
			429,
		);
		expect(error).toMatchObject({ message: 'Too many requests', httpCode: '429' });
		expect(error.description).toBe('Ayrshare error code 105, HTTP 429');
	});

	it('handles a body that is not JSON', async () => {
		expect((await thrown('<html><body>502 Bad Gateway</body></html>', 502)).message).toBe(
			'The Ayrshare API returned HTTP 502',
		);
		expect((await thrown('Payload too large', 413)).message).toBe('Payload too large');
		expect((await thrown(undefined, 500)).message).toBe('The Ayrshare API returned HTTP 500');
	});
});

describe('credential values in errors', () => {
	it('removes the credential values and anything that looks like a key or token', async () => {
		const error = await thrown(
			{
				status: 'error',
				code: 144,
				message: `Profile Key ${PROFILE_KEY} not found`,
				details: `Key ${API_KEY} with Bearer ${BEARER} and eyJhbGciOiJI.eyJzdWIiOjF9.c2ln`,
			},
			403,
		);
		const shown = `${error.message}\n${error.description}`;
		for (const secret of [API_KEY, PROFILE_KEY, BEARER, 'eyJhbGciOiJI'])
			expect(shown).not.toContain(secret);
		expect(shown).toContain('[redacted]');
		expect(JSON.stringify(error.errorResponse ?? {})).not.toContain(PROFILE_KEY);
	});

	it('removes the API key the API echoes back, and key-like values in an echoed URL', () => {
		expect(redactText('API Key received in header: some-other-key')).toBe(
			'API Key received in header: [redacted]',
		);
		expect(redactText('GET /api/history?apiKey=abc123&limit=5&access_token=zzz')).toBe(
			'GET /api/history?apiKey=[redacted]&limit=5&access_token=[redacted]',
		);
	});

	it('removes secret fields from the response kept with the error', () => {
		const body = redactBody({
			message: 'x',
			profileKey: 'a',
			nested: [{ apiKey: 'b', Authorization: 'c', ok: 1 }],
		});
		expect(body).toEqual({
			message: 'x',
			profileKey: '[redacted]',
			nested: [{ apiKey: '[redacted]', Authorization: '[redacted]', ok: 1 }],
		});
	});

	it('removes fields named after the credential secrets or ending in a secret name', () => {
		const body = redactBody({
			clientSecret: 'a',
			client_secret: 'b',
			xClientSecret: 'c',
			xApiKey: 'd',
			xApiSecret: 'e',
			oauthToken: 'f',
			field: 'post',
		});
		expect(body).toEqual({
			clientSecret: '[redacted]',
			client_secret: '[redacted]',
			xClientSecret: '[redacted]',
			xApiKey: '[redacted]',
			xApiSecret: '[redacted]',
			oauthToken: '[redacted]',
			field: 'post',
		});
	});

	it('removes secret fields from the error text too', () => {
		const { description } = describeApiError(
			{ message: 'x', details: { token: 'abc123xyzSECRET', clientSecret: 's3cr3tvalue' } },
			400,
		);
		expect(description).not.toContain('abc123xyzSECRET');
		expect(description).not.toContain('s3cr3tvalue');
		expect(description).toContain('"token":"[redacted]"');
		expect(description).toContain('"clientSecret":"[redacted]"');
	});

	it('removes a key from a long plain-text body before cutting it', () => {
		const key = ['ABCDEFGH', 'IJKLMNOP', 'QRSTUVWX', 'YZ012345'].join('-');
		const { message } = describeApiError(`${'x'.repeat(290)} ${key}`, 500);
		expect(message).not.toMatch(/ABCDEFGH|IJKLMNOP/);
	});

	it('removes a key used as an object key in the response kept with the error', () => {
		const key = ['ABCDEFGH', 'IJKLMNOP', 'QRSTUVWX', 'YZ012345'].join('-');
		expect(JSON.stringify(redactBody({ [key]: { status: 'error' } }))).not.toContain(key);
	});

	it('keeps an ordinary mention of a bearer token', () => {
		expect(redactText('Bearer token missing')).toBe('Bearer token missing');
	});

	it('removes a key whose groups have 7 characters', () => {
		const key = ['ABCDEFG', 'HIJKLMN', 'OPQRSTU', 'VWXYZ01'].join('-');
		expect(redactText(`profile ${key} not found`)).toBe('profile [redacted] not found');
	});

	it('keeps settings that are not secret, such as the allowed domains, in error text', async () => {
		const response = {
			body: { status: 'error', code: 163, message: 'See https://www.ayrshare.com/docs/apis/post' },
			statusCode: 400,
			headers: {},
		} as IN8nHttpFullResponse;
		const error = await throwOnApiError
			.call(context({ apiKey: API_KEY, allowedDomains: 'ayrshare.com' }), [], response)
			.catch((e: { message: string }) => e);
		expect((error as { message: string }).message).toContain('https://www.ayrshare.com/docs');
	});

	it('removes a PEM private key and leaves ordinary IDs alone', () => {
		expect(redactText('-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY----- done')).toBe(
			'[redacted] done',
		);
		const ids = 'post 0Tq4hCYkx2oNE9bf0EBv, ref 7d6a4a15c75e00ee79dac6075ac51502fc77116b';
		expect(redactText(ids)).toBe(ids);
	});

	it('gives the same text without credentials when it has none to remove', () => {
		const { message, description } = describeApiError(
			{ status: 'error', code: 1, message: 'Hi' },
			400,
		);
		expect({ message, description }).toEqual({
			message: 'Hi',
			description: 'Ayrshare error code 1, HTTP 400',
		});
	});
});
