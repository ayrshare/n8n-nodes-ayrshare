import type { INodeProperties } from 'n8n-workflow';
import { PLATFORM_OPTIONS } from '../shared';

const showOnlyForHistory = {
	resource: ['history'],
};

export const historyDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForHistory,
		},
		options: [
			{
				name: 'Get',
				value: 'get',
				action: 'Get a history record',
				description: 'Get the history record of a single post by its Ayrshare post ID',
				routing: {
					request: {
						method: 'GET',
						url: '=/history/{{$parameter.postId}}',
					},
				},
			},
			{
				name: 'Get by Platform',
				value: 'getByPlatform',
				action: 'Get history for a platform',
				description: 'Get posts published on a specific platform, including posts sent outside of Ayrshare',
				routing: {
					request: {
						method: 'GET',
						url: '=/history/{{$parameter.platform}}',
					},
				},
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many history records',
				description: 'Get the posting history of the profile',
				routing: {
					request: {
						method: 'GET',
						url: '/history',
					},
				},
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Post ID',
		name: 'postId',
		type: 'string',
		required: true,
		default: '',
		description: 'The Ayrshare post ID',
		displayOptions: {
			show: {
				resource: ['history'],
				operation: ['get'],
			},
		},
	},
	{
		displayName: 'Platform',
		name: 'platform',
		type: 'options',
		required: true,
		default: 'instagram',
		options: PLATFORM_OPTIONS,
		description: 'The social network to fetch history for',
		displayOptions: {
			show: {
				resource: ['history'],
				operation: ['getByPlatform'],
			},
		},
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['history'],
				operation: ['getAll'],
			},
		},
		options: [
			{
				displayName: 'Last Days',
				name: 'lastDays',
				type: 'number',
				default: 30,
				description: 'Only return posts from the last n days',
				routing: {
					send: {
						type: 'query',
						property: 'lastDays',
					},
				},
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: {
					minValue: 1,
				},
				default: 50,
				description: 'Max number of results to return',
				routing: {
					send: {
						type: 'query',
						property: 'limit',
					},
				},
			},
		],
	},
];
