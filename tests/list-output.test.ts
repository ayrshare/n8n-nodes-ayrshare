import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sleep } from 'n8n-workflow';
import type {
	DeclarativeRestApiSettings,
	IDataObject,
	IExecutePaginationFunctions,
	IHttpRequestOptions,
	INodeProperties,
	INodePropertyOptions,
	INodePropertyRouting,
} from 'n8n-workflow';
import { Ayrshare } from '../nodes/Ayrshare/Ayrshare.node';
import {
	extractResults,
	firstList,
	metaPaginationNext,
	paginateList,
	type ListConfig,
} from '../nodes/Ayrshare/resources/listOutput';

// pauses the API asks for are recorded instead of waited for
vi.mock('n8n-workflow', async (importOriginal) => ({
	...(await importOriginal<typeof import('n8n-workflow')>()),
	sleep: vi.fn(async () => {}),
}));

beforeEach(() => {
	vi.mocked(sleep).mockClear();
});

type Pagination = (
	this: IExecutePaginationFunctions,
	requestData: DeclarativeRestApiSettings.ResultOptions,
) => Promise<Array<{ json: IDataObject }>>;

type Body = unknown;

/** A canned error response. */
class HttpError {
	constructor(
		readonly statusCode: number,
		readonly body: unknown,
	) {}
}

/** Runs a list operation's pagination against canned pages, and records each request. */
async function runList(
	config: ListConfig | Pagination,
	pages: Body[] | ((qs: IDataObject) => Body),
	parameters: IDataObject = {},
	qs: IDataObject = {},
	options: IDataObject = { url: '/x', method: 'GET' },
) {
	const requests: IHttpRequestOptions[] = [];
	let call = 0;
	const request = vi.fn(async (_type: string, options: IHttpRequestOptions) => {
		requests.push(options);
		const page = typeof pages === 'function' ? pages(options.qs as IDataObject) : pages[call];
		call++;
		return page instanceof HttpError
			? { statusCode: page.statusCode, body: page.body, headers: {} }
			: { statusCode: 200, body: page, headers: {} };
	});
	const context = {
		getNodeParameter: (name: string, fallback?: unknown) => parameters[name] ?? fallback,
		getNode: () => ({ name: 'Ayrshare', type: 'CUSTOM.ayrshare', typeVersion: 1 }),
		helpers: { httpRequestWithAuthentication: request },
	} as unknown as IExecutePaginationFunctions;
	const requestData = {
		options: { ...options, qs },
		preSend: [],
		postReceive: [],
	} as unknown as DeclarativeRestApiSettings.ResultOptions;
	const paginate = typeof config === 'function' ? config : paginateList(config);
	const items = await paginate.call(context, requestData);
	return { items: items.map((i) => i.json), requests, credentialType: request.mock.calls[0]?.[0] };
}

const cursorConfig: ListConfig = {
	results: 'messages',
	pageSize: { param: 'limit', max: 2 },
	cursor: { param: 'next', next: (body) => (body.meta as IDataObject)?.next },
};

describe('extractResults', () => {
	it('reads a list key, a dot path, a function, or the body itself', () => {
		expect(extractResults({ results: 'a' }, { a: [1, 2] })).toEqual([1, 2]);
		expect(extractResults({ results: 'a.b' }, { a: { b: [{ x: 1 }] } })).toEqual([{ x: 1 }]);
		expect(extractResults({ results: (b) => [b.x] }, { x: 3 })).toEqual([3]);
		expect(extractResults({}, [{ x: 1 }])).toEqual([{ x: 1 }]);
	});

	it('gives no results for a missing, empty or wrong-type list', () => {
		expect(extractResults({ results: 'a' }, {})).toEqual([]);
		expect(extractResults({ results: 'a' }, { a: [] })).toEqual([]);
		expect(extractResults({ results: 'a' }, { a: 'text' })).toEqual([]);
		expect(extractResults({ results: 'a.b' }, { a: null })).toEqual([]);
		expect(extractResults({}, { not: 'a list' })).toEqual([]);
		expect(extractResults({ results: 'a' }, [{ a: 1 }])).toEqual([]);
	});
});

