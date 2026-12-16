/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import type {
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	INodeProperties,
	INodePropertyOptions,
} from 'n8n-workflow';
import { Ayrshare } from '../nodes/Ayrshare/Ayrshare.node';
import { pathParameter, validateRequestPath } from '../nodes/Ayrshare/resources/requestPath';
import { AD_NETWORKS, adDescription } from '../nodes/Ayrshare/resources/ad';
import { AD_AUDIENCE_NETWORKS } from '../nodes/Ayrshare/resources/adAudience';
import { AD_TARGETING_NETWORKS } from '../nodes/Ayrshare/resources/adTargeting';
import {
	adNetworkField,
	omitBlankIds,
	requireAccountForCategories,
	requireAdLookup,
	AD_LOOKUP_KEYS,
	requireInsightsTarget,
} from '../nodes/Ayrshare/resources/ad/shared';
import readmeText from '../README.md?raw';
import changelogText from '../CHANGELOG.md?raw';

const props = new Ayrshare().description.properties;
const ADS_RESOURCES = ['ad', 'adAudience', 'adDelegation', 'adTargeting', 'googleAdsCampaign'];

type RoutedOption = INodePropertyOptions & {
	routing: {
		request: { method: string; url: string };
		send?: { preSend?: unknown[] };
	};
};

function operationsFor(resource: string): RoutedOption[] {
	const op = props.find(
		(p) =>
			p.name === 'operation' &&
			(p.displayOptions?.show?.resource as string[] | undefined)?.includes(resource),
	)!;
	return op.options as RoutedOption[];
}

function fieldsFor(resource: string, operation: string): INodeProperties[] {
	return props.filter(
		(p) =>
			(p.displayOptions?.show?.resource as string[] | undefined)?.includes(resource) &&
			(p.displayOptions?.show?.operation as string[] | undefined)?.includes(operation),
	);
}

function field(resource: string, operation: string, name: string): INodeProperties {
	return fieldsFor(resource, operation).find((p) => p.name === name)!;
}

function collectionOptions(resource: string, operation: string, name: string): INodeProperties[] {
	return field(resource, operation, name).options as INodeProperties[];
}

function networksOf(resource: string, operation: string): string[] {
	return (field(resource, operation, 'adNetwork').options as INodePropertyOptions[]).map(
		(o) => o.value as string,
	);
}

function expectAlphabetized(labels: string[]) {
	const sorted = [...labels].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
	expect(labels).toEqual(sorted);
}

const ENCODED = /\{\{encodeURIComponent\(String\(\$parameter\.(\w+)\)\.trim\(\)\)\}\}/g;
// Resolves a URL expression for the given values, as n8n does before sending.
const resolve = (url: string, values: Record<string, unknown>) =>
	url
		.slice(1)
		.replace(ENCODED, (_, name: string) => encodeURIComponent(String(values[name]).trim()));
const check = (url: string) =>
	validateRequestPath.call(
		{
			getNode: () => ({ name: 'Ayrshare', type: 'n8n-nodes-ayrshare.ayrshare', typeVersion: 1 }),
		} as unknown as IExecuteSingleFunctions,
		{ url, method: 'GET' },
	);

// The read-only endpoints, as the API docs list them: GET /ads/{network}/{endpoint}.
const READ_ENDPOINTS: Array<[string, string, string, string[]]> = [
	[
		'ad',
		'getAccounts',
		'accounts',
		['facebook', 'google', 'instagram', 'reddit', 'snapchat', 'tiktok', 'youtube'],
	],
	['ad', 'getAds', 'ads', ['facebook', 'instagram', 'reddit', 'snapchat', 'tiktok', 'youtube']],
	['ad', 'getCampaigns', 'campaigns', ['facebook', 'instagram']],
	[
		'ad',
		'getHistory',
		'history',
		['facebook', 'instagram', 'reddit', 'snapchat', 'tiktok', 'youtube'],
	],
	[
		'ad',
		'getInsights',
		'insights',
		['facebook', 'google', 'instagram', 'reddit', 'snapchat', 'tiktok', 'youtube'],
	],
	['adAudience', 'getAll', 'audiences', ['facebook', 'instagram', 'reddit', 'snapchat', 'youtube']],
	['adTargeting', 'getDsaRecommendations', 'dsaRecommendations', ['facebook', 'instagram']],
	['adTargeting', 'searchCities', 'cities', ['facebook', 'instagram', 'youtube']],
	[
		'adTargeting',
		'searchInterests',
		'interests',
		['facebook', 'instagram', 'reddit', 'snapchat', 'tiktok'],
	],
	['adTargeting', 'searchRegions', 'regions', ['facebook', 'instagram', 'tiktok', 'youtube']],
];

