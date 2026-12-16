/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { Ayrshare } from '../nodes/Ayrshare/Ayrshare.node';
// Vite serves these files as text, so the docs checks need no file-system import.
import readmeText from '../README.md?raw';
import changelogText from '../CHANGELOG.md?raw';
import packageJson from '../package.json';
import { WEBHOOK_ACTION_OPTIONS } from '../nodes/Ayrshare/resources/webhook';
import { MESSAGE_PLATFORM_OPTIONS } from '../nodes/Ayrshare/resources/message';
import { SOCIAL_ID_PLATFORM_OPTIONS } from '../nodes/Ayrshare/resources/history';
import { AyrshareApi } from '../credentials/AyrshareApi.credentials';
import { pathParameter, validateRequestPath } from '../nodes/Ayrshare/resources/requestPath';
import { omitBlankNextCursor } from '../nodes/Ayrshare/resources/message/nextCursor';
import {
	SESSION_ID_PATTERN,
	sendOptionalProfileKey,
	validateSessionId,
} from '../nodes/Ayrshare/resources/profiles/linkSession';
import type {
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	INodeProperties,
	INodePropertyCollection,
	INodePropertyOptions,
} from 'n8n-workflow';
import { injectDomainRestrictionFields, isDomainAllowed } from 'n8n-workflow';

const node = new Ayrshare();
const props = node.description.properties;

function resourceOptions(): string[] {
	const resource = props.find((p) => p.name === 'resource')!;
	return (resource.options as INodePropertyOptions[]).map((o) => o.value as string);
}

function operationsFor(resource: string): INodePropertyOptions[] {
	const op = props.find(
		(p) =>
			p.name === 'operation' &&
			(p.displayOptions?.show?.resource as string[])?.includes(resource),
	)!;
	return op.options as INodePropertyOptions[];
}

function routingOf(resource: string, operation: string) {
	const opt = operationsFor(resource).find((o) => o.value === operation)!;
	return (opt as INodePropertyOptions & { routing: { request: { method: string; url: string } } })
		.routing.request;
}

function fieldsFor(resource: string, operation: string): INodeProperties[] {
	return props.filter(
		(p) =>
			(p.displayOptions?.show?.resource as string[] | undefined)?.includes(resource) &&
			(p.displayOptions?.show?.operation as string[] | undefined)?.includes(operation),
	);
}

// Every body property an operation can send, including those inside collections
// and fixed collections, the way n8n's declarative routing walks them.
function bodyPropsFor(operation: string, resource = 'profiles'): string[] {
	const out: string[] = [];
	const walk = (list: Array<INodeProperties | INodePropertyCollection>) => {
		for (const item of list) {
			if ('values' in item) {
				walk(item.values);
				continue;
			}
			const onlyFor = item.displayOptions?.show?.['/operation'] as string[] | undefined;
			if (onlyFor && !onlyFor.includes(operation)) continue;
			if (item.routing?.send?.type === 'body' && typeof item.routing.send.property === 'string') {
				out.push(item.routing.send.property);
			}
			if (item.options && (item.type === 'collection' || item.type === 'fixedCollection')) {
				walk(item.options as Array<INodeProperties | INodePropertyCollection>);
			}
		}
	};
	walk(fieldsFor(resource, operation));
	return out;
}

export function expectAlphabetized(options: INodePropertyOptions[] | INodeProperties[]) {
	// n8n lint sorts option labels case-insensitively, so mirror that here
	const labels = options.map((o) =>
		'displayName' in o ? (o.displayName as string) : (o.name as string),
	);
	const sorted = [...labels].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
	expect(labels).toEqual(sorted);
}

describe('node basics', () => {
	it('uses the Ayrshare base URL', () => {
		expect(node.description.requestDefaults?.baseURL).toBe('https://api.ayrshare.com/api');
	});
	it('requires the ayrshareApi credential', () => {
		expect(node.description.credentials).toEqual([{ name: 'ayrshareApi', required: true }]);
	});
	it('credential tests against /user', () => {
		const cred = new AyrshareApi();
		expect(cred.test.request.url).toBe('/user');
		expect(cred.test.request.baseURL).toBe('https://api.ayrshare.com/api');
	});
	it('authenticate sends Bearer auth and omits optional headers when fields are empty', async () => {
		const cred = new AyrshareApi();
		const result = await cred.authenticate(
			{ apiKey: 'test-key', profileKey: '', xApiKey: '', xApiSecret: '' },
			{ url: '/user', headers: { Accept: 'application/json' } },
		);
		expect(result.headers).toEqual({
			Accept: 'application/json',
			Authorization: 'Bearer test-key',
		});
		// the literal string "undefined" in Profile-Key causes Ayrshare error 144
		expect(Object.keys(result.headers!)).not.toContain('Profile-Key');
		expect(Object.keys(result.headers!)).not.toContain('X-Twitter-OAuth1-Api-Key');
		expect(Object.keys(result.headers!)).not.toContain('X-Twitter-OAuth1-Api-Secret');
		expect(Object.keys(result.headers!)).not.toContain('X-Twitter-OAuth2-Client-Id');
		expect(Object.keys(result.headers!)).not.toContain('X-Twitter-OAuth2-Client-Secret');
	});
	it('authenticate sends optional headers when fields are set', async () => {
		const cred = new AyrshareApi();
		const result = await cred.authenticate(
			{ apiKey: 'test-key', profileKey: 'pk-1', xApiKey: 'xk-1', xApiSecret: 'xs-1' },
			{ url: '/user' },
		);
		expect(result.headers).toMatchObject({
			Authorization: 'Bearer test-key',
			'Profile-Key': 'pk-1',
			'X-Twitter-OAuth1-Api-Key': 'xk-1',
			'X-Twitter-OAuth1-Api-Secret': 'xs-1',
		});
	});
});

describe('post resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('post'));
	it('routes create/delete/get/retry correctly', () => {
		expect(routingOf('post', 'create')).toMatchObject({ method: 'POST', url: '/post' });
		expect(routingOf('post', 'delete')).toMatchObject({ method: 'DELETE', url: '/post' });
		expect(routingOf('post', 'get').url).toContain('/post/{{encodeURIComponent(String($parameter.postId).trim())}}');
		expect(routingOf('post', 'retry')).toMatchObject({ method: 'PUT', url: '/post/retry' });
	});

	it('offers random post text and media on Post Create for testing', () => {
		const extra = fieldsFor('post', 'create').find((f) => f.name === 'additionalFields')!;
		const options = extra.options as INodeProperties[];
		expectAlphabetized(options);
		for (const name of ['randomPost', 'randomMediaUrl']) {
			const option = options.find((o) => o.name === name)!;
			expect(option).toMatchObject({ type: 'boolean', default: false });
			expect(option.routing?.send).toEqual({ type: 'body', property: name });
		}
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('post')));
});