describe('paginateList', () => {
	it('returns one item per result and sends with the Ayrshare credential', async () => {
		const { items, credentialType } = await runList({ results: 'posts' }, [
			{ status: 'success', count: 2, posts: [{ id: 'a' }, { id: 'b' }] },
		]);
		expect(items).toEqual([{ id: 'a' }, { id: 'b' }]);
		expect(credentialType).toBe('ayrshareApi');
	});

	it('returns no items and no error for an empty list', async () => {
		const { items } = await runList({ results: 'posts' }, [{ status: 'success', posts: [] }]);
		expect(items).toEqual([]);
	});

	it('splits a bare array, including a one-element array', async () => {
		expect((await runList({}, [[{ id: 'a' }]])).items).toEqual([{ id: 'a' }]);
		expect((await runList({}, [[]])).items).toEqual([]);
	});

	it('puts a result that is not an object under value', async () => {
		const { items } = await runList({ results: 'ids' }, [{ ids: ['x', 'y'] }]);
		expect(items).toEqual([{ value: 'x' }, { value: 'y' }]);
	});

	it('applies Limit to a list without paging', async () => {
		const { items, requests } = await runList({}, [[1, 2, 3, 4].map((id) => ({ id }))], {
			returnAll: false,
			limit: 3,
		});
		expect(items).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }]);
		expect(requests).toHaveLength(1);
	});

	it('keeps the other query parameters on every page', async () => {
		const { requests } = await runList(
			cursorConfig,
			[
				{ messages: [{ id: 1 }, { id: 2 }], meta: { next: 'c1' } },
				{ messages: [{ id: 3 }], meta: {} },
			],
			{ returnAll: true },
			{ conversationId: 'abc' },
		);
		expect(requests.map((r) => r.qs)).toEqual([
			{ conversationId: 'abc', limit: 2 },
			{ conversationId: 'abc', limit: 2, next: 'c1' },
		]);
	});

	it('follows the cursor until there are no more pages with Return All', async () => {
		const { items, requests } = await runList(
			cursorConfig,
			[
				{ messages: [{ id: 1 }, { id: 2 }], meta: { next: 'c1' } },
				{ messages: [{ id: 3 }, { id: 4 }], meta: { next: 'c2' } },
				{ messages: [{ id: 5 }], meta: { next: '' } },
			],
			{ returnAll: true },
		);
		expect(items.map((i) => i.id)).toEqual([1, 2, 3, 4, 5]);
		expect(requests).toHaveLength(3);
	});

	it('stops once it has Limit results, and asks only for what it still needs', async () => {
		const { items, requests } = await runList(
			cursorConfig,
			[
				{ messages: [{ id: 1 }, { id: 2 }], meta: { next: 'c1' } },
				{ messages: [{ id: 3 }], meta: { next: 'c2' } },
			],
			{ returnAll: false, limit: 3 },
		);
		expect(items.map((i) => i.id)).toEqual([1, 2, 3]);
		expect(requests.map((r) => (r.qs as IDataObject).limit)).toEqual([2, 1]);
	});

	it('stops on a repeated cursor or after the page cap, so it cannot loop', async () => {
		const repeat = await runList(
			cursorConfig,
			() => ({ messages: [{ id: 1 }], meta: { next: 'same' } }),
			{
				returnAll: true,
			},
		);
		expect(repeat.requests).toHaveLength(2);
		let n = 0;
		const endless = await runList(
			cursorConfig,
			() => ({ messages: [], meta: { next: `c${n++}` } }),
			{
				returnAll: true,
			},
		);
		expect(endless.requests).toHaveLength(1000);
	});

	it('sends every request option n8n built on each page, with the cursor added', async () => {
		const options = {
			url: '/x',
			method: 'GET',
			baseURL: 'https://api.ayrshare.com/api',
			headers: { 'Profile-Key': 'p' },
			timeout: 1234,
			qs: { status: 'success' },
		};
		const { requests } = await runList(
			cursorConfig,
			[{ messages: [{ id: 1 }], meta: { next: 'a' } }, { messages: [{ id: 2 }] }],
			{ returnAll: true },
			options.qs,
			options,
		);
		for (const request of requests) {
			expect(request).toMatchObject({
				baseURL: options.baseURL,
				headers: options.headers,
				timeout: 1234,
			});
		}
		expect(requests[1].qs).toMatchObject({ status: 'success', next: 'a' });
	});

	it('stops when the API says there are no more pages, even with a cursor', async () => {
		const config: ListConfig = {
			results: 'messages',
			cursor: { param: 'next', next: metaPaginationNext },
		};
		const { requests } = await runList(
			config,
			[{ messages: [{ id: 1 }], meta: { pagination: { hasMore: false, next: 'a' } } }],
			{ returnAll: true },
		);
		expect(requests).toHaveLength(1);
	});

	it('throws an error sent with HTTP 200, unless it only means nothing was found', async () => {
		const config: ListConfig = {
			results: firstList(['linkedin']),
			noResults: (body) => (body.linkedin as IDataObject)?.code === 221,
		};
		await expect(
			runList(config, [{ linkedin: { status: 'error', code: 348, message: 'Not linked' } }]),
		).rejects.toMatchObject({ httpCode: '200' });
		const none = await runList(config, [{ linkedin: { status: 'error', code: 221 } }]);
		expect(none.items).toEqual([]);
	});

	it('throws a redirect or other status outside 2xx', async () => {
		await expect(runList({ results: 'a' }, [new HttpError(304, '')])).rejects.toMatchObject({
			httpCode: '304',
		});
	});

	it.each([0, 2.5, Number.NaN, -1])('rejects a Limit of %s before any request', async (limit) => {
		const run = runList({ results: 'a' }, [{ a: [] }], { returnAll: false, limit });
		await expect(run).rejects.toThrow('Limit must be a whole number of 1 or more');
	});

	it('reads on past an empty filtered page while the API has more', async () => {
		const { items, requests } = await runList(
			cursorConfig,
			[
				{ messages: [{ id: 1 }], meta: { next: 'a' } },
				{ messages: [], meta: { next: 'b' } },
				{ messages: [{ id: 2 }] },
			],
			{ returnAll: true },
		);
		expect(items.map((i) => i.id)).toEqual([1, 2]);
		expect(requests).toHaveLength(3);
	});

	it('reads error responses itself and throws them with the API message', async () => {
		const { requests } = await runList({ results: 'a' }, [{ a: [] }]);
		expect(requests[0]).toMatchObject({ ignoreHttpStatusErrors: true, returnFullResponse: true });
		await expect(
			runList({ results: 'a' }, [
				new HttpError(403, { status: 'error', code: 3, message: 'No access' }),
			]),
		).rejects.toMatchObject({
			httpCode: '403',
			message: 'No access',
			description: 'Ayrshare error code 3, HTTP 403',
		});
		await expect(
			runList({ results: 'a' }, [new HttpError(502, '<html>Bad gateway</html>')]),
		).rejects.toMatchObject({
			httpCode: '502',
		});
	});

	it('gives no items for an error response that only means nothing was found', async () => {
		const config: ListConfig = { results: 'a', noResults: (body) => body.code === 221 };
		expect((await runList(config, [new HttpError(400, { code: 221 })])).items).toEqual([]);
		await expect(runList(config, [new HttpError(400, { code: 101 })])).rejects.toMatchObject({
			httpCode: '400',
		});
	});

	it('waits when a page comes back paused, then follows its cursor', async () => {
		const { items, requests } = await runList(
			cursorConfig,
			[
				{ messages: [{ id: 1 }], partial: true, retryAfterSeconds: 4, meta: { next: 'c1' } },
				{ messages: [{ id: 2 }], meta: { next: '' } },
			],
			{ returnAll: true },
		);
		expect(items.map((i) => i.id)).toEqual([1, 2]);
		expect((requests[1].qs as IDataObject).next).toBe('c1');
		expect(sleep).toHaveBeenCalledExactlyOnceWith(4000);
	});

	it('reads a paused page with no cursor again, and keeps only the second read', async () => {
		const { items, requests } = await runList(
			cursorConfig,
			[
				{ messages: [{ id: 1, views: null }], partial: true, retryAfterSeconds: 4 },
				{ messages: [{ id: 1, views: 7 }] },
			],
			{ returnAll: true },
		);
		expect(items).toEqual([{ id: 1, views: 7 }]);
		expect(requests).toHaveLength(2);
		expect(sleep).toHaveBeenCalledExactlyOnceWith(4000);
	});

	it('does not wait when Limit is reached on a paused page with a cursor', async () => {
		const { items } = await runList(
			cursorConfig,
			[
				{
					messages: [{ id: 1 }, { id: 2 }],
					partial: true,
					retryAfterSeconds: 4,
					meta: { next: 'c1' },
				},
			],
			{ returnAll: false, limit: 2 },
		);
		expect(items).toHaveLength(2);
		expect(sleep).not.toHaveBeenCalled();
	});

	it('returns what it has read once the waiting time is used up, without reading on', async () => {
		const paused = (id: number) => ({
			messages: [{ id }],
			partial: true,
			retryAfterSeconds: 60,
			meta: { next: `c${id}` },
		});
		const { items, requests } = await runList(
			cursorConfig,
			[paused(1), paused(2), paused(3), paused(4)],
			{ returnAll: true },
		);
		expect(items.map((i) => i.id)).toEqual([1, 2, 3, 4]);
		expect(requests).toHaveLength(4);
		expect(sleep).toHaveBeenCalledTimes(3);
	});

	it('shares the waiting time between paused pages and pause errors', async () => {
		const { items, requests } = await runList(
			cursorConfig,
			[
				{ messages: [{ id: 1 }], partial: true, retryAfterSeconds: 60, meta: { next: 'c1' } },
				new HttpError(429, { code: 444, retryAfterSeconds: 60 }),
				new HttpError(429, { code: 444, retryAfterSeconds: 60 }),
				new HttpError(429, { code: 444, retryAfterSeconds: 60 }),
			],
			{ returnAll: true },
		);
		// out of waiting time with results read: they are returned, not thrown away
		expect(items.map((i) => i.id)).toEqual([1]);
		expect(requests).toHaveLength(4);
		expect(sleep).toHaveBeenCalledTimes(3);
	});

	it('reads a paused page again at most 3 times, then keeps the last read', async () => {
		const { items, requests } = await runList(
			cursorConfig,
			() => ({ messages: [{ id: 1 }], partial: true, retryAfterSeconds: 0 }),
			{ returnAll: true },
		);
		expect(items).toEqual([{ id: 1 }]);
		expect(requests).toHaveLength(4);
		// a pause of 0 seconds is waited as 1
		expect(sleep).toHaveBeenCalledWith(1000);
		expect(sleep).toHaveBeenCalledTimes(3);
	});

	it('keeps a paused page it read if its reread only gets pause errors', async () => {
		const paused = new HttpError(429, { code: 444, retryAfterSeconds: 60 });
		const { items } = await runList(
			cursorConfig,
			[{ messages: [{ id: 1 }], partial: true, retryAfterSeconds: 60 }, paused, paused, paused],
			{ returnAll: true },
		);
		expect(items).toEqual([{ id: 1 }]);
		expect(sleep).toHaveBeenCalledTimes(3);
	});

	it('waits and sends the same request again when asked to pause before any result', async () => {
		const paused = new HttpError(429, { code: 444, retryAfterSeconds: 30 });
		const { items, requests } = await runList(
			cursorConfig,
			[{ messages: [{ id: 1 }], meta: { next: 'c1' } }, paused, { messages: [{ id: 2 }] }],
			{ returnAll: true },
		);
		expect(items.map((i) => i.id)).toEqual([1, 2]);
		expect(requests.map((r) => (r.qs as IDataObject).next)).toEqual([undefined, 'c1', 'c1']);
		expect(sleep).toHaveBeenCalledExactlyOnceWith(30000);
	});

	it('never asks again sooner than the API said: a pause over a minute stops the read', async () => {
		const paused = new HttpError(429, { code: 444, retryAfterSeconds: 600 });
		const { items, requests } = await runList(
			cursorConfig,
			[{ messages: [{ id: 1 }], meta: { next: 'c1' } }, paused],
			{ returnAll: true },
		);
		expect(items.map((i) => i.id)).toEqual([1]);
		expect(requests).toHaveLength(2);
		expect(sleep).not.toHaveBeenCalled();
	});

	it('throws a pause error once the waiting time is used up and nothing was read', async () => {
		await expect(
			runList(cursorConfig, () => new HttpError(429, { code: 444, retryAfterSeconds: 60 }), {
				returnAll: true,
			}),
		).rejects.toMatchObject({ httpCode: '429' });
		expect(sleep).toHaveBeenCalledTimes(3);
	});

	it('drops a blank cursor a caller left in the query', async () => {
		const { requests } = await runList(
			cursorConfig,
			[{ messages: [] }],
			{ returnAll: true },
			{ next: '' },
		);
		expect(requests[0].qs).not.toHaveProperty('next');
	});
});