describe('Ads resources', () => {
	it('are registered in alphabetical order with the other resources', () => {
		const resource = props.find((p) => p.name === 'resource')!;
		const options = resource.options as INodePropertyOptions[];
		const values = options.map((o) => o.value);
		for (const r of ADS_RESOURCES) expect(values).toContain(r);
		expectAlphabetized(options.map((o) => o.name));
	});
	it('list their operations in alphabetical order', () => {
		for (const r of ADS_RESOURCES) expectAlphabetized(operationsFor(r).map((o) => o.name));
	});
	it('only read data: every operation is a GET, so none can spend money', () => {
		let count = 0;
		for (const r of ADS_RESOURCES) {
			for (const op of operationsFor(r)) {
				expect(op.routing.request.method, `${r} ${String(op.value)}`).toBe('GET');
				count++;
			}
		}
		expect(count).toBe(12);
	});
	it('give every operation an action and a description that says it is read only', () => {
		for (const r of ADS_RESOURCES) {
			for (const op of operationsFor(r)) {
				expect(op.action, `${r} ${String(op.value)}`).toBeTruthy();
				expect(op.description, `${r} ${String(op.value)}`).toMatch(/Read only\.$/);
			}
		}
	});
});

describe('Ads network field', () => {
	it.each(READ_ENDPOINTS)(
		'%s %s calls GET /ads/{network}/%s on its networks only',
		(resource, operation, endpoint, networks) => {
			const op = operationsFor(resource).find((o) => o.value === operation)!;
			expect(op.routing.request.url).toBe(`=/ads/${pathParameter('adNetwork')}/${endpoint}`);
			expect(op.routing.send?.preSend).toContain(validateRequestPath);
			expect([...networksOf(resource, operation)].sort()).toEqual(networks);
			for (const network of networks) {
				expect(resolve(op.routing.request.url, { adNetwork: network })).toBe(
					`/ads/${network}/${endpoint}`,
				);
			}
		},
	);
	it('covers the 47 read-only network endpoints, plus Google Get Campaign and Get Delegations', () => {
		const tables = { ...AD_NETWORKS, ...AD_AUDIENCE_NETWORKS, ...AD_TARGETING_NETWORKS };
		const total = Object.values(tables).reduce((n, list) => n + list.length, 0);
		expect(total).toBe(47);
		expect(READ_ENDPOINTS.reduce((n, row) => n + row[3].length, 0)).toBe(47);
	});
	it('is required, sorted by name and defaults to one of its own networks', () => {
		for (const [resource, operation] of READ_ENDPOINTS) {
			const f = field(resource, operation, 'adNetwork');
			const options = f.options as INodePropertyOptions[];
			expect(f.required).toBe(true);
			expect(options.map((o) => o.value)).toContain(f.default);
			expectAlphabetized(options.map((o) => o.name));
		}
	});
	it('refuses to build a field whose default is not one of its networks', () => {
		expect(() => adNetworkField('ad', 'x', ['google'])).toThrow();
	});
	it('stops a network value that would reach another endpoint', async () => {
		const url = operationsFor('ad').find((o) => o.value === 'getAccounts')!.routing.request.url;
		for (const bad of ['..', '.', '', '  ']) {
			await expect(check(resolve(url, { adNetwork: bad }))).rejects.toThrow(
				'An ID in this request is empty or not valid',
			);
		}
		expect(resolve(url, { adNetwork: '../profiles' })).toBe('/ads/..%2Fprofiles/accounts');
	});
});