describe('history resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('history'));
	it('routes correctly', () => {
		expect(routingOf('history', 'getAll')).toMatchObject({ method: 'GET', url: '/history' });
		expect(routingOf('history', 'get').url).toContain('/history/{{encodeURIComponent(String($parameter.postId).trim())}}');
		expect(routingOf('history', 'getByPlatform').url).toContain('/history/{{encodeURIComponent(String($parameter.platform).trim())}}');
		expect(routingOf('history', 'getBySocialId')).toMatchObject({
			method: 'GET',
			url: '=/history/{{encodeURIComponent(String($parameter.socialId).trim())}}',
			qs: { searchPlatformId: true },
		});
	});
	it('Get by Social ID requires the ID and sends the platform as the "platform" query parameter', () => {
		const fields = fieldsFor('history', 'getBySocialId');
		expect(fields.map((f) => f.name).sort()).toEqual(['socialId', 'socialIdPlatform']);
		for (const f of fields) expect(f.required).toBe(true);
		const platform = fields.find((f) => f.name === 'socialIdPlatform')!;
		expect(platform.routing?.send).toMatchObject({ type: 'query', property: 'platform' });
	});
	it('Get by Social ID offers only the platforms the API can look up', () => {
		expect(SOCIAL_ID_PLATFORM_OPTIONS.map((o) => o.value).sort()).toEqual(
			['facebook', 'instagram', 'linkedin', 'threads', 'tiktok', 'twitter', 'youtube'],
		);
		expectAlphabetized(SOCIAL_ID_PLATFORM_OPTIONS);
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('history')));
});

describe('analytics resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('analytics'));
	it('routes correctly', () => {
		expect(routingOf('analytics', 'getPost')).toMatchObject({ method: 'POST', url: '/analytics/post' });
		expect(routingOf('analytics', 'getSocial')).toMatchObject({ method: 'POST', url: '/analytics/social' });
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('analytics')));
});

describe('comments resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('comments'));
	it('routes correctly', () => {
		expect(routingOf('comments', 'create')).toMatchObject({ method: 'POST', url: '/comments' });
		expect(routingOf('comments', 'getAll').url).toContain('/comments/{{encodeURIComponent(String($parameter.postId).trim())}}');
		expect(routingOf('comments', 'reply').url).toContain('/comments/reply/{{encodeURIComponent(String($parameter.commentId).trim())}}');
		expect(routingOf('comments', 'delete').method).toBe('DELETE');
		expect(routingOf('comments', 'delete').url).toContain('/comments/{{encodeURIComponent(String($parameter.postId).trim())}}');
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('comments')));
});

describe('media resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('media'));
	it('routes correctly', () => {
		expect(routingOf('media', 'verifyUrl')).toMatchObject({ method: 'POST', url: '/media/urlExists' });
		expect(routingOf('media', 'getAll')).toMatchObject({ method: 'GET', url: '/media' });
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('media')));
});

describe('profiles resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('profiles'));
	it('routes correctly', () => {
		expect(routingOf('profiles', 'create')).toMatchObject({ method: 'POST', url: '/profiles' });
		expect(routingOf('profiles', 'getAll')).toMatchObject({ method: 'GET', url: '/profiles' });
		expect(routingOf('profiles', 'generateJwtUrl')).toMatchObject({ method: 'POST', url: '/profiles/generateJWT' });
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('profiles')));
});