const props = new Ayrshare().description.properties;

function listOperation(resource: string, value: string) {
	const field = props.find(
		(p) => p.name === 'operation' && p.displayOptions?.show?.resource?.includes(resource),
	)!;
	const option = (
		field.options as Array<INodePropertyOptions & { routing?: INodePropertyRouting }>
	).find((o) => o.value === value)!;
	return option.routing!;
}

function shownFields(resource: string, op: string): INodeProperties[] {
	return props.filter(
		(p) =>
			p.displayOptions?.show?.resource?.includes(resource) &&
			p.displayOptions?.show?.operation?.includes(op),
	);
}

function pagination(resource: string, op: string): Pagination {
	return listOperation(resource, op).operations!.pagination as unknown as Pagination;
}

// [resource, operation, a response, the items it gives]
const SPLITS: Array<[string, string, unknown, IDataObject[]]> = [
	[
		'history',
		'getAll',
		{ history: [{ id: 'a' }, { id: 'b' }], count: 2, refId: 'r' },
		[{ id: 'a' }, { id: 'b' }],
	],
	[
		'history',
		'getByPlatform',
		{ status: 'success', posts: [{ id: 'a' }], meta: { pagination: { hasMore: false } } },
		[{ id: 'a' }],
	],
	[
		'comments',
		'getAll',
		{
			facebook: [{ commentId: '1' }],
			instagram: [{ commentId: '2' }],
			status: 'success',
			id: 'p',
			errors: [{ platform: 'tiktok', status: 'error', code: 1 }],
		},
		[
			{ platform: 'facebook', commentId: '1' },
			{ platform: 'instagram', commentId: '2' },
			{ platform: 'tiktok', status: 'error', code: 1 },
		],
	],
	['media', 'getAll', [{ fileName: 'a.png' }], [{ fileName: 'a.png' }]],
	[
		'media',
		'searchInstagramAudio',
		{ status: 'success', query: 'q', audio: [{ id: '1' }] },
		[{ id: '1' }],
	],
	[
		'profiles',
		'getAll',
		{ profiles: [{ title: 'A' }], count: 1, pagination: { hasMore: false } },
		[{ title: 'A' }],
	],
	['user', 'getLookups', { x: [{ userName: 'a' }] }, [{ platform: 'x', userName: 'a' }]],
	['user', 'getPinterestBoards', { pinterest: [{ name: 'Board' }] }, [{ name: 'Board' }]],
	['autoSchedule', 'getPending', { status: 'success', posts: [{ id: 'p' }] }, [{ id: 'p' }]],
	[
		'autoSchedule',
		'list',
		{
			status: 'success',
			schedules: { Morning: { schedule: ['13:05Z'] }, Evening: { schedule: ['22:00Z'] } },
		},
		[
			{ title: 'Morning', schedule: ['13:05Z'] },
			{ title: 'Evening', schedule: ['22:00Z'] },
		],
	],
	[
		'webhook',
		'getHistory',
		{ social: [{ id: 1 }], scheduled: [{ id: 2 }] },
		[
			{ action: 'social', id: 1 },
			{ action: 'scheduled', id: 2 },
		],
	],
	[
		'webhook',
		'list',
		{ social: 'https://example.com/hook', status: 'success' },
		[{ social: 'https://example.com/hook', status: 'success' }],
	],
	[
		'webhook',
		'list',
		{ webhooks: [{ action: 'social' }, { action: 'feed' }] },
		[{ action: 'social' }, { action: 'feed' }],
	],
	[
		'message',
		'getAll',
		{ status: 'success', messages: [{ id: 'm' }], meta: { pagination: { hasMore: false } } },
		[{ id: 'm' }],
	],
	[
		'message',
		'getAll',
		{ status: 'success', conversationIds: ['c1'], converstationsDetails: [{ id: 'c1' }] },
		[{ id: 'c1' }],
	],
	['message', 'getAll', { status: 'success', conversationIds: ['c1'] }, [{ value: 'c1' }]],
	[
		'review',
		'getAll',
		{ gmb: [{ reviewId: 'r' }], averageRating: '4.50', totalReviewCount: 1 },
		[{ reviewId: 'r' }],
	],
	['review', 'getAll', { facebook: [{ id: 'r' }] }, [{ id: 'r' }]],
	['automation', 'getAll', { status: 'success', automations: [{ id: 'a' }] }, [{ id: 'a' }]],
	[
		'automation',
		'getActivity',
		{ status: 'success', activity: [{ id: 'e' }], meta: { pagination: { hasMore: false } } },
		[{ id: 'e' }],
	],
	['feed', 'getAll', { status: 'success', feeds: [{ id: 'f' }] }, [{ id: 'f' }]],
	['hashtag', 'recommend', { keyword: 'k', recommendations: [{ name: '#k' }] }, [{ name: '#k' }]],
	[
		'hashtag',
		'search',
		{ status: 'success', hashtag: { id: 'h' }, searchResults: [{ id: 's' }] },
		[{ id: 's' }],
	],
	[
		'brand',
		'searchKeyword',
		{
			status: 'success',
			tweets: [{ id: 't' }],
			meta: { pagination: { hasMore: true, next: 'n' } },
		},
		[{ id: 't' }],
	],
	['brand', 'searchPages', { linkedin: [{ id: 'l' }] }, [{ id: 'l' }]],
	[
		'analytics',
		'getYouTubePlaylists',
		{ status: 'success', channelId: 'c', playLists: [{ id: 'p' }] },
		[{ id: 'p' }],
	],
	[
		'post',
		'getInstagramCollaborators',
		{ collaborators: [{ username: 'u' }] },
		[{ username: 'u' }],
	],
	['post', 'getRedditFlair', { flairs: [{ id: 'f' }] }, [{ id: 'f' }]],
	['post', 'getYouTubeCategories', { region: 'US', categories: [{ id: '1' }] }, [{ id: '1' }]],
	[
		'ad',
		'getAccounts',
		{ status: 'success', adAccounts: [{ id: 'act_1' }], meta: { pagination: { hasMore: false } } },
		[{ id: 'act_1' }],
	],
	[
		'ad',
		'getAccounts',
		{
			status: 'success',
			adAccounts: [{ id: '1' }],
			unavailableAccounts: [{ id: '2', reason: 'notEnabled' }],
		},
		[{ id: '1' }, { unavailable: true, id: '2', reason: 'notEnabled' }],
	],
	['ad', 'getAds', { status: 'success', ads: [{ adId: 'a' }], count: 1 }, [{ adId: 'a' }]],
	[
		'ad',
		'getCampaigns',
		{ status: 'success', campaigns: [{ id: 'c' }], meta: { pagination: { hasMore: false } } },
		[{ id: 'c' }],
	],
	[
		'ad',
		'getHistory',
		{ status: 'success', history: [{ date: '2026-12-01' }], dateRange: {}, metrics: {} },
		[{ date: '2026-12-01' }],
	],
	[
		'ad',
		'getInsights',
		{ status: 'success', level: 'ad', insights: [{ adId: 'a' }], count: 1 },
		[{ adId: 'a' }],
	],
	['adAudience', 'getAll', { status: 'success', audiences: [{ id: 'u' }] }, [{ id: 'u' }]],
	['adDelegation', 'getAll', { status: 'success', delegations: [{ id: 'd' }] }, [{ id: 'd' }]],
	[
		'adTargeting',
		'getDsaRecommendations',
		{ status: 'success', dsaRecommendations: ['Acme'], count: 1 },
		[{ value: 'Acme' }],
	],
	['adTargeting', 'searchCities', { status: 'success', cities: [{ key: '1' }] }, [{ key: '1' }]],
	['adTargeting', 'searchCities', { status: 'success', results: [{ id: '2' }] }, [{ id: '2' }]],
	[
		'adTargeting',
		'searchInterests',
		{ status: 'success', interests: [{ id: 'i' }] },
		[{ id: 'i' }],
	],
	['adTargeting', 'searchInterests', { status: 'success', results: [{ id: 'r' }] }, [{ id: 'r' }]],
	[
		'adTargeting',
		'searchRegions',
		{ status: 'success', regions: [{ key: 'CA' }] },
		[{ key: 'CA' }],
	],
	['adTargeting', 'searchRegions', { status: 'success', results: [{ id: 'CA' }] }, [{ id: 'CA' }]],
];