describe('Ad fields', () => {
	it('sends the social post ID as fbPostId on Facebook and socialPostId elsewhere', () => {
		for (const operation of ['getAds', 'getHistory']) {
			const options = collectionOptions('ad', operation, 'filters');
			const fb = options.find((o) => o.name === 'fbPostId')!;
			const other = options.find((o) => o.name === 'socialPostId')!;
			expect(fb.routing?.send?.property).toBe('fbPostId');
			expect(fb.displayOptions?.show?.['/adNetwork']).toEqual(['facebook']);
			expect(other.routing?.send?.property).toBe('socialPostId');
			expect(other.displayOptions?.show?.['/adNetwork']).not.toContain('facebook');
		}
	});
	it('offers Campaign ID only where the docs list it', () => {
		const campaign = collectionOptions('ad', 'getAds', 'filters').find(
			(o) => o.name === 'campaignId',
		)!;
		expect(campaign.displayOptions?.show?.['/adNetwork']).toEqual([
			'reddit',
			'snapchat',
			'tiktok',
			'youtube',
		]);
	});
	it('offers each network only the ad statuses it accepts, all sent as status', () => {
		const statuses = collectionOptions('ad', 'getAds', 'filters').filter(
			(o) => o.displayName === 'Status',
		);
		const byNetwork: Record<string, string[]> = {};
		for (const status of statuses) {
			expect(status.routing?.send).toEqual({ type: 'query', property: 'status' });
			const values = (status.options as INodePropertyOptions[]).map((o) => o.value as string);
			for (const network of status.displayOptions?.show?.['/adNetwork'] as string[]) {
				expect(byNetwork[network], network).toBeUndefined();
				byNetwork[network] = values;
			}
		}
		expect(byNetwork).toEqual({
			facebook: ['active', 'archived', 'deleted', 'paused'],
			instagram: ['active', 'archived', 'deleted', 'paused'],
			reddit: ['active', 'archived', 'deleted', 'paused'],
			snapchat: ['active', 'paused'],
			tiktok: ['active', 'paused'],
			youtube: ['active', 'deleted', 'paused'],
		});
	});
	it('caps Limit on Get Boosted Ads and Get Ad History at the API maximum of 300', () => {
		for (const operation of ['getAds', 'getHistory']) {
			expect(field('ad', operation, 'limit').typeOptions?.maxValue).toBe(300);
			expect(field('ad', operation, 'returnAll')).toBeUndefined();
		}
	});
	it('needs an account for Get Campaigns', () => {
		const accountId = field('ad', 'getCampaigns', 'accountId');
		expect(accountId.required).toBe(true);
		expect(accountId.routing?.send).toEqual({ type: 'query', property: 'accountId' });
	});
	it('offers campaign and ad set levels only on Facebook, Instagram and Google', () => {
		const levels = fieldsFor('ad', 'getInsights').filter((p) => p.name === 'level');
		expect(levels).toHaveLength(2);
		const [full, adOnly] = levels;
		expect(full.displayOptions?.show?.adNetwork).toEqual(['facebook', 'google', 'instagram']);
		expect((full.options as INodePropertyOptions[]).map((o) => o.value)).toEqual([
			'ad',
			'adSet',
			'campaign',
		]);
		expect((adOnly.options as INodePropertyOptions[]).map((o) => o.value)).toEqual(['ad']);
		for (const level of levels) {
			expect(level.required).toBe(true);
			expect(level.routing?.send?.property).toBe('level');
		}
	});
	it('needs IDs on Google, and on Facebook and Instagram above the Ad level', () => {
		const ids = fieldsFor('ad', 'getInsights').filter((p) => p.name === 'ids');
		const shown = (network: string, level: string) =>
			ids.filter((p) => {
				const show = p.displayOptions!.show!;
				const levels = show.level as string[] | undefined;
				return (
					(show.adNetwork as string[]).includes(network) && (!levels || levels.includes(level))
				);
			});
		const levelsOf: Record<string, string[]> = {
			facebook: ['ad', 'adSet', 'campaign'],
			google: ['ad', 'adSet', 'campaign'],
			instagram: ['ad', 'adSet', 'campaign'],
			reddit: ['ad'],
			snapchat: ['ad'],
			tiktok: ['ad'],
			youtube: ['ad'],
		};
		for (const [network, levels] of Object.entries(levelsOf)) {
			for (const level of levels) {
				const fields = shown(network, level);
				expect(fields, `${network} ${level}`).toHaveLength(1);
				const needed = network === 'google' || level !== 'ad';
				expect(Boolean(fields[0].required), `${network} ${level}`).toBe(needed);
			}
		}
	});
	it('offers only the breakdowns Meta accepts', () => {
		const breakdowns = collectionOptions('ad', 'getInsights', 'additionalFields').find(
			(o) => o.name === 'breakdowns',
		)!;
		expect((breakdowns.options as INodePropertyOptions[]).map((o) => o.value)).toEqual([
			'age',
			'age,gender',
			'country',
			'gender',
			'placement',
		]);
	});
});