describe('credential X BYO support', () => {
	const X_HEADERS = [
		'X-Twitter-OAuth1-Api-Key',
		'X-Twitter-OAuth1-Api-Secret',
		'X-Twitter-OAuth2-Client-Id',
		'X-Twitter-OAuth2-Client-Secret',
	];
	const field = (name: string) => new AyrshareApi().properties.find((p) => p.name === name)!;
	const authenticate = (fields: Record<string, string>, url = '/post') =>
		new AyrshareApi().authenticate({ apiKey: 'test-key', profileKey: '', ...fields }, { url });

	it('keeps the deprecated X API Key pair fields under their stored names', () => {
		const cred = new AyrshareApi();
		const names = cred.properties.map((p) => p.name);
		expect(names).toContain('xApiKey');
		expect(names).toContain('xApiSecret');
	});
	it('exposes optional X OAuth 2.0 Client ID and Client Secret fields, with only the secret masked', () => {
		for (const name of ['xClientId', 'xClientSecret']) {
			const f = field(name);
			expect(f.type).toBe('string');
			expect(f.required).toBeFalsy();
			expect(f.default).toBe('');
		}
		// X shows the Client ID in every authorize URL, so it is not a secret.
		expect(field('xClientId').typeOptions?.password).toBeFalsy();
		expect(field('xClientSecret').typeOptions?.password).toBe(true);
		expect(field('xClientId').description).toContain('X-Twitter-OAuth2-Client-Id');
		expect(field('xClientSecret').description).toContain('X-Twitter-OAuth2-Client-Secret');
	});
	it('lists the OAuth 2.0 pair before the deprecated API Key pair', () => {
		const names = new AyrshareApi().properties.map((p) => p.name);
		expect(names.indexOf('xClientId')).toBeLessThan(names.indexOf('xApiKey'));
		expect(names.indexOf('xClientSecret')).toBeLessThan(names.indexOf('xApiKey'));
	});
	it('marks the OAuth 1.0a API Key pair deprecated until X turns it off on March 31, 2027', () => {
		for (const name of ['xApiKey', 'xApiSecret']) {
			expect(field(name).displayName).toContain('Deprecated');
			expect(field(name).description).toContain('March 31, 2027');
		}
	});
	it('warns in the field help that half a pair fails every request', () => {
		// The API checks X header pairs on every route, so half a pair fails non-X calls too.
		expect(field('xClientId').description).toMatch(/every request fails with error 419/);
		expect(field('xApiKey').description).toMatch(/every request fails with error 419/);
	});
	it('says in the field help what happens when both pairs are set', () => {
		// Backend: an X account still on OAuth 1.0a keeps using the API Key pair and is
		// not moved to OAuth 2.0 while a request carries that pair.
		expect(field('xApiKey').description).toMatch(/both pairs/i);
		expect(field('xApiKey').description).toMatch(/do not move to OAuth 2\.0/);
	});
	it('sends the OAuth 2.0 headers when the Client ID and Secret are set', async () => {
		const result = await authenticate({ xClientId: 'cid-1', xClientSecret: 'csec-1' });
		expect(result.headers).toEqual({
			Authorization: 'Bearer test-key',
			'X-Twitter-OAuth2-Client-Id': 'cid-1',
			'X-Twitter-OAuth2-Client-Secret': 'csec-1',
		});
	});
	it('never sends an empty or blank X header', async () => {
		const result = await authenticate({
			xApiKey: '',
			xApiSecret: '   ',
			xClientId: '',
			xClientSecret: ' \t ',
		});
		for (const header of X_HEADERS) {
			expect(Object.keys(result.headers!)).not.toContain(header);
		}
	});
	it('omits the X headers when the X fields are missing from the credential data', async () => {
		const result = await authenticate({});
		for (const header of X_HEADERS) {
			expect(Object.keys(result.headers!)).not.toContain(header);
		}
	});
	it('sends a numeric X value as text rather than dropping it', async () => {
		const result = await new AyrshareApi().authenticate(
			{ apiKey: 'test-key', xClientId: 12345, xClientSecret: 'csec-1' },
			{ url: '/post' },
		);
		expect(result.headers!['X-Twitter-OAuth2-Client-Id']).toBe('12345');
	});
	it('trims surrounding whitespace from pasted X values', async () => {
		const result = await authenticate({ xClientId: ' cid-1\n', xClientSecret: '\tcsec-1 ' });
		expect(result.headers!['X-Twitter-OAuth2-Client-Id']).toBe('cid-1');
		expect(result.headers!['X-Twitter-OAuth2-Client-Secret']).toBe('csec-1');
	});
	it('sends half a pair as set, so the API can name the missing header', async () => {
		const result = await authenticate({ xClientId: 'cid-1' });
		expect(result.headers!['X-Twitter-OAuth2-Client-Id']).toBe('cid-1');
		expect(Object.keys(result.headers!)).not.toContain('X-Twitter-OAuth2-Client-Secret');
	});
	it('sends both pairs when both are set, as the field help describes', async () => {
		const result = await authenticate({
			xApiKey: 'xk-1',
			xApiSecret: 'xs-1',
			xClientId: 'cid-1',
			xClientSecret: 'csec-1',
		});
		expect(result.headers).toMatchObject({
			'X-Twitter-OAuth1-Api-Key': 'xk-1',
			'X-Twitter-OAuth1-Api-Secret': 'xs-1',
			'X-Twitter-OAuth2-Client-Id': 'cid-1',
			'X-Twitter-OAuth2-Client-Secret': 'csec-1',
		});
	});
	it('keeps an operation-set Profile-Key ahead of the credential when X fields are set', async () => {
		const result = await new AyrshareApi().authenticate(
			{
				apiKey: 'test-key',
				profileKey: 'credential-profile',
				xClientId: 'cid-1',
				xClientSecret: 'csec-1',
			},
			{ url: '/profiles', headers: { 'Profile-Key': 'operation-target-profile' } },
		);
		expect(result.headers!['Profile-Key']).toBe('operation-target-profile');
		expect(result.headers!['X-Twitter-OAuth2-Client-Id']).toBe('cid-1');
	});
});

describe('profile generate JWT URL and X keys', () => {
	it('sends no X keys in the body, so they never clash with the credential headers (error 434)', () => {
		const bodyProps = bodyPropsFor('generateJwtUrl');
		expect(bodyProps).toEqual(expect.arrayContaining(['profileKey', 'domain']));
		for (const key of ['twitterApiKey', 'twitterApiSecret', 'twitterClientId', 'twitterClientSecret']) {
			expect(bodyProps).not.toContain(key);
		}
	});
	it('carries the credential X Client ID and Secret as headers on the generateJWT call', async () => {
		const result = await new AyrshareApi().authenticate(
			{ apiKey: 'test-key', profileKey: '', xClientId: 'cid-1', xClientSecret: 'csec-1' },
			{ url: routingOf('profiles', 'generateJwtUrl').url, method: 'POST' },
		);
		expect(result.headers).toMatchObject({
			'X-Twitter-OAuth2-Client-Id': 'cid-1',
			'X-Twitter-OAuth2-Client-Secret': 'csec-1',
		});
	});
});

describe('media verify URL body param', () => {
	it('sends the media URL as body property "mediaUrl" (verified against live API)', () => {
		const urlField = props.find(
			(p) =>
				p.name === 'url' &&
				(p.displayOptions?.show?.resource as string[])?.includes('media'),
		)!;
		expect(urlField.routing?.send).toMatchObject({ type: 'body', property: 'mediaUrl' });
	});
});

describe('post resource extensions', () => {
	it('routes update and copy correctly', () => {
		expect(routingOf('post', 'update')).toMatchObject({ method: 'PATCH', url: '/post' });
		expect(routingOf('post', 'copy')).toMatchObject({ method: 'POST', url: '/post/copy' });
	});
});

describe('validate resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('validate'));
	it('routes correctly', () => {
		expect(routingOf('validate', 'checkLength')).toMatchObject({ method: 'POST', url: '/validate/postLength' });
		expect(routingOf('validate', 'moderate')).toMatchObject({ method: 'POST', url: '/validate/moderation' });
		expect(routingOf('validate', 'validatePost')).toMatchObject({ method: 'POST', url: '/validate/post' });
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('validate')));
});

describe('user resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('user'));
	it('routes correctly', () => {
		expect(routingOf('user', 'get')).toMatchObject({ method: 'GET', url: '/user' });
		expect(routingOf('user', 'getPinterestBoards')).toMatchObject({ method: 'GET', url: '/user/details/pinterest' });
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('user')));
});

describe('autoSchedule resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('autoSchedule'));
	it('routes correctly', () => {
		expect(routingOf('autoSchedule', 'deleteSchedule')).toMatchObject({ method: 'DELETE', url: '/auto-schedule/delete' });
		expect(routingOf('autoSchedule', 'getPending')).toMatchObject({ method: 'GET', url: '/auto-schedule/pending' });
		expect(routingOf('autoSchedule', 'list')).toMatchObject({ method: 'GET', url: '/auto-schedule/list' });
		expect(routingOf('autoSchedule', 'set')).toMatchObject({ method: 'POST', url: '/auto-schedule/set' });
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('autoSchedule')));
});

