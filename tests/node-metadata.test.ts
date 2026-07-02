/* eslint-disable @n8n/community-nodes/no-restricted-imports -- vitest is a devDependency-only test harness and is never shipped in the published package (files: ["dist"]) */
import { describe, expect, it } from 'vitest';
import { Ayrshare } from '../nodes/Ayrshare/Ayrshare.node';
import { AyrshareApi } from '../credentials/AyrshareApi.credentials';
import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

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
	it('credential sends Bearer auth and tests against /user', () => {
		const cred = new AyrshareApi();
		expect(cred.test.request.url).toBe('/user');
		expect(cred.test.request.baseURL).toBe('https://api.ayrshare.com/api');
		const headers = cred.authenticate.properties.headers!;
		expect(headers.Authorization).toBe('=Bearer {{$credentials.apiKey}}');
		expect(headers['Profile-Key']).toBe('={{$credentials.profileKey || undefined}}');
		expect(headers['X-Twitter-OAuth1-Api-Key']).toBe('={{$credentials.xApiKey || undefined}}');
		expect(headers['X-Twitter-OAuth1-Api-Secret']).toBe('={{$credentials.xApiSecret || undefined}}');
	});
});

describe('post resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('post'));
	it('routes create/delete/get/retry correctly', () => {
		expect(routingOf('post', 'create')).toMatchObject({ method: 'POST', url: '/post' });
		expect(routingOf('post', 'delete')).toMatchObject({ method: 'DELETE', url: '/post' });
		expect(routingOf('post', 'get').url).toContain('/post/');
		expect(routingOf('post', 'retry')).toMatchObject({ method: 'PUT', url: '/post/retry' });
	});
	it('operations are alphabetized', () => expectAlphabetized(operationsFor('post')));
});

describe('history resource', () => {
	it('is registered', () => expect(resourceOptions()).toContain('history'));
	it('routes correctly', () => {
		expect(routingOf('history', 'getAll')).toMatchObject({ method: 'GET', url: '/history' });
		expect(routingOf('history', 'get').url).toContain('/history/{{$parameter.postId}}');
		expect(routingOf('history', 'getByPlatform').url).toContain('/history/{{$parameter.platform}}');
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
		expect(routingOf('comments', 'getAll').url).toContain('/comments/{{$parameter.postId}}');
		expect(routingOf('comments', 'reply').url).toContain('/comments/reply/{{$parameter.commentId}}');
		expect(routingOf('comments', 'delete').method).toBe('DELETE');
		expect(routingOf('comments', 'delete').url).toContain('/comments/{{$parameter.postId}}');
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
	it('exposes optional X consumer key/secret fields', () => {
		const cred = new AyrshareApi();
		const names = cred.properties.map((p) => p.name);
		expect(names).toContain('xApiKey');
		expect(names).toContain('xApiSecret');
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
