import type { INodeProperties } from 'n8n-workflow';
import { paginateList, returnAllFields } from '../listOutput';

const showOnlyForHashtag = {
	resource: ['hashtag'],
};

export const hashtagDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForHashtag,
		},
		options: [
			{
				name: 'Auto Add',
				value: 'autoAdd',
				action: 'Auto add hashtags to a post',
				description: 'Automatically add relevant hashtags to a post text (Max Pack)',
				routing: {
					request: {
						method: 'POST',
						url: '/hashtags/auto',
					},
				},
			},
			{
				name: 'Check Banned',
				value: 'checkBanned',
				action: 'Check if a hashtag is banned',
				description: 'Check whether a hashtag is banned or restricted on Instagram',
				routing: {
					request: {
						method: 'GET',
						url: '/hashtags/banned',
					},
				},
			},
			{
				name: 'Recommend',
				value: 'recommend',
				action: 'Recommend hashtags',
				description: 'Get recommended hashtags for a keyword with usage counts',
				routing: {
					request: {
						method: 'GET',
						url: '/hashtags/recommend',
					},
					send: {
						paginate: true,
					},
					operations: {
						pagination: paginateList({ results: 'recommendations' }),
					},
				},
			},
			{
				name: 'Search',
				value: 'search',
				action: 'Search hashtags',
				description: 'Search Instagram hashtags by keyword',
				routing: {
					request: {
						method: 'GET',
						url: '/hashtags/search',
					},
					send: {
						paginate: true,
					},
					operations: {
						pagination: paginateList({ results: 'searchResults' }),
					},
				},
			},
		],
		default: 'recommend',
	},
	{
		displayName: 'Post Text',
		name: 'post',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		required: true,
		default: '',
		description: 'The post text to add hashtags to',
		displayOptions: {
			show: {
				resource: ['hashtag'],
				operation: ['autoAdd'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'post',
			},
		},
	},
	{
		displayName: 'Hashtag',
		name: 'hashtag',
		type: 'string',
		required: true,
		default: '',
		description: 'The hashtag to check, without the # prefix',
		displayOptions: {
			show: {
				resource: ['hashtag'],
				operation: ['checkBanned'],
			},
		},
		routing: {
			send: {
				type: 'query',
				property: 'hashtag',
			},
		},
	},
	{
		displayName: 'Keyword',
		name: 'keyword',
		type: 'string',
		required: true,
		default: '',
		description: 'The keyword to get hashtags for',
		displayOptions: {
			show: {
				resource: ['hashtag'],
				operation: ['recommend', 'search'],
			},
		},
		routing: {
			send: {
				type: 'query',
				property: 'keyword',
			},
		},
	},
	...returnAllFields('hashtag', ['recommend', 'search']),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['hashtag'],
				operation: ['autoAdd'],
			},
		},
		options: [
			{
				displayName: 'Language',
				name: 'language',
				type: 'string',
				default: '',
				description: 'The language of the post text, e.g. en',
				routing: {
					send: {
						type: 'body',
						property: 'language',
					},
				},
			},
			{
				displayName: 'Max Hashtags',
				name: 'max',
				type: 'number',
				typeOptions: {
					minValue: 1,
				},
				default: 2,
				description: 'Maximum number of hashtags to add',
				routing: {
					send: {
						type: 'body',
						property: 'max',
					},
				},
			},
			{
				displayName: 'Position',
				name: 'position',
				type: 'options',
				default: 'auto',
				description: 'Where to place the hashtags in the post text',
				options: [
					{ name: 'Auto', value: 'auto' },
					{ name: 'End', value: 'end' },
				],
				routing: {
					send: {
						type: 'body',
						property: 'position',
					},
				},
			},
		],
	},
];