describe('webhook resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('webhook'));
	it('routes correctly', () => {
		expect(routingOf('webhook', 'getHistory')).toMatchObject({ method: 'GET', url: '/hook/history' });
		expect(routingOf('webhook', 'list')).toMatchObject({ method: 'GET', url: '/hook/webhook' });
		expect(routingOf('webhook', 'register')).toMatchObject({ method: 'POST', url: '/hook/webhook' });
		expect(routingOf('webhook', 'unregister')).toMatchObject({ method: 'DELETE', url: '/hook/webhook' });
		expect(routingOf('webhook', 'rotateSecret')).toMatchObject({ method: 'POST', url: '/hook/webhook/secret' });
	});
	it('offers every documented webhook action, alphabetized', () => {
		expect(WEBHOOK_ACTION_OPTIONS.map((o) => o.value).sort()).toEqual(
			['ads', 'automations', 'batch', 'comments', 'demo', 'feed', 'mentions', 'messages', 'scheduled', 'social', 'suspended'],
		);
		expectAlphabetized(WEBHOOK_ACTION_OPTIONS);
	});
	it('Rotate Signing Secret sends only a required, masked "secret" in the body', () => {
		expect(bodyPropsFor('rotateSecret', 'webhook')).toEqual(['secret']);
		const secret = fieldsFor('webhook', 'rotateSecret').find((f) => f.name === 'secret')!;
		expect(secret.required).toBe(true);
		expect(secret.typeOptions?.password).toBe(true);
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('webhook')));
});

describe('link resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('link'));
	it('routes correctly', () => {
		expect(routingOf('link', 'create')).toMatchObject({ method: 'POST', url: '/links' });
		expect(routingOf('link', 'getAnalytics').url).toContain('/links/{{encodeURIComponent(String($parameter.linkId).trim())}}');
		expect(routingOf('link', 'update').method).toBe('PUT');
		expect(routingOf('link', 'update').url).toContain('/links/{{encodeURIComponent(String($parameter.linkId).trim())}}');
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('link')));
});

describe('media resource extensions', () => {
	it('routes metadata, upload URL, upload, resize correctly', () => {
		expect(routingOf('media', 'getMetadata')).toMatchObject({ method: 'GET', url: '/media/meta' });
		expect(routingOf('media', 'getUploadUrl')).toMatchObject({ method: 'GET', url: '/media/uploadUrl' });
		expect(routingOf('media', 'upload')).toMatchObject({ method: 'POST', url: '/media/upload' });
		expect(routingOf('media', 'resize')).toMatchObject({ method: 'POST', url: '/media/resize' });
	});
	it('operations remain alphabetized', () => expectAlphabetized(operationsFor('media')));
});

describe('analytics resource extensions', () => {
	it('routes new operations correctly', () => {
		expect(routingOf('analytics', 'getInstagramOnlineFollowers')).toMatchObject({ method: 'GET', url: '/analytics/getInstagramOnlineFollowers' });
		expect(routingOf('analytics', 'getYouTubePlaylists')).toMatchObject({ method: 'GET', url: '/analytics/youTubePlaylists' });
	});
	it('operations remain alphabetized', () => expectAlphabetized(operationsFor('analytics')));
});

describe('message resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('message'));
	it('routes correctly', () => {
		expect(routingOf('message', 'getAll').url).toContain('/messages/{{encodeURIComponent(String($parameter.platform).trim())}}');
		expect(routingOf('message', 'send').method).toBe('POST');
		expect(routingOf('message', 'send').url).toContain('/messages/{{encodeURIComponent(String($parameter.platform).trim())}}');
		expect(routingOf('message', 'updateStatus').method).toBe('PUT');
		expect(routingOf('message', 'updateStatus').url).toContain('/messages/{{encodeURIComponent(String($parameter.platform).trim())}}/{{encodeURIComponent(String($parameter.conversationId).trim())}}');
		expect(routingOf('message', 'getAutoResponse')).toMatchObject({ method: 'GET', url: '/messages/autoresponse' });
		expect(routingOf('message', 'setAutoResponse')).toMatchObject({ method: 'POST', url: '/messages/autoresponse' });
	});
	it('offers WhatsApp alongside Facebook, Instagram and X, alphabetized', () => {
		expect(MESSAGE_PLATFORM_OPTIONS.map((o) => o.value)).toEqual(['facebook', 'instagram', 'whatsapp', 'twitter']);
		expectAlphabetized(MESSAGE_PLATFORM_OPTIONS);
	});
	it('Get Many can page with the next cursor and caps Limit at the API maximum of 100', () => {
		const extra = fieldsFor('message', 'getAll').find((f) => f.name === 'additionalFields')!;
		const options = extra.options as INodeProperties[];
		const next = options.find((o) => o.name === 'next')!;
		expect(next.routing?.send).toMatchObject({ type: 'query', property: 'next' });
		expect(next.default).toBe('');
		const limit = options.find((o) => o.name === 'limit')!;
		expect(limit.typeOptions?.maxValue).toBe(100);
		expectAlphabetized(options);
	});
	it('Update Status sends only the values the API accepts (active or archived)', () => {
		const status = fieldsFor('message', 'updateStatus').find((f) => f.name === 'status')!;
		expect((status.options as INodePropertyOptions[]).map((o) => o.value)).toEqual(['active', 'archived']);
		expect(status.default).toBe('archived');
		expect(status.routing?.send).toMatchObject({ type: 'body', property: 'status' });
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('message')));
});

describe('review resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('review'));
	it('routes correctly', () => {
		expect(routingOf('review', 'get').url).toContain('/reviews/{{encodeURIComponent(String($parameter.reviewId).trim())}}');
		expect(routingOf('review', 'getAll')).toMatchObject({ method: 'GET', url: '/reviews' });
		expect(routingOf('review', 'reply')).toMatchObject({ method: 'POST', url: '/reviews' });
		expect(routingOf('review', 'deleteReply')).toMatchObject({ method: 'DELETE', url: '/reviews' });
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('review')));
});

describe('hashtag resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('hashtag'));
	it('routes correctly', () => {
		expect(routingOf('hashtag', 'autoAdd')).toMatchObject({ method: 'POST', url: '/hashtags/auto' });
		expect(routingOf('hashtag', 'checkBanned')).toMatchObject({ method: 'GET', url: '/hashtags/banned' });
		expect(routingOf('hashtag', 'recommend')).toMatchObject({ method: 'GET', url: '/hashtags/recommend' });
		expect(routingOf('hashtag', 'search')).toMatchObject({ method: 'GET', url: '/hashtags/search' });
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('hashtag')));
});

