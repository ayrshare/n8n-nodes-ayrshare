import type { INodeProperties } from 'n8n-workflow';
import { validateRequestPath } from '../requestPath';
import {
	adNetworkField,
	adsUrl,
	NEXT_PAGE_DESCRIPTION,
	onlyFor,
	query,
	type AdNetwork,
} from '../ad/shared';

const RESOURCE = 'adTargeting';

// The networks each lookup supports, as GET /ads/{network}/... lists them.
export const AD_TARGETING_NETWORKS: Record<string, AdNetwork[]> = {
	getDsaRecommendations: ['facebook', 'instagram'],
	searchCities: ['facebook', 'instagram', 'youtube'],
	searchInterests: ['facebook', 'instagram', 'reddit', 'snapchat', 'tiktok'],
	searchRegions: ['facebook', 'instagram', 'tiktok', 'youtube'],
};

const show = (operation: string, networks?: AdNetwork[]) => ({
	show: {
		resource: [RESOURCE],
		operation: [operation],
		...(networks ? { adNetwork: networks } : {}),
	},
});

function getOperation(
	name: string,
	value: string,
	endpoint: string,
	action: string,
	description: string,
) {
	return {
		name,
		value,
		action,
		description,
		routing: {
			request: { method: 'GET' as const, url: adsUrl(endpoint) },
			send: { preSend: [validateRequestPath] },
		},
	};
}

const limitOption = (): INodeProperties => ({
	displayName: 'Limit',
	name: 'limit',
	type: 'number',
	typeOptions: { minValue: 1 },
	default: 50,
	description: 'Max number of results to return',
	routing: query('limit'),
});

export const adTargetingDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: [RESOURCE] } },
		options: [
			getOperation(
				'Get DSA Recommendations',
				'getDsaRecommendations',
				'dsaRecommendations',
				'Get DSA beneficiary and payer recommendations',
				'Get the beneficiary and payer names Meta suggests for ads that target the EU, as the Digital Services Act requires. Read only.',
			),
			getOperation(
				'Search Cities',
				'searchCities',
				'cities',
				'Search cities to target',
				'Find city IDs to target an ad at. Read only.',
			),
			getOperation(
				'Search Interests',
				'searchInterests',
				'interests',
				'Search interests to target',
				'Find interest IDs to target an ad at. Read only.',
			),
			getOperation(
				'Search Regions',
				'searchRegions',
				'regions',
				'Search regions to target',
				'Find region IDs, such as states or provinces, to target an ad at. Read only.',
			),
		],
		default: 'searchInterests',
	},
	...Object.entries(AD_TARGETING_NETWORKS).map(([operation, networks]) =>
		adNetworkField(RESOURCE, operation, networks),
	),

	// Get DSA Recommendations
	{
		displayName: 'Account ID',
		name: 'accountId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. act_1234567890',
		description: 'The ad account ID, from Ad → Get Ad Accounts',
		displayOptions: show('getDsaRecommendations'),
		routing: query('accountId'),
	},

	// Search Cities
	{
		displayName: 'Search',
		name: 'search',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. Boston',
		description: 'The city name to look for, in full or in part',
		displayOptions: show('searchCities'),
		routing: query('search'),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('searchCities'),
		options: [
			{
				displayName: 'Country Code',
				name: 'countryCode',
				type: 'string',
				default: '',
				placeholder: 'e.g. US',
				description: 'Only cities in the country with this two-letter code',
				displayOptions: onlyFor(['youtube']),
				routing: query('countryCode'),
			},
			limitOption(),
		],
	},

	// Search Interests
	{
		displayName: 'Search',
		name: 'search',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. coffee',
		description: 'The interest to look for',
		displayOptions: show('searchInterests'),
		routing: query('search'),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('searchInterests'),
		options: [
			{
				displayName: 'Account ID',
				name: 'accountId',
				type: 'string',
				default: '',
				description:
					'The ad account ID. On Facebook it is needed when Special Ad Categories is set.',
				displayOptions: onlyFor(['facebook', 'tiktok']),
				routing: query('accountId'),
			},
			{
				...limitOption(),
				displayOptions: onlyFor(['facebook', 'instagram', 'tiktok']),
			},
			{
				displayName: 'Next Page',
				name: 'next',
				type: 'string',
				default: '',
				description: NEXT_PAGE_DESCRIPTION,
				displayOptions: onlyFor(['facebook', 'instagram']),
				routing: query('next'),
			},
			{
				displayName: 'Special Ad Categories',
				name: 'specialAdCategories',
				type: 'multiOptions',
				default: [],
				description:
					'Only interests Meta allows a housing, employment, financial or political ad to target. Use it before boosting such a post. Needs Account ID.',
				displayOptions: onlyFor(['facebook']),
				options: [
					{ name: 'Employment', value: 'employment' },
					{ name: 'Financial Products and Services', value: 'financial_product_services' },
					{ name: 'Housing', value: 'housing' },
					{ name: 'Issues, Elections or Politics', value: 'issues_elections_politics' },
					{ name: 'None', value: 'none' },
				],
				routing: query('specialAdCategories'),
			},
		],
	},

	// Search Regions
	{
		displayName: 'Search',
		name: 'search',
		type: 'string',
		default: '',
		placeholder: 'e.g. California',
		description:
			'The region name to look for, in full or in part. Left empty, you get a mixed sample of regions from many countries, not a full list.',
		displayOptions: show('searchRegions', ['facebook', 'instagram']),
		routing: query('search'),
	},
	{
		displayName: 'Search',
		name: 'search',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. California',
		description:
			'The region name to look for, in full or in part. TikTok and YouTube searches need one.',
		displayOptions: show('searchRegions', ['tiktok', 'youtube']),
		routing: query('search'),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('searchRegions'),
		options: [limitOption()],
	},
];
