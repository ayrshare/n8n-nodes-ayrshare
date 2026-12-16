import {
	NodeOperationError,
	type IExecuteSingleFunctions,
	type IHttpRequestOptions,
	type INodeProperties,
	type INodePropertyOptions,
} from 'n8n-workflow';
import { isBlank, omitBlankQuery, type PreSend } from '../blankQuery';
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

export const NEXT_PAGE_DESCRIPTION =
	'The next value from the previous response, to get the next page of results';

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
) {
	return {
		name,
		value,
		action,
		description,
		routing: {
			request: { method: 'GET' as const, url: adsUrl(endpoint) },
			send: { preSend: [validateRequestPath, ...checks] },
		},
	};
}

export function limitOption(maxValue?: number): INodeProperties {
	return {
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1, ...(maxValue ? { maxValue } : {}) },
		default: 50,
		description: 'Max number of results to return',
		routing: query('limit'),
	};
}

export const nextOption: INodeProperties = {
	displayName: 'Next Page',
	name: 'next',
	type: 'string',
	default: '',
	description: NEXT_PAGE_DESCRIPTION,
	routing: query('next'),
};

/**
 * Leaves a blank IDs field out of the request and trims a filled one. The API
 * rejects `ids=` (error 101), and Get Insights at the Ad level is meant to work
 * with IDs left empty and Account ID set instead.
 */
export const omitBlankIds = omitBlankQuery('ids');

/**
 * Stops Get Boosted Ads on Facebook or Instagram before it is sent when no
 * lookup filter is set. Those networks need at least one of them, and every
 * filter is optional in the node, so the empty request would only come back
 * as error 101.
 */
export async function requireAdLookup(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const network = this.getNodeParameter('adNetwork') as AdNetwork;
	if (network !== 'facebook' && network !== 'instagram') return requestOptions;
	const qs = requestOptions.qs ?? {};
	const lookups = ['accountId', 'adId', 'postId', 'fbPostId', 'socialPostId'];
	if (lookups.every((key) => isBlank(qs[key]))) {
		throw new NodeOperationError(
			this.getNode(),
			`${AD_NETWORK_NAMES[network]} needs a filter to find boosted ads`,
			{
				description:
					'Add at least one of these filters: Account ID, Ad ID, Post ID or Social Post ID. Nothing was sent.',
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