describe('generate resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('generate'));
	it('routes correctly', () => {
		expect(routingOf('generate', 'altText')).toMatchObject({ method: 'POST', url: '/generate/altText' });
		expect(routingOf('generate', 'postText')).toMatchObject({ method: 'POST', url: '/generate/post' });
		expect(routingOf('generate', 'rewrite')).toMatchObject({ method: 'POST', url: '/generate/rewrite' });
		expect(routingOf('generate', 'sentiment')).toMatchObject({ method: 'POST', url: '/generate/sentiment' });
		expect(routingOf('generate', 'transcribeVideo')).toMatchObject({ method: 'POST', url: '/generate/transcription' });
		expect(routingOf('generate', 'translate')).toMatchObject({ method: 'POST', url: '/generate/translate' });
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('generate')));
});

describe('profiles resource extensions', () => {
	it('routes update, delete, unlink correctly', () => {
		expect(routingOf('profiles', 'update')).toMatchObject({ method: 'PATCH', url: '/profiles' });
		expect(routingOf('profiles', 'deleteProfile')).toMatchObject({ method: 'DELETE', url: '/profiles' });
		expect(routingOf('profiles', 'unlinkSocial')).toMatchObject({ method: 'DELETE', url: '/profiles/social' });
	});
	it('update/delete/unlink send the target Profile-Key header', () => {
		for (const op of ['update', 'deleteProfile', 'unlinkSocial']) {
			const opt = operationsFor('profiles').find((o) => o.value === op)! as INodePropertyOptions & {
				routing: { request: { headers?: Record<string, string> } };
			};
			expect(opt.routing.request.headers?.['Profile-Key']).toBe('={{$parameter.targetProfileKey}}');
		}
	});
	it('operations remain alphabetized', () => expectAlphabetized(operationsFor('profiles')));
});

describe('brand resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('brand'));
	it('routes correctly', () => {
		expect(routingOf('brand', 'getByUser')).toMatchObject({ method: 'GET', url: '/brand/byUser' });
		expect(routingOf('brand', 'searchKeyword')).toMatchObject({ method: 'GET', url: '/listen/keyword' });
		expect(routingOf('brand', 'searchPages').url).toContain('/brand/search/{{encodeURIComponent(String($parameter.platform).trim())}}');
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('brand')));
});

describe('automation resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('automation'));
	it('routes correctly', () => {
		expect(routingOf('automation', 'create')).toMatchObject({ method: 'POST', url: '/automations' });
		expect(routingOf('automation', 'deleteAutomation').method).toBe('DELETE');
		expect(routingOf('automation', 'deleteAutomation').url).toContain('/automations/{{encodeURIComponent(String($parameter.automationId).trim())}}');
		expect(routingOf('automation', 'get').url).toContain('/automations/{{encodeURIComponent(String($parameter.automationId).trim())}}');
		expect(routingOf('automation', 'getActivity').url).toContain('/automations/{{encodeURIComponent(String($parameter.automationId).trim())}}/activity');
		expect(routingOf('automation', 'getAll')).toMatchObject({ method: 'GET', url: '/automations' });
		expect(routingOf('automation', 'update').method).toBe('PUT');
		expect(routingOf('automation', 'update').url).toContain('/automations/{{encodeURIComponent(String($parameter.automationId).trim())}}');
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('automation')));
});

describe('brand getByUser query serialization', () => {
	it('sends platforms with bracket syntax (verified against live API)', () => {
		const f = props.find(
			(p) =>
				p.name === 'platforms' &&
				(p.displayOptions?.show?.resource as string[])?.includes('brand'),
		)!;
		expect(f.routing?.send).toMatchObject({ type: 'query', property: 'platforms[]' });
	});
});

describe('credential Profile-Key precedence', () => {
	it('does not override an operation-set Profile-Key header (e.g. Profile Delete target)', async () => {
		const cred = new AyrshareApi();
		const result = await cred.authenticate(
			{ apiKey: 'test-key', profileKey: 'credential-profile', xApiKey: '', xApiSecret: '' },
			{ url: '/profiles', headers: { 'Profile-Key': 'operation-target-profile' } },
		);
		expect(result.headers!['Profile-Key']).toBe('operation-target-profile');
	});
	it('applies the credential Profile-Key when no operation header is set', async () => {
		const cred = new AyrshareApi();
		const result = await cred.authenticate(
			{ apiKey: 'test-key', profileKey: 'credential-profile', xApiKey: '', xApiSecret: '' },
			{ url: '/user' },
		);
		expect(result.headers!['Profile-Key']).toBe('credential-profile');
	});
});

describe('utils additions', () => {
	it('user getLookups routes correctly', () => {
		expect(routingOf('user', 'getLookups')).toMatchObject({ method: 'GET', url: '/user/lookups' });
	});
	it('post getRedditFlair and getInstagramCollaborators route correctly', () => {
		expect(routingOf('post', 'getRedditFlair').url).toContain('/post/redditFlair/{{encodeURIComponent(String($parameter.subreddit).trim())}}');
		expect(routingOf('post', 'getInstagramCollaborators').url).toContain('/post/collaborators/{{encodeURIComponent(String($parameter.postId).trim())}}');
	});
	it('user and post operations remain alphabetized', () => {
		expectAlphabetized(operationsFor('user'));
		expectAlphabetized(operationsFor('post'));
	});
});

describe('credential Profile-Key precedence edge cases', () => {
	it('does not substitute the credential profile when an operation resolves an empty Profile-Key', async () => {
		const cred = new AyrshareApi();
		const result = await cred.authenticate(
			{ apiKey: 'test-key', profileKey: 'credential-profile', xApiKey: '', xApiSecret: '' },
			// e.g. Profile → Delete whose Target Profile Key expression resolved to ''
			{ url: '/profiles', headers: { 'Profile-Key': '' } },
		);
		// the empty value must pass through (API rejects it) — never the credential's profile
		expect(result.headers!['Profile-Key']).toBe('');
	});
});

describe('post youtube categories', () => {
	it('routes correctly', () => {
		expect(routingOf('post', 'getYouTubeCategories').method).toBe('GET');
		expect(routingOf('post', 'getYouTubeCategories').url).toContain('/post/youtubeCategories/{{encodeURIComponent(String($parameter.region).trim())}}');
	});
});

