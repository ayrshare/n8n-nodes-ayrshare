import type { INodeProperties } from 'n8n-workflow';
import { pathParameter, validateRequestPath } from '../requestPath';
import {
	firstList,
	limitField,
	paginateList,
	returnAllFields,
	type ListConfig,
} from '../listOutput';

const KEYWORD_SEARCH_LIST: ListConfig = {
	results: 'tweets',
	// the API takes 10 to 100 tweets; a smaller Limit still asks for 10
	pageSize: { param: 'limit', max: 100, min: 10 },
};

const PAGE_SEARCH_LIST: ListConfig = {
	results: firstList(['facebook', 'linkedin']),
	// LinkedIn answers HTTP 404 with an empty `linkedin` list when nothing matches
	noResults: (body) => Array.isArray(body.linkedin) && body.linkedin.length === 0,
};

const showOnlyForBrand = {
	resource: ['brand'],
};

export const brandDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForBrand,
		},
		options: [
			{
				name: 'Get by User',
				value: 'getByUser',
				action: 'Get brand info by user',
				description: 'Get public account information of any user on the supported social networks',
				routing: {
					request: {
						method: 'GET',
						url: '/brand/byUser',
					},
				},
			},
			{
				name: 'Search Keyword',
				value: 'searchKeyword',
				action: 'Search posts by keyword',
				description:
					'Search recent public posts matching a keyword. Currently supported on X/Twitter (requires X credentials).',
				routing: {
					request: {
						method: 'GET',
						url: '/listen/keyword',
					},
					send: {
						paginate: true,
					},
					operations: {
						pagination: paginateList(KEYWORD_SEARCH_LIST),
					},
				},
			},
			{
				name: 'Search Pages',
				value: 'searchPages',
				action: 'Search brand pages',
				description: 'Search Facebook Pages or LinkedIn companies by name',
				routing: {
					request: {
						method: 'GET',
						url: `=/brand/search/${pathParameter('platform')}`,
					},
					send: {
						paginate: true,
						preSend: [validateRequestPath],
					},
					operations: {
						pagination: paginateList(PAGE_SEARCH_LIST),
					},
				},
			},
		],
		default: 'getByUser',
	},
	{
		displayName: 'Platforms',
		name: 'platforms',
		type: 'multiOptions',
		required: true,
		default: [],
		description: 'The social networks to look the user up on',
		options: [
			{ name: 'Bluesky', value: 'bluesky' },
			{ name: 'Facebook', value: 'facebook' },
			{ name: 'Instagram', value: 'instagram' },
			{ name: 'LinkedIn', value: 'linkedin' },
			{ name: 'X (Twitter)', value: 'twitter' },
			{ name: 'YouTube', value: 'youtube' },
		],
		displayOptions: {
			show: {
				resource: ['brand'],
				operation: ['getByUser'],
			},
		},
		routing: {
			send: {
				type: 'query',
				// the API requires bracket syntax (platforms[]=x) for this query array
				property: 'platforms[]',
			},
		},
	},
	{
		displayName: 'Usernames',
		name: 'usernames',
		type: 'collection',
		placeholder: 'Add Username',
		default: {},
		description: 'The username to look up on each selected platform',
		displayOptions: {
			show: {
				resource: ['brand'],
				operation: ['getByUser'],
			},
		},
		options: [
			{
				displayName: 'Bluesky User',
				name: 'blueskyUser',
				type: 'string',
				default: '',
				routing: { send: { type: 'query', property: 'blueskyUser' } },
			},
			{
				displayName: 'Facebook User',
				name: 'facebookUser',
				type: 'string',
				default: '',
				routing: { send: { type: 'query', property: 'facebookUser' } },
			},
			{
				displayName: 'Instagram User',
				name: 'instagramUser',
				type: 'string',
				default: '',
				routing: { send: { type: 'query', property: 'instagramUser' } },
			},
			{
				displayName: 'LinkedIn User',
				name: 'linkedinUser',
				type: 'string',
				default: '',
				routing: { send: { type: 'query', property: 'linkedinUser' } },
			},
			{
				displayName: 'X/Twitter User',
				name: 'twitterUser',
				type: 'string',
				default: '',
				routing: { send: { type: 'query', property: 'twitterUser' } },
			},
			{
				displayName: 'YouTube User',
				name: 'youtubeUser',
				type: 'string',
				default: '',
				routing: { send: { type: 'query', property: 'youtubeUser' } },
			},
		],
	},
	{
		displayName: 'Query',
		name: 'query',
		type: 'string',
		required: true,
		default: '',
		description: 'The keyword to search for',
		displayOptions: {
			show: {
				resource: ['brand'],
				operation: ['searchKeyword'],
			},
		},
		routing: {
			send: {
				type: 'query',
				property: 'query',
			},
		},
	},
	{
		displayName: 'Platform',
		name: 'platform',
		type: 'options',
		required: true,
		default: 'twitter',
		options: [{ name: 'X (Twitter)', value: 'twitter' }],
		description: 'The social network to search posts on',
		displayOptions: {
			show: {
				resource: ['brand'],
				operation: ['searchKeyword'],
			},
		},
		routing: {
			send: {
				type: 'query',
				property: 'platform',
			},
		},
	},
	{
		displayName: 'Platform',
		name: 'platform',
		type: 'options',
		required: true,
		default: 'facebook',
		options: [
			{ name: 'Facebook', value: 'facebook' },
			{ name: 'LinkedIn', value: 'linkedin' },
		],
		description: 'The social network to search pages on',
		displayOptions: {
			show: {
				resource: ['brand'],
				operation: ['searchPages'],
			},
		},
	},
	{
		displayName: 'Search',
		name: 'search',
		type: 'string',
		required: true,
		default: '',
		description: 'The page or company name to search for',
		displayOptions: {
			show: {
				resource: ['brand'],
				operation: ['searchPages'],
			},
		},
		routing: {
			send: {
				type: 'query',
				property: 'search',
			},
		},
	},
	limitField('brand', ['searchKeyword'], 100),
	...returnAllFields('brand', ['searchPages']),
];
