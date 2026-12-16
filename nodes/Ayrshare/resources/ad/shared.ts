import {
	NodeOperationError,
	type IExecuteSingleFunctions,
	type IHttpRequestOptions,
	type INodeProperties,
	type INodePropertyOptions,
} from 'n8n-workflow';
import { isBlank, omitBlankQuery, type PreSend } from '../blankQuery';
import { metaPaginationNext, paginateList, type ListConfig } from '../listOutput';
import { pathParameter, validateRequestPath } from '../requestPath';

export type AdNetwork =
	'facebook' | 'google' | 'instagram' | 'reddit' | 'snapchat' | 'tiktok' | 'youtube';

const AD_NETWORK_NAMES: Record<AdNetwork, string> = {
	facebook: 'Facebook',
	google: 'Google Ads',
	instagram: 'Instagram',
	reddit: 'Reddit',
	snapchat: 'Snapchat',
	tiktok: 'TikTok',
	youtube: 'YouTube',
};

/** The networks as options, sorted by name the way n8n lint expects. */
export function adNetworkOptions(networks: AdNetwork[]): INodePropertyOptions[] {
	return networks
		.map((value) => ({ name: AD_NETWORK_NAMES[value], value }))
		.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
}

/**
 * The Network field of one operation. Each operation lists only the networks
 * its endpoint supports, so the field is defined once per operation.
 */
export function adNetworkField(
	resource: string,
	operation: string,
	networks: AdNetwork[],
): INodeProperties {
	if (!networks.includes('facebook')) {
		throw new Error(`Network field for ${operation} needs a default from its own networks`);
	}
	return {
		displayName: 'Network',
		name: 'adNetwork',
		type: 'options',
		required: true,
		default: 'facebook',
		options: adNetworkOptions(networks),
		description: 'The ad network to send the request to',
		displayOptions: {
			show: {
				resource: [resource],
				operation: [operation],
			},
		},
	};
}

/** The URL of an Ads endpoint whose network is the operation's Network field. */
export function adsUrl(endpoint: string): string {
	return `=/ads/${pathParameter('adNetwork')}/${endpoint}`;
}

/** Routing that sends a field as a query parameter. */
export function query(property: string): INodeProperties['routing'] {
	return { send: { type: 'query', property } };
}

/** Shows a collection option only for some networks of the operation. */
export function onlyFor(networks: AdNetwork[]): INodeProperties['displayOptions'] {
	return { show: { '/adNetwork': networks } };
}

/** Display rules for one operation of an Ads resource, optionally on some networks only. */
export function adsShow(resource: string) {
	return (operation: string, networks?: AdNetwork[]): INodeProperties['displayOptions'] => ({
		show: {
			resource: [resource],
			operation: [operation],
			...(networks ? { adNetwork: networks } : {}),
		},
	});
}

/** A read-only Ads operation: a GET to the endpoint on the chosen network. */
export function adsReadOperation(
	name: string,
	value: string,
	endpoint: string,
	action: string,
	description: string,
	checks: PreSend[] = [],
	list?: ListConfig,
) {
	return {
		name,
		value,
		action,
		description,
		routing: {
			request: { method: 'GET' as const, url: adsUrl(endpoint) },
			send: { preSend: [validateRequestPath, ...checks], ...(list && { paginate: true }) },
			...(list && { operations: { pagination: paginateList(list) } }),
		},
	};
}

/** The `meta.pagination.next` cursor of the Ads lists that page, sent back as `next`. */
export const NEXT_CURSOR: ListConfig['cursor'] = { param: 'next', next: metaPaginationNext };

/**
 * Asks for the largest page on networks that take a page size but return no
 * cursor, so Return All gets every result there is. The other networks of the
 * operation don't take a page size, so it isn't sent to them.
 */
export function largestPageOn(networks: AdNetwork[], max: number): PreSend {
	return async function (this: IExecuteSingleFunctions, requestOptions: IHttpRequestOptions) {
		if (networks.includes(this.getNodeParameter('adNetwork') as AdNetwork)) {
			requestOptions.qs = { ...requestOptions.qs, limit: max };
		}
		return requestOptions;
	};
}

/**
 * Leaves a blank IDs field out of the request and trims a filled one. The API
 * rejects `ids=` (error 101), and Get Insights at the Ad level is meant to work
 * with IDs left empty and Account ID set instead.
 */
export const omitBlankIds = omitBlankQuery('ids');

/**
 * The query keys that let the API find boosted ads, the same on every network.
 * The API also takes the network's own post ID field (fbPostId on Facebook) as
 * a Social Post ID. Status and Limit narrow a lookup but are not one.
 */
export const AD_LOOKUP_KEYS = [
	'accountId',
	'adId',
	'campaignId',
	'postId',
	'socialPostId',
	'fbPostId',
];

/**
 * Networks where Get Boosted Ads shows a Campaign ID filter, as the docs list
 * it. The field and the missing-filter message both read this list.
 */
export const CAMPAIGN_FILTER_NETWORKS: AdNetwork[] = ['reddit', 'snapchat', 'tiktok', 'youtube'];

/**
 * Stops Get Boosted Ads before it is sent when no lookup filter is set. Every
 * network needs at least one, and every filter is optional in the node, so the
 * empty request would only come back as error 101.
 */
export async function requireAdLookup(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const network = this.getNodeParameter('adNetwork') as AdNetwork;
	const qs = requestOptions.qs ?? {};
	if (AD_LOOKUP_KEYS.every((key) => isBlank(qs[key]))) {
		const filters = CAMPAIGN_FILTER_NETWORKS.includes(network)
			? 'Account ID, Ad ID, Campaign ID, Post ID or Social Post ID'
			: 'Account ID, Ad ID, Post ID or Social Post ID';
		throw new NodeOperationError(
			this.getNode(),
			`${AD_NETWORK_NAMES[network]} needs a filter to find boosted ads`,
			{
				description: `Add at least one of these filters: ${filters}. Status and Limit alone are not enough. Nothing was sent.`,
			},
		);
	}
	return requestOptions;
}

/**
 * Stops Get Insights at the Ad level before it is sent when both IDs and
 * Account ID are empty. Every network except Google, where IDs is required,
 * needs one of them, so the request would only come back as error 101.
 */
export async function requireInsightsTarget(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const qs = requestOptions.qs ?? {};
	if (qs.level === 'ad' && isBlank(qs.ids) && isBlank(qs.accountId)) {
		throw new NodeOperationError(this.getNode(), 'Get Insights needs IDs or an Account ID', {
			description:
				'Set IDs, or set Account ID under Additional Fields to report on the ads created through Ayrshare in that account. Nothing was sent.',
		});
	}
	return requestOptions;
}

/**
 * Stops Search Interests on Facebook before it is sent when Special Ad
 * Categories is set without an Account ID. Facebook rejects that request with
 * error 101, whatever the categories are.
 */
export async function requireAccountForCategories(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const qs = requestOptions.qs ?? {};
	const categories = qs.specialAdCategories;
	const hasCategories = Array.isArray(categories) ? categories.length > 0 : !isBlank(categories);
	if (hasCategories && isBlank(qs.accountId)) {
		throw new NodeOperationError(this.getNode(), 'Special Ad Categories needs an Account ID', {
			description: 'Set Account ID under Additional Fields. Nothing was sent.',
		});
	}
	return requestOptions;
}