describe('Ad Targeting, Ad Audience, Ad Delegation and Google Ads Campaign fields', () => {
	it('needs a search term for interests and an account for DSA recommendations and audiences', () => {
		expect(field('adTargeting', 'searchInterests', 'search').required).toBe(true);
		expect(field('adTargeting', 'getDsaRecommendations', 'accountId').required).toBe(true);
		expect(field('adAudience', 'getAll', 'accountId').required).toBe(true);
	});
	it('needs a search term for cities everywhere, and for regions on TikTok and YouTube', () => {
		const cities = fieldsFor('adTargeting', 'searchCities').filter((p) => p.name === 'search');
		expect(cities).toHaveLength(1);
		expect(cities[0].required).toBe(true);
		const regions = fieldsFor('adTargeting', 'searchRegions').filter((p) => p.name === 'search');
		const required = regions
			.filter((p) => p.required)
			.flatMap((p) => p.displayOptions?.show?.adNetwork as string[]);
		const optional = regions
			.filter((p) => !p.required)
			.flatMap((p) => p.displayOptions?.show?.adNetwork as string[]);
		expect(required).toEqual(['tiktok', 'youtube']);
		expect(optional).toEqual(['facebook', 'instagram']);
		for (const p of [...cities, ...regions])
			expect(p.routing?.send).toEqual({ type: 'query', property: 'search' });
	});
	it('sends Special Ad Categories as a list, on Facebook only', () => {
		const categories = collectionOptions('adTargeting', 'searchInterests', 'additionalFields').find(
			(o) => o.name === 'specialAdCategories',
		)!;
		expect(categories.type).toBe('multiOptions');
		// the API rejects any category without an account (code 101)
		expect(categories.description).toContain('Needs Account ID');
		expect(categories.displayOptions?.show?.['/adNetwork']).toEqual(['facebook']);
		expect((categories.options as INodePropertyOptions[]).map((o) => o.value)).toEqual([
			'employment',
			'financial_product_services',
			'housing',
			'issues_elections_politics',
			'none',
		]);
	});
	it('lists delegations from the account, with no network or ID in the path', () => {
		const [op] = operationsFor('adDelegation');
		expect(op.routing.request).toEqual({ method: 'GET', url: '/ads/delegations' });
		expect(op.description).toContain('without a Profile Key');
		expect(field('adDelegation', 'getAll', 'returnAll')).toBeDefined();
		expect(op.routing.send?.paginate).toBe(true);
	});
	it('gets a Google campaign by an encoded, checked ID', async () => {
		const [op] = operationsFor('googleAdsCampaign');
		expect(op.routing.request.url).toBe(`=/ads/google/campaigns/${pathParameter('campaignId')}`);
		expect(op.routing.send?.preSend).toContain(validateRequestPath);
		expect(field('googleAdsCampaign', 'get', 'campaignId').required).toBe(true);
		expect(resolve(op.routing.request.url, { campaignId: ' 123/456 ' })).toBe(
			'/ads/google/campaigns/123%2F456',
		);
		await expect(check(resolve(op.routing.request.url, { campaignId: '..' }))).rejects.toThrow();
	});
	it('sorts every Ads collection by label', () => {
		for (const r of ADS_RESOURCES) {
			for (const p of props) {
				const show = p.displayOptions?.show?.resource as string[] | undefined;
				if (p.type !== 'collection' || !show?.includes(r)) continue;
				expectAlphabetized((p.options as INodeProperties[]).map((o) => o.displayName));
			}
		}
	});
	it('defaults every Ads limit to 50', () => {
		for (const p of props) {
			const show = p.displayOptions?.show?.resource as string[] | undefined;
			if (p.type !== 'collection' || !show?.some((r) => ADS_RESOURCES.includes(r))) continue;
			for (const o of p.options as INodeProperties[]) {
				if (o.name === 'limit') expect(o.default).toBe(50);
			}
		}
	});
});