describe('profile link sessions', () => {
	type RoutedOption = INodePropertyOptions & {
		routing: { request: { method: string; url: string; headers?: Record<string, string> } };
	};
	const op = (value: string) => operationsFor('profiles').find((o) => o.value === value) as RoutedOption;
	const field = (operation: string, name: string) =>
		fieldsFor('profiles', operation).find((p) => p.name === name)!;

	it('routes create, get and revoke to the link-sessions endpoints', () => {
		expect(routingOf('profiles', 'createLinkSession')).toMatchObject({
			method: 'POST',
			url: '/profiles/link-sessions',
		});
		expect(routingOf('profiles', 'getLinkSession').method).toBe('GET');
		expect(routingOf('profiles', 'revokeLinkSession').method).toBe('DELETE');
		for (const value of ['getLinkSession', 'revokeLinkSession']) {
			// encoded and trimmed, so a pasted ID cannot change the path
			expect(routingOf('profiles', value).url).toBe(
				'=/profiles/link-sessions/{{encodeURIComponent(String($parameter.sessionId).trim())}}',
			);
		}
	});
	it('create sends the required target profile as the Profile-Key header, never in the body', () => {
		expect(op('createLinkSession').routing.request.headers?.['Profile-Key']).toBe('={{$parameter.targetProfileKey}}');
		expect(field('createLinkSession', 'targetProfileKey')).toMatchObject({
			required: true,
			typeOptions: { password: true },
		});
		expect(bodyPropsFor('createLinkSession')).not.toContain('profileKey');
	});
	it('get and revoke take an optional profile key, set only when filled in', () => {
		for (const value of ['getLinkSession', 'revokeLinkSession']) {
			const keyFields = fieldsFor('profiles', value).filter((p) => p.name === 'targetProfileKey');
			expect(keyFields).toHaveLength(1);
			expect(keyFields[0].required).toBeFalsy();
			expect(keyFields[0].typeOptions).toMatchObject({ password: true });
			// no static header: an empty field must not send an empty Profile-Key
			expect(op(value).routing.request.headers?.['Profile-Key']).toBeUndefined();
			expect((op(value).routing as { send?: { preSend?: unknown[] } }).send?.preSend).toContain(
				sendOptionalProfileKey,
			);
			expect(bodyPropsFor(value)).not.toContain('profileKey');
		}
	});
	it('the required key field is never shown on get or revoke', () => {
		for (const value of ['getLinkSession', 'revokeLinkSession']) {
			expect(fieldsFor('profiles', value).some((p) => p.name === 'targetProfileKey' && p.required)).toBe(false);
		}
		for (const value of ['createLinkSession', 'deleteProfile', 'unlinkSocial', 'update']) {
			expect(field(value, 'targetProfileKey').required).toBe(true);
		}
	});
	it('get and revoke require a session ID and send no body', () => {
		for (const value of ['getLinkSession', 'revokeLinkSession']) {
			expect(field(value, 'sessionId')).toMatchObject({ required: true, type: 'string' });
			expect(bodyPropsFor(value)).toEqual([]);
		}
	});
	it('create sends only documented grid-mode body parameters', () => {
		expect(bodyPropsFor('createLinkSession').sort()).toEqual(
			[
				'allowedSocial',
				'email.company',
				'email.contactEmail',
				'email.privacyUrl',
				'email.termsUrl',
				'email.to',
				'expiresIn',
				'instagramLinkMethod',
				'language',
				'redirect',
			].sort(),
		);
	});
	it('never offers connect mode, logout, a private key or X keys in the body', () => {
		for (const value of ['createLinkSession', 'generateJwtUrl']) {
			const body = bodyPropsFor(value);
			for (const key of [
				'mode',
				'network',
				'origin',
				'logout',
				'privateKey',
				'base64',
				'verify',
				'twitterApiKey',
				'twitterApiSecret',
				'twitterClientId',
				'twitterClientSecret',
			]) {
				expect(body).not.toContain(key);
			}
		}
	});
	it('every option is optional, so nothing is sent unless the user adds it', () => {
		const options = field('createLinkSession', 'linkOptions');
		expect(options.type).toBe('collection');
		expect(options.default).toEqual({});
		expectAlphabetized(options.options as INodeProperties[]);
	});
	it('offers Domain only on Generate JWT URL, because the link-sessions endpoint does not use it', () => {
		expect(bodyPropsFor('createLinkSession')).not.toContain('domain');
		expect(bodyPropsFor('generateJwtUrl')).toContain('domain');
	});
	it('keeps expiresIn inside the API range of 1 to 2880 whole minutes', () => {
		const expires = (field('createLinkSession', 'linkOptions').options as INodeProperties[]).find(
			(o) => o.name === 'expiresIn',
		)!;
		expect(expires.typeOptions).toMatchObject({ minValue: 1, maxValue: 2880, numberPrecision: 0 });
	});
	it('offers exactly the documented languages and Instagram link methods', () => {
		const opts = field('createLinkSession', 'linkOptions').options as INodeProperties[];
		const values = (name: string) =>
			((opts.find((o) => o.name === name)!.options as INodePropertyOptions[]) ?? []).map((o) => o.value);
		expect(values('language').sort()).toEqual(['ar', 'de', 'en', 'es', 'fr', 'it', 'ja', 'pt', 'zh-CN'].sort());
		expect(values('instagramLinkMethod').sort()).toEqual(['facebook', 'instagram']);
	});
	it('requires every Connect Accounts Email field, as the API does', () => {
		const email = field('createLinkSession', 'connectAccountsEmail');
		const values = (email.options as INodePropertyCollection[])[0].values;
		expect(values.map((v) => v.name).sort()).toEqual(
			['company', 'contactEmail', 'privacyUrl', 'termsUrl', 'to'].sort(),
		);
		for (const v of values) expect(v.required).toBe(true);
	});
	it('operations stay alphabetized', () => expectAlphabetized(operationsFor('profiles')));
});

describe('profile generate JWT URL (deprecated)', () => {
	const op = operationsFor('profiles').find((o) => o.value === 'generateJwtUrl') as INodePropertyOptions & {
		routing: { request: { headers?: Record<string, string> } };
	};

	it('is labelled deprecated and points to Create Link Session', () => {
		expect(op.name).toContain('(Deprecated)');
		expect(op.description).toContain('Create Link Session');
	});
	it('sends the profile as the Profile-Key header too, so the credential profile cannot win', async () => {
		expect(op.routing.request.headers?.['Profile-Key']).toBe('={{$parameter.profileKey}}');
		// with the header resolved, the credential keeps the operation's profile
		const result = await new AyrshareApi().authenticate(
			{ apiKey: 'test-key', profileKey: 'credential-profile' },
			{ url: '/profiles/generateJWT', method: 'POST', headers: { 'Profile-Key': 'linked-profile' } },
		);
		expect(result.headers!['Profile-Key']).toBe('linked-profile');
	});
	it('no longer asks for the private key, and domain is optional', () => {
		const names = fieldsFor('profiles', 'generateJwtUrl').map((p) => p.name);
		expect(names).not.toContain('privateKey');
		expect(names).not.toContain('domain');
		expect(bodyPropsFor('generateJwtUrl')).toContain('domain');
	});
});

