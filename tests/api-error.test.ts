import { describe, expect, it } from 'vitest';
import type {
	IDataObject,
	IExecuteSingleFunctions,
	IN8nHttpFullResponse,
	INodeExecutionData,
	INodePropertyOptions,
	INodePropertyRouting,
} from 'n8n-workflow';
import { AyrshareApi } from '../credentials/AyrshareApi.credentials';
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

function context(
	credentials: IDataObject = { apiKey: API_KEY, profileKey: PROFILE_KEY },
	continueOnFail = false,
) {
	return {
		getNode: () => ({ name: 'Ayrshare', type: 'CUSTOM.ayrshare', typeVersion: 1 }),
		getCredentials: async () => credentials,
		continueOnFail: () => continueOnFail,
	} as unknown as IExecuteSingleFunctions;
}

async function thrown(body: unknown, statusCode: number, continueOnFail = false) {
	const response = { body, statusCode, headers: {} } as IN8nHttpFullResponse;
	try {
		await throwOnApiError.call(context(undefined, continueOnFail), [], response);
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
		// the first error is the title, so the title says what went wrong
		expect(error.message).toBe('instagram: Not linked. (code 156) (and 1 more error)');
		expect(error.description).toBe(
			'instagram: Not linked. (code 156)\ntwitter: Too long. Max 280. (code 272)\nHTTP 400',
		);
	});

	it('counts the other errors in the title when there are several', () => {
		const errors = ['a', 'b', 'c'].map((platform) => ({ platform, code: 1, message: 'Failed' }));
		expect(describeApiError({ status: 'error', errors }, 400).message).toBe(
			'a: Failed. (code 1) (and 2 more errors)',
		);
		// a message of the response's own stays the title
		expect(describeApiError({ status: 'error', message: 'Post failed', errors }, 400).message).toBe(
			'Post failed',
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

	it('shows each error of a list keyed by platform, as Comment Delete sends', async () => {
		const failed = (commentId: string) => ({
			code: 328,
			action: 'comments',
			status: 'error',
			message: 'Error deleting comments. Please verify the comments are still available.',
			commentId,
		});
		const error = await thrown(
			{ status: 'error', code: 328, linkedin: [failed('urn:li:comment:1'), failed('2')] },
			400,
		);
		expect(error.message).toBe(
			'linkedin: Error deleting comments. Please verify the comments are still available. (code 328)',
		);
		expect(error.description).toBe('Ayrshare error code 328, HTTP 400');

		const mixed = await thrown(
			{
				status: 'error',
				facebook: [{ action: 'delete', status: 'success', id: '1' }],
				linkedin: [{ status: 'error', code: 328, message: 'Gone' }],
				bluesky: [{ status: 'error', code: 7, message: 'Other' }],
			},
			400,
		);
		expect(mixed.message).toBe('linkedin: Gone. (code 328) (and 1 more error)');
		expect(mixed.description).toBe(
			'linkedin: Gone. (code 328)\nbluesky: Other. (code 7)\nHTTP 400',
		);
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

	it("shows X's own explanation, which the API sends as `detail`", async () => {
		const { message, description } = describeApiError(
			{
				status: 'error',
				errors: [
					{ platform: 'twitter', code: 416, message: 'No API credits.', detail: 'Buy credits.' },
				],
			},
			400,
		);
		expect(`${message}\n${description}`).toContain('Buy credits.');
	});

	it('shows an error the API sends twice only once, and uses its message as the title', () => {
		const error = { status: 'error', code: 134, message: 'Duplicate post' };
		const { message, description } = describeApiError(
			{ ...error, twitter: error, errors: [{ ...error, platform: 'twitter' }] },
			400,
		);
		expect(message).toBe('Duplicate post');
		expect(description.match(/twitter: Duplicate post/g)).toHaveLength(1);
	});

	it('leaves out a network block that has no message of its own', () => {
		const { message, description } = describeApiError(
			{ youtube: { views: 1, status: 'error', errors: [{ code: 193, message: 'Quota' }] } },
			400,
		);
		expect(message).toBe('youtube: Quota. (code 193)');
		expect(description).not.toMatch(/youtube: $/m);
	});

	it('throws a status outside 2xx, such as a redirect n8n did not follow', async () => {
		expect((await thrown('', 304)).httpCode).toBe('304');
	});

	it('handles a body that is not JSON', async () => {
		expect((await thrown('<html><body>502 Bad Gateway</body></html>', 502)).message).toBe(
			'The Ayrshare API returned HTTP 502',
		);
		expect((await thrown('Payload too large', 413)).message).toBe('Payload too large');
		expect((await thrown(undefined, 500)).message).toBe('The Ayrshare API returned HTTP 500');
	});
});

// With "Continue On Fail" on, n8n turns the error into an item that holds only
// the error's message, as `{ "error": message }`, so the reason must be in it
describe('Continue On Fail', () => {
	const boost = {
		status: 'error',
		code: 405,
		message: 'Unable to boost post',
		details: 'No TikTok ad account is connected.',
	};

	it('puts the details and the error code in the message', async () => {
		const error = await thrown(boost, 400, true);
		expect(error.message).toBe(
			'Unable to boost post\nNo TikTok ad account is connected.\nAyrshare error code 405, HTTP 400',
		);
		expect(error.description).toBe(
			'No TikTok ad account is connected.\nAyrshare error code 405, HTTP 400',
		);
	});

	it('keeps the usual title when Continue On Fail is off', async () => {
		const error = await thrown(boost, 400);
		expect(error.message).toBe('Unable to boost post');
		expect(error.description).toBe(
			'No TikTok ad account is connected.\nAyrshare error code 405, HTTP 400',
		);
	});

	it('lists every error once when there are several', async () => {
		const error = await thrown(
			{
				status: 'error',
				errors: [
					{ platform: 'instagram', code: 139, message: 'Media Error' },
					{ platform: 'snapchat', code: 339, message: 'Snapchat Error' },
				],
			},
			400,
			true,
		);
		expect(error.message).toBe(
			'instagram: Media Error. (code 139)\nsnapchat: Snapchat Error. (code 339)\nHTTP 400',
		);
	});

	it("doesn't add a bare status line under the general title", async () => {
		expect((await thrown('<html>502</html>', 502, true)).message).toBe(
			'The Ayrshare API returned HTTP 502',
		);
		expect((await thrown({ status: 'error', code: 101 }, 400, true)).message).toBe(
			'The Ayrshare API returned HTTP 400\nAyrshare error code 101, HTTP 400',
		);
	});

	it('keeps credential values out of the message', async () => {
		const error = await thrown(
			{
				status: 'error',
				code: 101,
				message: 'Bad key',
				details: `API Key received in header: ${API_KEY}`,
			},
			403,
			true,
		);
		expect(error.message).not.toContain(API_KEY);
		expect(error.message).toContain('[redacted]');
		// with nothing after the phrase, the next line is kept
		const bare = await thrown(
			{ status: 'error', code: 102, message: 'Bad key', details: 'API Key received in header:' },
			401,
			true,
		);
		expect(bare.message).toContain('Ayrshare error code 102, HTTP 401');
	});

	it('keeps the usual title if n8n cannot say whether Continue On Fail is on', async () => {
		const response = { body: boost, statusCode: 400, headers: {} } as IN8nHttpFullResponse;
		const bare = {
			getNode: () => ({ name: 'Ayrshare', type: 'CUSTOM.ayrshare', typeVersion: 1 }),
			getCredentials: async () => ({}),
			continueOnFail: () => {
				throw new Error('not available');
			},
		} as unknown as IExecuteSingleFunctions;
		const error = (await throwOnApiError
			.call(bare, [], response)
			.catch((e: unknown) => e)) as Error;
		expect(error.message).toBe('Unable to boost post');
	});
});

describe('error text with a Node.js error code', () => {
	it("keeps the API's text when it contains a Node.js error code", async () => {
		const download = {
			status: 'error',
			code: 138,
			message: 'Error downloading media',
			details: 'Request failed: connect ETIMEDOUT 10.0.0.1:443',
		};
		expect((await thrown(download, 400, true)).message).toBe(
			'Error downloading media\nRequest failed: connect ETIMEDOUT 10.0.0.1:443\nAyrshare error code 138, HTTP 400',
		);
		const duplicate = {
			status: 'error',
			errors: ['x', 'bluesky'].map((platform) => ({
				platform,
				code: 137,
				message: 'Duplicate of a preexisting post',
			})),
		};
		expect((await thrown(duplicate, 400)).message).toBe(
			'x: Duplicate of a preexisting post. (code 137) (and 1 more error)',
		);
		expect(
			(await thrown({ status: 'error', message: 'getaddrinfo ENOTFOUND cdn.example.com' }, 400))
				.message,
		).toBe('getaddrinfo ENOTFOUND cdn.example.com');
	});
});

describe('credential values in errors', () => {
	it("removes the credential's X secrets wherever the API echoes them", async () => {
		const x = {
			xClientSecret: 'plainxsecret',
			xApiKey: 'plainxapikey',
			xApiSecret: 'plainxapisecret',
		};
		const response = {
			body: {
				status: 'error',
				message: `bad ${x.xClientSecret}`,
				details: `keys ${x.xApiKey} ${x.xApiSecret}`,
				[x.xApiKey]: { status: 'error', message: 'keyed' },
			},
			statusCode: 401,
			headers: {},
		} as IN8nHttpFullResponse;
		const error = (await throwOnApiError
			.call(context({ apiKey: API_KEY, ...x }), [], response)
			.catch((e: unknown) => e)) as {
			message: string;
			description: string;
			errorResponse: unknown;
		};
		const shown = `${error.message}\n${error.description}\n${JSON.stringify(error.errorResponse)}`;
		for (const secret of Object.values(x)) expect(shown).not.toContain(secret);
	});

	it('numbers redacted object keys, so two errors keyed by a key are both kept', () => {
		const one = ['AAAAAAA', 'BBBBBBB', 'CCCCCCC', 'DDDDDDD'].join('-');
		const two = ['EEEEEEE', 'FFFFFFF', 'GGGGGGG', 'HHHHHHH'].join('-');
		const body = redactBody({ [one]: { message: 'first' }, [two]: { message: 'second' } });
		expect(Object.values(body as IDataObject)).toHaveLength(2);
	});

	it('keeps lowercase words that only look like a key, such as a file name', () => {
		const url = 'https://cdn.example.com/blog/weekend-shopping-holiday-specials.jpg';
		expect(redactText(url)).toBe(url);
	});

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
		expect(error.errorResponse).toBeDefined();
		expect(JSON.stringify(error.errorResponse)).not.toContain(PROFILE_KEY);
	});

	it('removes the whole API key the API echoes back in error 102, spaces included', () => {
		expect(redactText('API Key received in header: some other key\nnext line')).toBe(
			'API Key received in header: [redacted]\nnext line',
		);
	});

	it("keeps the API's own help text, such as error 189's note on PEM files", () => {
		const texts = [
			'Include the entire private.key file including -----BEGIN RSA PRIVATE KEY----- and -----END RSA PRIVATE KEY-----.',
			'Client secret: missing or invalid',
			'Missing parameter key=value',
			'Basic Authentication is not supported',
		];
		for (const text of texts) expect(redactText(text)).toBe(text);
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

	it('leaves ordinary IDs alone', () => {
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

describe('errors about keys name the n8n field, not the request header', () => {
	const describeError = (body: IDataObject, status = 400) =>
		describeApiError({ status: 'error', ...body }, status);

	it('explains an invalid API Key', () => {
		const error = describeError(
			{
				code: 102,
				message:
					"API Key not valid. Please be sure to send a Header Authorization containing 'Bearer API_KEY'. https://www.ayrshare.com/docs/apis/overview#authorization",
				details: 'API Key received in header: abcd',
			},
			403,
		);
		expect(error.message).toBe("Your Ayrshare API Key isn't valid");
		expect(error.description).toBe(
			'Open the Ayrshare credential in n8n and paste the API Key from Ayrshare Dashboard → Settings → API Key.\nAyrshare error code 102, HTTP 403',
		);
		expect(error.summary).not.toMatch(/header|bearer/i);
	});

	it('explains an invalid Profile Key and keeps the details', () => {
		const error = describeError(
			{
				code: 144,
				message: 'The Profile Key is invalid. Please verify correct Profile Key is being used.',
				details: 'User profile was deleted on 2026-12-01',
			},
			403,
		);
		expect(error.message).toBe("The Profile Key isn't valid");
		expect(error.description).toContain('Check the Profile Key in the Ayrshare credential');
		expect(error.description).toContain('User profile was deleted on 2026-12-01');
	});

	it('names the missing X field of a half-filled pair', () => {
		const error = describeError({
			code: 419,
			message:
				'You provided X-Twitter-OAuth2-Client-Id but not X-Twitter-OAuth2-Client-Secret. OAuth 2.0 requires both. Missing: X-Twitter-OAuth2-Client-Secret.',
		});
		expect(error.message).toBe(
			'You provided X/Twitter OAuth 2.0 Client ID but not X/Twitter OAuth 2.0 Client Secret. OAuth 2.0 requires both. Missing: X/Twitter OAuth 2.0 Client Secret.',
		);
		expect(error.description).toContain('one full pair of your own X app keys');
	});

	it('says where the X keys go when none are set, also for one network of several', () => {
		const message =
			"X/Twitter operations require your own API credentials. Send your X app's Client ID and Client Secret in the X-Twitter-OAuth2-Client-Id and X-Twitter-OAuth2-Client-Secret headers.";
		const alone = describeError({ code: 419, message });
		const nested = describeError({ errors: [{ platform: 'twitter', code: 419, message }] });
		for (const error of [alone, nested]) {
			expect(error.message).toContain(
				'in the X/Twitter OAuth 2.0 Client ID and X/Twitter OAuth 2.0 Client Secret fields of the Ayrshare credential.',
			);
			expect(error.description).toContain('one full pair of your own X app keys');
		}
		expect(nested.message).toMatch(/^twitter: /);
		expect(
			describeError({ code: 419, message: 'Please provide your keys in the request headers.' }).message,
		).toBe('Please provide your keys in the Ayrshare credential.');
	});

	it('gives the advice once when a post fails on X and on another network', () => {
		const x = { platform: 'twitter', code: 419, message: 'X needs keys' };
		const instagram = { platform: 'instagram', code: 138, message: 'Bad image' };
		const advice = /one full pair of your own X app keys/g;
		for (const body of [
			{ errors: [instagram, x] },
			{ errors: [x, instagram], twitter: { status: 'error', ...x } },
			{ code: 419, message: 'X needs keys', errors: [x, instagram] },
		]) {
			const error = describeError(body);
			expect(error.description).toContain('twitter: X needs keys. (code 419)');
			expect(error.description).toContain('instagram: Bad image. (code 138)');
			expect(error.description.match(advice)).toHaveLength(1);
			expect(error.summary.match(advice)).toHaveLength(1);
			expect(error.description).toMatch(/HTTP 400$/);
		}
		expect(describeError({ errors: [instagram] }).description).toBe('HTTP 400');
	});

	it('shows why a post sent with a Profile Key failed', () => {
		const post = (errors: IDataObject[]) => ({ status: 'error', errors, postIds: [], id: 'abc' });
		const instagram = { platform: 'instagram', code: 156, message: 'Instagram is not linked' };
		const x = { platform: 'twitter', code: 419, message: 'X needs keys' };
		const one = describeError({ posts: [post([instagram])] });
		expect(one.message).toBe('instagram: Instagram is not linked. (code 156)');
		const two = describeError({ posts: [post([instagram, x])] });
		expect(two.message).toBe('instagram: Instagram is not linked. (code 156) (and 1 more error)');
		expect(two.description).toContain('twitter: X needs keys. (code 419)');
		expect(two.description).toContain('one full pair of your own X app keys');
		// an entry that failed as a whole
		const whole = describeError({ posts: [{ status: 'error', code: 137, message: 'Duplicate' }] });
		expect(whole.message).toBe('Duplicate. (code 137)');
	});

	it('asks for the older X pair for keyword search', () => {
		const error = describeError({ code: 431, message: 'Keyword search requires BYOK' }, 403);
		expect(error.message).toBe('Keyword search needs your own X app keys');
		expect(error.description).toContain('X/Twitter OAuth 1.0a API Key (Deprecated)');
	});

	it('names every key header by the label its credential field has', async () => {
		const credential = new AyrshareApi();
		const fields = credential.properties.filter((p) => p.name.startsWith('x'));
		expect(fields).toHaveLength(4);
		for (const field of fields) {
			const sent = await credential.authenticate({ apiKey: 'k', [field.name]: 'v' }, { url: '/' });
			const header = Object.keys(sent.headers!).find((name) => name.startsWith('X-'))!;
			expect(describeError({ code: 1, message: `Missing: ${header}` }).message).toBe(
				`Missing: ${field.displayName}`,
			);
		}
	});

	it('tells X/Twitter users which pairs exist, above the fields, and never sends the note', async () => {
		const credential = new AyrshareApi();
		const names = credential.properties.map((p) => p.name);
		const note = credential.properties.find((p) => p.type === 'notice')!;
		expect(names.indexOf(note.name)).toBe(names.indexOf('xClientId') - 1);
		expect(note.displayName).toMatch(/OAuth 2\.0.*Client ID and Client Secret/);
		expect(note.displayName).toMatch(/OAuth 1\.0a.*API Key and API Secret/);
		const sent = await credential.authenticate({ apiKey: 'k', [note.name]: 'x' }, { url: '/' });
		expect(sent.headers).toEqual({ Authorization: 'Bearer k' });
	});

	it('leaves other errors as the API wrote them', () => {
		const error = describeError({ code: 101, message: 'Missing or incorrect parameters' });
		expect(error.message).toBe('Missing or incorrect parameters');
		expect(error.description).toBe('Ayrshare error code 101, HTTP 400');
	});

	it('gives a clear message when the credential test fails', () => {
		const rules = new AyrshareApi().test.rules!;
		expect(rules.map((r) => r.properties)).toEqual([
			expect.objectContaining({ value: 403, message: expect.stringMatching(/Profile Key.*suspended/) }),
			expect.objectContaining({ value: 400, message: expect.stringContaining('Client Secret') }),
		]);
	});
});