describe('Ads docs', () => {
	it('lists every Ads resource and says they only read data', () => {
		for (const name of [
			'**Ad**',
			'**Ad Audience**',
			'**Ad Delegation**',
			'**Ad Targeting**',
			'**Google Ads Campaign**',
		]) {
			expect(readmeText).toContain(name);
			expect(changelogText).toContain(name);
		}
		expect(readmeText).toContain('none of them spend money');
		expect(readmeText).toContain(
			'Ad Delegation → Get Many and Google Ads Campaign → Get have no Network field',
		);
		expect(changelogText).toContain('none spend money');
	});
});

describe('Get Insights IDs', () => {
	const run = (qs?: Record<string, unknown>) =>
		omitBlankIds.call(
			{} as IExecuteSingleFunctions,
			{
				url: '/ads/facebook/insights',
				qs,
			} as IHttpRequestOptions,
		);

	it('runs whenever IDs is sent, on every network', () => {
		const ids = fieldsFor('ad', 'getInsights').filter((p) => p.name === 'ids');
		expect(ids).toHaveLength(3);
		for (const f of ids) expect(f.routing?.send?.preSend).toContain(omitBlankIds);
	});
	it('leaves blank IDs out, since the API rejects ids= (code 101)', async () => {
		for (const ids of ['', '   ', undefined, null]) {
			const result = await run({ ids, level: 'ad', accountId: 'act_1' });
			expect(result.qs).toEqual({ level: 'ad', accountId: 'act_1' });
		}
	});
	it('sends filled-in IDs, trimmed', async () => {
		expect((await run({ ids: ' 1,2\n', level: 'campaign' })).qs).toEqual({
			ids: '1,2',
			level: 'campaign',
		});
		expect((await run()).qs).toBeUndefined();
	});
});