describe('operation count', () => {
	it('matches the 107 operations across 23 resources listed in the README and CHANGELOG', () => {
		const ops = props.filter((p) => p.name === 'operation');
		expect(ops).toHaveLength(23);
		expect(ops.reduce((n, p) => n + (p.options?.length ?? 0), 0)).toBe(107);
		for (const text of [readmeText, changelogText]) {
			expect(text).toContain('107 operations across 23 resources');
			expect(text).not.toMatch(/\b(8[02]|9[45]) operations/);
		}
	});
});

describe('docs and dates', () => {
	it('gives March 31, 2027 as the X OAuth 1.0a sunset everywhere, never the old date', () => {
		const credentialHelp = new AyrshareApi().properties.map((p) => p.description ?? '').join('\n');
		for (const text of [readmeText, changelogText, credentialHelp]) {
			expect(text).toContain('March 31, 2027');
			expect(text).not.toContain('January 31, 2027');
		}
	});
	it('links the X keys guide directly, not through the old redirect', () => {
		const readme = readmeText;
		expect(readme).not.toContain('docs.ayrshare.com/x-api-setup');
		expect(readme).toContain('https://www.ayrshare.com/docs/dashboard/connect-social-accounts/x-twitter-byo-keys');
	});
	it('uses the n8n guide as the package homepage', () => {
		expect(packageJson.homepage).toBe('https://www.ayrshare.com/docs/packages-guides/n8n');
	});
});

describe('link session ID check', () => {
	const VALID = 'c7a2434e72e91bde27579efde0fd6dd0b74ceee29a471fd368407f273708c2e8';
	const run = (sessionId: unknown) => {
		const ctx = {
			getNodeParameter: (name: string) => (name === 'sessionId' ? sessionId : undefined),
			getNode: () => ({ name: 'Ayrshare', type: 'n8n-nodes-ayrshare.ayrshare', typeVersion: 1 }),
		} as unknown as IExecuteSingleFunctions;
		const options: IHttpRequestOptions = { url: '/profiles/link-sessions/x', method: 'DELETE' };
		return validateSessionId.call(ctx, options);
	};

	it('runs before both get and revoke are sent', () => {
		for (const value of ['getLinkSession', 'revokeLinkSession']) {
			const opt = operationsFor('profiles').find((o) => o.value === value) as INodePropertyOptions & {
				routing: { send?: { preSend?: unknown[] } };
			};
			expect(opt.routing.send?.preSend).toContain(validateSessionId);
		}
	});
	it('accepts a session ID as the API returns it, and trims a pasted one', async () => {
		const options = await run(VALID);
		expect(options.url).toBe('/profiles/link-sessions/x');
		await expect(run(`  ${VALID}\n`)).resolves.toBeDefined();
	});
	it('rejects dot segments, which would turn a revoke into DELETE /profiles', async () => {
		// new URL() resolves these to /api/profiles/ or /api/profiles/link-sessions/
		for (const bad of ['..', ' .. ', '.', '%2e%2e', '../..']) {
			await expect(run(bad)).rejects.toThrow('Session ID is not valid');
		}
		expect(new URL(`https://api.ayrshare.com/api/profiles/link-sessions/${encodeURIComponent('..')}`).pathname).toBe(
			'/api/profiles/',
		);
	});
	it('rejects empty, wrong-length, non-hex, uppercase and non-string IDs', async () => {
		for (const bad of ['', '   ', VALID.slice(1), `${VALID}0`, VALID.replace('c', 'g'), VALID.toUpperCase(), `${VALID}/x`, 123, undefined]) {
			await expect(run(bad)).rejects.toThrow('Session ID is not valid');
		}
	});
	it('uses the same pattern as the API', () => {
		expect(SESSION_ID_PATTERN.source).toBe('^[0-9a-f]{64}$');
	});
});

describe('optional Profile-Key on get and revoke', () => {
	const run = async (targetProfileKey: unknown, credentialProfileKey = '') => {
		const ctx = {
			getNodeParameter: (name: string, fallback?: unknown) =>
				name === 'targetProfileKey' ? targetProfileKey : fallback,
		} as unknown as IExecuteSingleFunctions;
		const sent = await sendOptionalProfileKey.call(ctx, {
			url: '/profiles/link-sessions/x',
			method: 'GET',
			headers: { Accept: 'application/json' },
		});
		// then the credential runs, as n8n does after preSend
		return new AyrshareApi().authenticate({ apiKey: 'test-key', profileKey: credentialProfileKey }, sent);
	};

	it('sends a filled-in key, trimmed, ahead of the credential key', async () => {
		const result = await run('  operation-profile \n', 'credential-profile');
		expect(result.headers!['Profile-Key']).toBe('operation-profile');
	});
	it('sends a non-text expression result as text, as a static header did', async () => {
		const result = await run(12345, 'credential-profile');
		expect(result.headers!['Profile-Key']).toBe('12345');
	});
	it('falls back to the credential key when the field is blank', async () => {
		for (const blank of ['', '   ', undefined, null]) {
			const result = await run(blank, 'credential-profile');
			expect(result.headers!['Profile-Key']).toBe('credential-profile');
		}
	});
	it('sends no Profile-Key at all when both are blank, never an empty or "undefined" one', async () => {
		for (const blank of ['', '   ', undefined, null]) {
			const result = await run(blank, '');
			expect(Object.keys(result.headers!)).not.toContain('Profile-Key');
			expect(result.headers!.Authorization).toBe('Bearer test-key');
		}
	});
});

