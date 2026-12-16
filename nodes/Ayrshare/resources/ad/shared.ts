import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';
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