describe('Get Boosted Ads lookup filter', () => {
	const run = (adNetwork: string, qs: Record<string, unknown>) =>
		requireAdLookup.call(
			{
				getNodeParameter: (name: string) => (name === 'adNetwork' ? adNetwork : undefined),
				getNode: () => ({ name: 'Ayrshare' }),
			} as unknown as IExecuteSingleFunctions,
			{ url: `/ads/${adNetwork}/ads`, qs } as IHttpRequestOptions,
		);

	it('runs on Get Boosted Ads', () => {
		const op = operationsFor('ad').find((o) => o.value === 'getAds')!;
		expect(op.routing.send?.preSend).toEqual([validateRequestPath, requireAdLookup]);
	});
	const NETWORKS = ['facebook', 'instagram', 'reddit', 'snapchat', 'tiktok', 'youtube'];

	it('stops every network before sending when no lookup filter is set', async () => {
		for (const network of NETWORKS) {
			for (const qs of [{}, { status: 'active', limit: 50 }, { accountId: '  ', adId: '' }]) {
				await expect(run(network, qs)).rejects.toThrow('needs a filter to find boosted ads');
			}
		}
	});
	it('names only the filters each network shows', async () => {
		for (const network of NETWORKS) {
			const error = await run(network, {}).catch((e: { description?: string }) => e);
			const campaignField = collectionOptions('ad', 'getAds', 'filters').find(
				(o) => o.name === 'campaignId',
			)!;
			const shown = (campaignField.displayOptions?.show?.['/adNetwork'] as string[]).includes(
				network,
			);
			expect((error as { description: string }).description.includes('Campaign ID')).toBe(shown);
		}
	});
	it('sends on every network when any lookup filter that network shows is set', async () => {
		const filters = adDescription.find(
			(p) => p.name === 'filters' && p.displayOptions?.show?.operation?.includes('getAds'),
		)!;
		for (const network of NETWORKS) {
			const shown = (filters.options as INodeProperties[]).filter((o) => {
				const only = o.displayOptions?.show?.['/adNetwork'] as string[] | undefined;
				return !only || only.includes(network);
			});
			const lookups = shown
				.map((o) => (o.routing?.send?.property as string) ?? o.name)
				.filter((key) => AD_LOOKUP_KEYS.includes(key));
			expect(lookups.length).toBeGreaterThanOrEqual(4);
			for (const key of lookups) {
				await expect(run(network, { [key]: 'x1' })).resolves.toBeTruthy();
			}
		}
	});
	it('lets Campaign ID find ads on the networks that show it', async () => {
		for (const network of ['reddit', 'snapchat', 'tiktok', 'youtube']) {
			await expect(run(network, { campaignId: '123' })).resolves.toBeTruthy();
		}
	});
});

const fakeNode = (params: Record<string, unknown> = {}) =>
	({
		getNodeParameter: (name: string) => params[name],
		getNode: () => ({ name: 'Ayrshare' }),
	}) as unknown as IExecuteSingleFunctions;

describe('Get Insights target check', () => {
	const run = (qs: Record<string, unknown>) =>
		requireInsightsTarget.call(fakeNode(), {
			url: '/ads/facebook/insights',
			qs,
		} as IHttpRequestOptions);

	it('runs on Get Insights', () => {
		const op = operationsFor('ad').find((o) => o.value === 'getInsights')!;
		expect(op.routing.send?.preSend).toEqual([validateRequestPath, requireInsightsTarget]);
	});
	it('stops the Ad level when IDs and Account ID are both empty', async () => {
		for (const qs of [{ level: 'ad' }, { level: 'ad', ids: ' ', accountId: '' }]) {
			await expect(run(qs)).rejects.toThrow('Get Insights needs IDs or an Account ID');
		}
	});
	it('sends the Ad level with either one set, and leaves other levels to the IDs field', async () => {
		await expect(run({ level: 'ad', ids: '1' })).resolves.toBeTruthy();
		await expect(run({ level: 'ad', accountId: 'act_1' })).resolves.toBeTruthy();
		await expect(run({ level: 'campaign', ids: '1' })).resolves.toBeTruthy();
	});
});

describe('Search Interests special ad categories check', () => {
	const run = (qs: Record<string, unknown>) =>
		requireAccountForCategories.call(fakeNode(), {
			url: '/ads/facebook/interests',
			qs,
		} as IHttpRequestOptions);

	it('runs on Search Interests, and asks TikTok, which has no cursor, for its largest page', async () => {
		const op = operationsFor('adTargeting').find((o) => o.value === 'searchInterests')!;
		const [path, categories, tiktokPage] = op.routing.send!.preSend!;
		expect([path, categories]).toEqual([validateRequestPath, requireAccountForCategories]);
		expect(op.routing.send?.preSend).toHaveLength(3);
		const send = (adNetwork: string) =>
			tiktokPage.call(fakeNode({ adNetwork }), {
				url: '/ads/x/interests',
				qs: { search: 'coffee' },
			} as IHttpRequestOptions);
		expect((await send('tiktok')).qs).toEqual({ search: 'coffee', limit: 100 });
		expect((await send('reddit')).qs).toEqual({ search: 'coffee' });
	});
	it('stops any category without an Account ID, since Facebook rejects it (code 101)', async () => {
		for (const specialAdCategories of [['none'], ['housing', 'employment'], 'housing']) {
			await expect(run({ search: 'x', specialAdCategories })).rejects.toThrow(
				'Special Ad Categories needs an Account ID',
			);
		}
	});
	it('sends with an Account ID, or with no categories', async () => {
		await expect(
			run({ search: 'x', specialAdCategories: ['housing'], accountId: 'act_1' }),
		).resolves.toBeTruthy();
		await expect(run({ search: 'x', specialAdCategories: [] })).resolves.toBeTruthy();
		await expect(run({ search: 'x' })).resolves.toBeTruthy();
	});
});