describe('IDs in request paths', () => {
	type RoutedOption = INodePropertyOptions & {
		routing?: { request?: { url?: string }; send?: { preSend?: unknown[] } };
	};
	const ENCODED = /\{\{encodeURIComponent\(String\(\$parameter\.(\w+)\)\.trim\(\)\)\}\}/g;
	const API = 'https://api.ayrshare.com/api';
	const deleteComments = () => routingOf('comments', 'delete').url;
	// Resolves a URL expression for the given values, as n8n does before sending.
	const resolve = (url: string, values: Record<string, unknown>) =>
		url.slice(1).replace(ENCODED, (_, name: string) => encodeURIComponent(String(values[name]).trim()));
	const check = (url: string) =>
		validateRequestPath.call(
			{
				getNode: () => ({ name: 'Ayrshare', type: 'n8n-nodes-ayrshare.ayrshare', typeVersion: 1 }),
			} as unknown as IExecuteSingleFunctions,
			{ url, method: 'DELETE' },
		);

	it('encodes every parameter in a path and checks the path before sending', () => {
		const checked: string[] = [];
		for (const resource of resourceOptions()) {
			for (const opt of operationsFor(resource) as RoutedOption[]) {
				const url = opt.routing?.request?.url;
				if (typeof url !== 'string' || !url.includes('$parameter')) continue;
				const label = `${resource} ${String(opt.value)}`;
				checked.push(label);
				expect(url.replace(ENCODED, ''), label).not.toContain('{{');
				const preSend = opt.routing?.send?.preSend ?? [];
				// link sessions have a stricter check of their own
				expect(preSend, label).toContain(resource === 'profiles' ? validateSessionId : validateRequestPath);
			}
		}
		expect(checked).toHaveLength(36);
	});
	it('builds the same expression as the link session URLs', () => {
		expect(pathParameter('postId')).toBe('{{encodeURIComponent(String($parameter.postId).trim())}}');
		expect(routingOf('profiles', 'getLinkSession').url).toContain(pathParameter('sessionId'));
	});
	it('keeps a path, query or fragment inside an ID in its own segment', () => {
		for (const [id, path] of [
			['../profiles', '/api/comments/..%2Fprofiles'],
			['abc?searchPlatformId=true', '/api/comments/abc%3FsearchPlatformId%3Dtrue'],
			['abc#x', '/api/comments/abc%23x'],
			['%2e%2e', '/api/comments/%252e%252e'],
		]) {
			const url = new URL(API + resolve(deleteComments(), { postId: id }));
			expect(url.pathname).toBe(path);
			expect(url.search).toBe('');
		}
	});
	it('stops an ID that would reach another endpoint, such as DELETE /profiles', async () => {
		// without the check, new URL() resolves /api/comments/.. to /api/
		expect(new URL(`${API}/comments/..`).pathname).toBe('/api/');
		for (const id of ['..', '.', ' .. ', '', '   ', undefined]) {
			await expect(check(resolve(deleteComments(), { postId: id ?? '' }))).rejects.toThrow(
				'An ID in this request is empty or not valid',
			);
		}
		for (const url of ['/comments/%2e%2e', '/comments/%2E.', '/comments/', '/automations//activity', '/comments/..?x=1']) {
			await expect(check(url)).rejects.toThrow('An ID in this request is empty or not valid');
		}
	});
	it('sends real IDs unchanged, apart from URL encoding', async () => {
		const update = routingOf('message', 'updateStatus').url;
		for (const [id, encoded] of [
			['Gd8cVdQqLs4OE2Hx2cnZ', 'Gd8cVdQqLs4OE2Hx2cnZ'],
			['urn:li:share:7012345678901234567', 'urn%3Ali%3Ashare%3A7012345678901234567'],
			['123456789_987654321', '123456789_987654321'],
			[' t_10161117434308444\n', 't_10161117434308444'],
			['aWdfZAG06MTpJR01lc3NhZA/+==', 'aWdfZAG06MTpJR01lc3NhZA%2F%2B%3D%3D'],
		]) {
			const url = resolve(update, { platform: 'instagram', conversationId: id });
			expect(url).toBe(`/messages/instagram/${encoded}`);
			await expect(check(url)).resolves.toMatchObject({ url });
		}
	});
});

describe('credential hosts and key handling', () => {
	const cred = new AyrshareApi();
	const field = (name: string) => cred.properties.find((p) => p.name === name)!;

	it('lets the HTTP Request node send the credential only to api.ayrshare.com by default', () => {
		expect(field('allowedHttpRequestDomains').default).toBe('domains');
		expect(field('allowedDomains').default).toBe('api.ayrshare.com');
		expectAlphabetized(field('allowedHttpRequestDomains').options as INodePropertyOptions[]);
		const allowed = field('allowedDomains').default as string;
		expect(isDomainAllowed({ url: 'https://api.ayrshare.com/api/user', allowedDomains: allowed })).toBe(true);
		expect(isDomainAllowed({ url: 'https://attacker.example/collect', allowedDomains: allowed })).toBe(false);
		expect(isDomainAllowed({ url: 'https://api.ayrshare.com.attacker.example/', allowedDomains: allowed })).toBe(false);
	});
	it('keeps n8n from adding its own copies of the domain fields, whose default allows every host', () => {
		expect(injectDomainRestrictionFields(cred)).toHaveLength(cred.properties.length);
	});
	it('trims the API key and Profile Key, and sends no Profile-Key of only spaces', async () => {
		const result = await cred.authenticate({ apiKey: ' test-key\n', profileKey: '   ' }, { url: '/user' });
		expect(result.headers!.Authorization).toBe('Bearer test-key');
		expect(result.headers!).not.toHaveProperty('Profile-Key');
		const withProfile = await cred.authenticate({ apiKey: 'test-key', profileKey: ' profile-1\n' }, { url: '/user' });
		expect(withProfile.headers!['Profile-Key']).toBe('profile-1');
	});
});

describe('message Get Many next cursor', () => {
	const run = (qs?: Record<string, unknown>) =>
		omitBlankNextCursor.call({} as IExecuteSingleFunctions, { url: '/messages/facebook', qs } as IHttpRequestOptions);

	it('runs whenever the cursor is sent', () => {
		const options = fieldsFor('message', 'getAll').find((f) => f.name === 'additionalFields')!
			.options as INodeProperties[];
		expect(options.find((o) => o.name === 'next')!.routing?.send?.preSend).toContain(omitBlankNextCursor);
	});
	it('leaves a blank cursor out, so a paging loop can start on the first page', async () => {
		for (const next of ['', '   ', undefined, null]) {
			const result = await run({ next, status: 'active' });
			expect(result.qs).toEqual({ status: 'active' });
		}
	});
	it('sends a filled-in cursor, trimmed', async () => {
		expect((await run({ next: ' cursor-2\n' })).qs).toEqual({ next: 'cursor-2' });
		expect((await run()).qs).toBeUndefined();
	});
});

describe('webhook signing secrets', () => {
	it('tell the user the secret is saved in the workflow', () => {
		const rotate = fieldsFor('webhook', 'rotateSecret').find((f) => f.name === 'secret')!;
		const register = (fieldsFor('webhook', 'register').find((f) => f.name === 'additionalFields')!
			.options as INodeProperties[]).find((o) => o.name === 'secret')!;
		for (const f of [rotate, register]) {
			expect(f.typeOptions?.password).toBe(true);
			expect(f.description).toContain('n8n variable or external secret');
		}
	});
});
