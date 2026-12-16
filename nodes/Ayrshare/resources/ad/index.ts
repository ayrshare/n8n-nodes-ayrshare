import type { IExecuteSingleFunctions, IHttpRequestOptions, INodeProperties } from 'n8n-workflow';

type PreSend = (
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
) => Promise<IHttpRequestOptions>;
import { validateRequestPath } from '../requestPath';
import {
	adNetworkField,
	adsUrl,
	NEXT_PAGE_DESCRIPTION,
	omitBlankIds,
	onlyFor,
	query,
	requireAdLookup,
	type AdNetwork,
} from './shared';

const RESOURCE = 'ad';

// The networks each read operation supports, as GET /ads/{network}/... lists them.
export const AD_NETWORKS: Record<string, AdNetwork[]> = {
	getAccounts: ['facebook', 'google', 'instagram', 'reddit', 'snapchat', 'tiktok', 'youtube'],
	getAds: ['facebook', 'instagram', 'reddit', 'snapchat', 'tiktok', 'youtube'],
	getCampaigns: ['facebook', 'instagram'],
	getHistory: ['facebook', 'instagram', 'reddit', 'snapchat', 'tiktok', 'youtube'],
	getInsights: ['facebook', 'google', 'instagram', 'reddit', 'snapchat', 'tiktok', 'youtube'],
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

// Collection options in the order n8n lint expects: by label, ignoring case.
const byName = (list: INodeProperties[]) =>
	[...list].sort((a, b) => a.displayName.toLowerCase().localeCompare(b.displayName.toLowerCase()));

const limitOption = (maxValue?: number): INodeProperties => ({
	displayName: 'Limit',
	name: 'limit',
	type: 'number',
	typeOptions: { minValue: 1, ...(maxValue ? { maxValue } : {}) },
	default: 50,
	description: 'Max number of results to return',
	routing: query('limit'),
});

const nextOption: INodeProperties = {
	displayName: 'Next Page',
	name: 'next',
	type: 'string',
	default: '',
	description: NEXT_PAGE_DESCRIPTION,
	routing: query('next'),
};

const dateOption = (displayName: string, name: string, description: string): INodeProperties => ({
	displayName,
	name,
	type: 'string',
	default: '',
	placeholder: 'e.g. 2026-12-01',
	description,
	routing: query(name),
});

// Facebook calls the social post ID fbPostId; the other networks call it socialPostId.
const socialPostIdOptions: INodeProperties[] = [
	{
		displayName: 'Social Post ID',
		name: 'fbPostId',
		type: 'string',
		default: '',
		description: 'Only ads of the post with this Facebook post ID',
		displayOptions: onlyFor(['facebook']),
		routing: query('fbPostId'),
	},
	{
		displayName: 'Social Post ID',
		name: 'socialPostId',
		type: 'string',
		default: '',
		description: 'Only ads of the post with this ID from the social network',
		displayOptions: onlyFor(['instagram', 'reddit', 'snapchat', 'tiktok', 'youtube']),
		routing: query('socialPostId'),
	},
];

const commonFilters = (limitMax?: number): INodeProperties[] => [
	{
		displayName: 'Account ID',
		name: 'accountId',
		type: 'string',
		default: '',
		description: 'Only ads in this ad account',
		routing: query('accountId'),
	},
	{
		displayName: 'Ad ID',
		name: 'adId',
		type: 'string',
		default: '',
		description: 'Only the ad with this ID',
		routing: query('adId'),
	},
	{
		displayName: 'Include Boosted by Others',
		name: 'includeBoostedByOthers',
		type: 'boolean',
		default: false,
		description:
			"Whether to also return ads that another profile of your account paid for on this profile's posts",
		displayOptions: onlyFor(['facebook', 'instagram', 'tiktok']),
		routing: query('includeBoostedByOthers'),
	},
	limitOption(limitMax),
	{
		displayName: 'Post ID',
		name: 'postId',
		type: 'string',
		default: '',
		description: 'Only ads of the post with this Ayrshare post ID',
		routing: query('postId'),
	},
	...socialPostIdOptions,
];

// Each network accepts its own status values, so each group gets its own Status field.
const STATUS_GROUPS: Array<[string, AdNetwork[], string[]]> = [
	['status', ['facebook', 'instagram', 'reddit'], ['active', 'archived', 'deleted', 'paused']],
	['statusActiveOrPaused', ['snapchat', 'tiktok'], ['active', 'paused']],
	['statusYouTube', ['youtube'], ['active', 'deleted', 'paused']],
];

const statusOptions: INodeProperties[] = STATUS_GROUPS.map(([name, networks, values]) => ({
	displayName: 'Status',
	name,
	type: 'options',
	default: 'active',
	description: 'Only ads with this status',
	displayOptions: onlyFor(networks),
	options: values.map((value) => ({ name: value[0].toUpperCase() + value.slice(1), value })),
	routing: query('status'),
}));

export const adDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: [RESOURCE] } },
		options: [
			getOperation(
				'Get Ad Accounts',
				'getAccounts',
				'accounts',
				'Get ad accounts',
				'Get the ad accounts of the linked network account. Read only.',
			),
			getOperation(
				'Get Ad History',
				'getHistory',
				'history',
				'Get ad history',
				'Get spend and results of past and current boosted ads, day by day. Read only.',
			),
			getOperation(
				'Get Boosted Ads',
				'getAds',
				'ads',
				'Get boosted ads',
				'Get boosted ads with their status, budget and results. Read only.',
				[requireAdLookup],
			),
			getOperation(
				'Get Campaigns',
				'getCampaigns',
				'campaigns',
				'Get ad campaigns',
				'Get the campaigns in a Facebook or Instagram ad account. Read only.',
			),
			getOperation(
				'Get Insights',
				'getInsights',
				'insights',
				'Get ad insights',
				'Get performance metrics for campaigns, ad sets or ads. Read only.',
			),
		],
		default: 'getAds',
	},
	...Object.entries(AD_NETWORKS).map(([operation, networks]) =>
		adNetworkField(RESOURCE, operation, networks),
	),

	// Get Ad Accounts
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('getAccounts', ['facebook', 'instagram', 'snapchat']),
		options: [limitOption(), nextOption],
	},

	// Get Boosted Ads
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		description:
			'Facebook and Instagram need at least one of Account ID, Ad ID, Post ID or Social Post ID',
		displayOptions: show('getAds'),
		options: byName([
			...commonFilters(300),
			{
				displayName: 'Campaign ID',
				name: 'campaignId',
				type: 'string',
				default: '',
				description: 'Only ads in this campaign',
				displayOptions: onlyFor(['reddit', 'snapchat', 'tiktok', 'youtube']),
				routing: query('campaignId'),
			},
			...statusOptions,
		]),
	},

	// Get Ad History
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show('getHistory'),
		options: byName([
			...commonFilters(),
			dateOption('End Date', 'endDate', 'Last day, as YYYY-MM-DD. Defaults to today.'),
			dateOption(
				'Start Date',
				'startDate',
				'First day, as YYYY-MM-DD. Defaults to 30 days before the end date.',
			),
		]),
	},

	// Get Campaigns
	{
		displayName: 'Account ID',
		name: 'accountId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. act_1234567890',
		description: 'The ad account ID, from Get Ad Accounts',
		displayOptions: show('getCampaigns'),
		routing: query('accountId'),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('getCampaigns'),
		options: [limitOption(), nextOption],
	},

	// Get Insights
	{
		displayName: 'Level',
		name: 'level',
		type: 'options',
		required: true,
		default: 'ad',
		description: 'What each row reports on',
		options: [
			{ name: 'Ad', value: 'ad' },
			{ name: 'Ad Set (Ad Group on Google)', value: 'adSet' },
			{ name: 'Campaign', value: 'campaign' },
		],
		displayOptions: show('getInsights', ['facebook', 'google', 'instagram']),
		routing: query('level'),
	},
	{
		displayName: 'Level',
		name: 'level',
		type: 'options',
		required: true,
		default: 'ad',
		description: 'Reddit, Snapchat, TikTok and YouTube report on ads only',
		options: [{ name: 'Ad', value: 'ad' }],
		displayOptions: show('getInsights', ['reddit', 'snapchat', 'tiktok', 'youtube']),
		routing: query('level'),
	},
	{
		displayName: 'IDs',
		name: 'ids',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. 1234567890,2345678901',
		description:
			'Comma-separated campaign, ad group or ad IDs, up to 50, all from one Google Ads account',
		displayOptions: show('getInsights', ['google']),
		routing: { send: { type: 'query', property: 'ids', preSend: [omitBlankIds] } },
	},
	{
		displayName: 'IDs',
		name: 'ids',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. 120210000000000001,120210000000000002',
		description: 'Comma-separated campaign or ad set IDs, up to 50',
		displayOptions: {
			show: {
				resource: [RESOURCE],
				operation: ['getInsights'],
				adNetwork: ['facebook', 'instagram'],
				level: ['adSet', 'campaign'],
			},
		},
		routing: { send: { type: 'query', property: 'ids', preSend: [omitBlankIds] } },
	},
	{
		displayName: 'IDs',
		name: 'ids',
		type: 'string',
		default: '',
		placeholder: 'e.g. 120210000000000001,120210000000000002',
		description:
			'Comma-separated ad IDs, up to 50. Leave empty and set Account ID to report on the ads created through Ayrshare in that account.',
		displayOptions: {
			show: {
				resource: [RESOURCE],
				operation: ['getInsights'],
				adNetwork: ['facebook', 'instagram', 'reddit', 'snapchat', 'tiktok', 'youtube'],
				level: ['ad'],
			},
		},
		routing: { send: { type: 'query', property: 'ids', preSend: [omitBlankIds] } },
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('getInsights'),
		options: [
			{
				displayName: 'Account ID',
				name: 'accountId',
				type: 'string',
				default: '',
				description:
					'The ad account ID. At the Ad level with IDs left empty, reports on the ads created through Ayrshare in this account.',
				routing: query('accountId'),
			},
			{
				displayName: 'Breakdown',
				name: 'breakdowns',
				type: 'options',
				default: 'age',
				description: 'Split each day into one row per value',
				displayOptions: onlyFor(['facebook', 'instagram']),
				options: [
					{ name: 'Age', value: 'age' },
					{ name: 'Age and Gender', value: 'age,gender' },
					{ name: 'Country', value: 'country' },
					{ name: 'Gender', value: 'gender' },
					{ name: 'Placement', value: 'placement' },
				],
				routing: query('breakdowns'),
			},
			dateOption('End Date', 'endDate', 'Last day, as YYYY-MM-DD. Defaults to today.'),
			{
				displayName: 'Metrics',
				name: 'metrics',
				type: 'string',
				default: '',
				placeholder: 'e.g. spend,impressions,clicks',
				description: 'Comma-separated metrics to return. Leave empty to get them all.',
				routing: query('metrics'),
			},
			{
				...nextOption,
				displayOptions: onlyFor(['facebook', 'instagram']),
			},
			dateOption('Start Date', 'startDate', 'First day, as YYYY-MM-DD. Defaults to 30 days ago.'),
		],
	},
];