// [resource, operation, a response with no results]
const EMPTY: Array<[string, string, unknown]> = [
	['history', 'getAll', new HttpError(400, { history: { status: 'error', code: 221 }, count: 0 })],
	[
		'history',
		'getByPlatform',
		{ status: 'success', posts: [], meta: { pagination: { hasMore: false } } },
	],
	['comments', 'getAll', { facebook: [], status: 'success' }],
	['media', 'getAll', []],
	['profiles', 'getAll', { profiles: [], count: 0, pagination: { hasMore: false } }],
	['autoSchedule', 'list', { status: 'success', schedules: {} }],
	['autoSchedule', 'list', new HttpError(400, { status: 'error', code: 192 })],
	['brand', 'searchPages', new HttpError(404, { linkedin: [] })],
	['webhook', 'getHistory', {}],
	[
		'webhook',
		'list',
		new HttpError(400, { status: 'error', code: 214, message: 'No webhooks found.' }),
	],
	['message', 'getAll', { status: 'success', messages: [] }],
	['review', 'getAll', { gmb: [] }],
	['feed', 'getAll', { status: 'success' }],
	['hashtag', 'recommend', { keyword: 'k' }],
	['ad', 'getAccounts', { status: 'success', adAccounts: [], count: 0 }],
	['ad', 'getAds', { status: 'success', ads: [], count: 0 }],
	[
		'ad',
		'getCampaigns',
		{ status: 'success', campaigns: [], meta: { pagination: { hasMore: false } } },
	],
	[
		'ad',
		'getHistory',
		{
			status: 'success',
			history: [],
			warnings: [{ action: 'history', status: 'error', code: 401, message: 'No ads' }],
		},
	],
	['ad', 'getInsights', { status: 'success', insights: [], count: 0 }],
	['adAudience', 'getAll', { status: 'success', audiences: [] }],
	['adDelegation', 'getAll', { delegations: [], meta: { pagination: { hasMore: false } } }],
	['adTargeting', 'getDsaRecommendations', { status: 'success', dsaRecommendations: [] }],
	['adTargeting', 'searchCities', { status: 'success', cities: [] }],
	['adTargeting', 'searchInterests', { status: 'success', results: [] }],
	['adTargeting', 'searchRegions', { status: 'success', regions: [] }],
];