describe('Ads per-network fields', () => {
	// Every collection option limited to some networks, as the API docs list them.
	const EXPECTED: Record<string, string[]> = {
		'ad.getAds.filters.campaignId': ['reddit', 'snapchat', 'tiktok', 'youtube'],
		'ad.getAds.filters.fbPostId': ['facebook'],
		'ad.getAds.filters.includeBoostedByOthers': ['facebook', 'instagram', 'tiktok'],
		'ad.getAds.filters.socialPostId': ['instagram', 'reddit', 'snapchat', 'tiktok', 'youtube'],
		'ad.getAds.filters.status': ['facebook', 'instagram', 'reddit'],
		'ad.getAds.filters.statusActiveOrPaused': ['snapchat', 'tiktok'],
		'ad.getAds.filters.statusYouTube': ['youtube'],
		'ad.getHistory.filters.fbPostId': ['facebook'],
		'ad.getHistory.filters.includeBoostedByOthers': ['facebook', 'instagram', 'tiktok'],
		'ad.getHistory.filters.socialPostId': ['instagram', 'reddit', 'snapchat', 'tiktok', 'youtube'],
		'ad.getInsights.additionalFields.breakdowns': ['facebook', 'instagram'],
		'adTargeting.searchCities.additionalFields.countryCode': ['youtube'],
		'adTargeting.searchInterests.additionalFields.accountId': ['facebook', 'tiktok'],
		'adTargeting.searchInterests.additionalFields.specialAdCategories': ['facebook'],
	};

	it('limits each option to the networks that accept it, and no others', () => {
		const found: Record<string, string[]> = {};
		for (const resource of ADS_RESOURCES) {
			for (const collection of props.filter(
				(p) =>
					p.type === 'collection' &&
					(p.displayOptions?.show?.resource as string[] | undefined)?.includes(resource),
			)) {
				for (const operation of collection.displayOptions!.show!.operation as string[]) {
					for (const option of collection.options as INodeProperties[]) {
						const networks = option.displayOptions?.show?.['/adNetwork'] as string[] | undefined;
						if (networks) {
							found[`${resource}.${operation}.${collection.name}.${option.name}`] = [
								...networks,
							].sort();
						}
					}
				}
			}
		}
		expect(found).toEqual(EXPECTED);
	});
	it('shows a collection only on the networks that have an option in it', () => {
		const collectionNetworks = (resource: string, operation: string) =>
			fieldsFor(resource, operation).find((p) => p.name === 'additionalFields')!.displayOptions!
				.show!.adNetwork;
		expect(collectionNetworks('adTargeting', 'searchCities')).toEqual(['youtube']);
		expect(collectionNetworks('adTargeting', 'searchInterests')).toEqual(['facebook', 'tiktok']);
	});
	it('keeps Limit and Next Page out of the collections, since Return All and Limit replace them', () => {
		const inCollections = props
			.filter(
				(p) =>
					p.type === 'collection' &&
					ADS_RESOURCES.includes(p.displayOptions?.show?.resource?.[0] as string),
			)
			.flatMap((p) => (p.options as INodeProperties[]).map((o) => o.name));
		expect(inCollections).not.toContain('limit');
		expect(inCollections).not.toContain('next');
	});
});
