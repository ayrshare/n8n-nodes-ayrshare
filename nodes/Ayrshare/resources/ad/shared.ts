import {
	NodeOperationError,
	type IExecuteSingleFunctions,
	type IHttpRequestOptions,
	type INodeProperties,
	type INodePropertyOptions,
} from 'n8n-workflow';
import { pathParameter } from '../requestPath';

export type AdNetwork =
	| 'facebook'
	| 'google'
	| 'instagram'
	| 'linkedin'
	| 'pinterest'
	| 'reddit'
	| 'snapchat'
	| 'tiktok'
	| 'youtube';

const AD_NETWORK_NAMES: Record<AdNetwork, string> = {
	facebook: 'Facebook',
	google: 'Google Ads',
	instagram: 'Instagram',
	linkedin: 'LinkedIn',
	pinterest: 'Pinterest',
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

/**
 * Leaves a blank IDs field out of the request and trims a filled one.
 *
 * n8n sends an empty top-level field as `ids=`, and the API rejects an empty
 * `ids` (error 101). Get Insights at the Ad level is meant to work with IDs
 * left empty and Account ID set instead.
 */
export async function omitBlankIds(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const qs = requestOptions.qs;
	if (qs && 'ids' in qs) {
		const ids = qs.ids === undefined || qs.ids === null ? '' : String(qs.ids).trim();
		if (ids) {
			qs.ids = ids;
		} else {
			delete qs.ids;
		}
	}
	return requestOptions;
}

const isBlank = (value: unknown) =>
	value === undefined || value === null || String(value).trim() === '';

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