// Brand Search Keyword takes 10 to 100 tweets

// operations whose API returns one capped page: Limit only, no Return All
const LIMIT_ONLY = [
	'media:searchInstagramAudio',
	'brand:searchKeyword',
	'ad:getAds',
	'ad:getHistory',
	'adTargeting:searchCities',
	'adTargeting:searchRegions',
];

const LIST_OPERATIONS = [...new Set(SPLITS.map(([resource, op]) => `${resource}:${op}`))].map(
	(key) => key.split(':') as [string, string],
);

describe('list operations', () => {
	it('covers every operation that has a pagination function', () => {
		const withPagination = props
			.filter((p) => p.name === 'operation')
			.flatMap((p) =>
				(p.options as Array<INodePropertyOptions & { routing?: INodePropertyRouting }>)
					.filter((o) => o.routing?.operations?.pagination)
					.map((o) => `${p.displayOptions!.show!.resource![0]}:${o.value}`),
			);
		expect(withPagination.sort()).toEqual(LIST_OPERATIONS.map((l) => l.join(':')).sort());
	});

	it.each(LIST_OPERATIONS)('%s %s always runs its pagination and offers Limit', (resource, op) => {
		const routing = listOperation(resource, op);
		expect(routing.send?.paginate).toBe(true);
		expect(typeof routing.operations?.pagination).toBe('function');
		const limit = shownFields(resource, op).find((f) => f.name === 'limit')!;
		expect(limit).toMatchObject({
			type: 'number',
			default: 50,
			typeOptions: { minValue: 1 },
		});
	});

	it.each(LIST_OPERATIONS.filter((l) => !LIMIT_ONLY.includes(l.join(':'))))(
		'%s %s offers Return All, with Limit shown only when it is off',
		(resource, op) => {
			const fields = shownFields(resource, op);
			expect(fields.find((f) => f.name === 'returnAll')).toMatchObject({
				type: 'boolean',
				default: false,
			});
			expect(fields.find((f) => f.name === 'limit')!.displayOptions?.show?.returnAll).toEqual([
				false,
			]);
		},
	);

	it.each(SPLITS)('%s %s returns one item per result', async (resource, op, body, expected) => {
		const { items } = await runList(pagination(resource, op), [body], { returnAll: true });
		expect(items).toEqual(expected);
	});

	it.each(EMPTY)(
		'%s %s returns no items and no error for an empty list',
		async (resource, op, body) => {
			const { items } = await runList(pagination(resource, op), [body], { returnAll: true });
			expect(items).toEqual([]);
		},
	);

	it.each([
		['history', 'getByPlatform', 'posts', 'next', 'meta'],
		['message', 'getAll', 'messages', 'next', 'meta'],
		['automation', 'getActivity', 'activity', 'next', 'meta'],
		['profiles', 'getAll', 'profiles', 'cursor', 'pagination'],
		['ad', 'getAccounts', 'adAccounts', 'next', 'meta'],
		['ad', 'getCampaigns', 'campaigns', 'next', 'meta'],
		['ad', 'getInsights', 'insights', 'next', 'meta'],
		['adAudience', 'getAll', 'audiences', 'next', 'meta'],
		['adDelegation', 'getAll', 'delegations', 'next', 'meta'],
		['adTargeting', 'searchInterests', 'interests', 'next', 'meta'],
	])('%s %s follows its cursor with Return All', async (resource, op, key, param, shape) => {
		const page = (ids: number[], next?: string) => {
			const more = {
				hasMore: next !== undefined,
				...(next ? (shape === 'meta' ? { next } : { nextCursor: next }) : {}),
			};
			return {
				[key]: ids.map((id) => ({ id })),
				...(shape === 'meta' ? { meta: { pagination: more } } : { pagination: more }),
			};
		};
		const { items, requests } = await runList(
			pagination(resource, op),
			[page([1, 2], 'c1'), page([3])],
			{
				returnAll: true,
			},
		);
		expect(items.map((i) => i.id)).toEqual([1, 2, 3]);
		expect(requests).toHaveLength(2);
		expect((requests[0].qs as IDataObject)[param]).toBeUndefined();
		expect((requests[1].qs as IDataObject)[param]).toBe('c1');
	});

	it.each([
		['history', 'getAll', 1000],
		['history', 'getByPlatform', 100],
		['profiles', 'getAll', 5000],
		['automation', 'getActivity', 100],
		['ad', 'getCampaigns', 100],
		['adDelegation', 'getAll', 500],
	])(
		'%s %s asks for the largest page with Return All, and for Limit otherwise',
		async (resource, op, max) => {
			const all = await runList(pagination(resource, op), [{}], { returnAll: true });
			expect((all.requests[0].qs as IDataObject).limit).toBe(max);
			const some = await runList(pagination(resource, op), [{}], { returnAll: false, limit: 7 });
			expect((some.requests[0].qs as IDataObject).limit).toBe(7);
		},
	);

	it('asks Brand Search Keyword for at least 10 tweets, the API minimum, and returns Limit', async () => {
		const { items, requests } = await runList(
			pagination('brand', 'searchKeyword'),
			() => ({ tweets: Array.from({ length: 10 }, (_, id) => ({ id })) }),
			{ limit: 3 },
		);
		expect((requests[0].qs as IDataObject).limit).toBe(10);
		expect(items).toHaveLength(3);
	});

	it.each([
		['media', 'searchInstagramAudio', 100],
		['brand', 'searchKeyword', 100],
		['ad', 'getAds', 300],
		['ad', 'getHistory', 300],
		['adTargeting', 'searchCities', 100],
		['adTargeting', 'searchRegions', 100],
	])(
		'%s %s sends Limit as the page size, up to %i, and makes one request',
		async (resource, op, max) => {
			const limit = shownFields(resource, op).find((f) => f.name === 'limit')!;
			expect(limit.typeOptions?.maxValue).toBe(max);
			expect(shownFields(resource, op).find((f) => f.name === 'returnAll')).toBeUndefined();
			const { requests } = await runList(
				pagination(resource, op),
				() => ({
					audio: [{ id: 1 }],
					tweets: [{ id: 1 }],
					ads: [{ id: 1 }],
					history: [{ id: 1 }],
					cities: [{ id: 1 }],
					regions: [{ id: 1 }],
					meta: { pagination: { hasMore: true, next: 'n' } },
				}),
				{ limit: 20 },
			);
			expect(requests).toHaveLength(1);
			expect((requests[0].qs as IDataObject).limit).toBe(20);
		},
	);

	it('outputs a failed network of Comment Get Many as an item, and throws if all failed', async () => {
		const failed = { platform: 'instagram', status: 'error', code: 485, message: 'Story expired' };
		const { items } = await runList(pagination('comments', 'getAll'), [
			{ status: 'partial', facebook: [{ comment: 'hi' }], errors: [failed] },
		]);
		expect(items).toEqual([{ platform: 'facebook', comment: 'hi' }, failed]);
		await expect(
			runList(pagination('comments', 'getAll'), [{ status: 'error', errors: [failed] }]),
		).rejects.toMatchObject({ httpCode: '200' });
	});

	it('outputs the failed network of Comment Get Many when the network that worked had no comments', async () => {
		const failed = { platform: 'instagram', status: 'error', code: 485, message: 'Story expired' };
		const { items } = await runList(pagination('comments', 'getAll'), [
			{ status: 'partial', facebook: [], errors: [failed] },
		]);
		expect(items).toEqual([failed]);
	});

	it('throws a Webhook List error sent with HTTP 200, not output it as a webhook', async () => {
		await expect(
			runList(pagination('webhook', 'list'), [
				{ status: 'error', code: 101, message: 'Missing or incorrect parameters' },
			]),
		).rejects.toMatchObject({ httpCode: '200' });
	});

	it('keeps the failed networks of Comment Get Many when Limit cuts the comments', async () => {
		const failed = { platform: 'instagram', status: 'error', code: 485, message: 'Story expired' };
		const { items } = await runList(
			pagination('comments', 'getAll'),
			[{ status: 'partial', facebook: [{ id: 1 }, { id: 2 }, { id: 3 }], errors: [failed] }],
			{ returnAll: false, limit: 2 },
		);
		expect(items).toEqual([
			{ platform: 'facebook', id: 1 },
			{ platform: 'facebook', id: 2 },
			failed,
		]);
	});

	it('throws a Brand Search Pages error sent with HTTP 200', async () => {
		await expect(
			runList(pagination('brand', 'searchPages'), [
				{ linkedin: { status: 'error', code: 348, message: 'LinkedIn not linked' } },
			]),
		).rejects.toMatchObject({ httpCode: '200' });
	});

	it('never sends a page size to Message Get Many, because on X it switches to the live timeline', async () => {
		const { requests } = await runList(pagination('message', 'getAll'), [{ messages: [] }], {
			returnAll: false,
			limit: 5,
		});
		expect(requests[0].qs).not.toHaveProperty('limit');
	});

	it('applies Limit to an operation without paging', async () => {
		const { items } = await runList(
			pagination('feed', 'getAll'),
			[{ feeds: [1, 2, 3].map((id) => ({ id })) }],
			{
				returnAll: false,
				limit: 2,
			},
		);
		expect(items).toEqual([{ id: 1 }, { id: 2 }]);
	});
});
