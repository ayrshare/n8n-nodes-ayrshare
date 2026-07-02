import type { INodeProperties } from 'n8n-workflow';
import { PLATFORM_OPTIONS } from '../shared';

const showOnlyForAnalytics = {
	resource: ['analytics'],
};

export const analyticsDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForAnalytics,
		},
		options: [
			{
				name: 'Get Post Analytics',
				value: 'getPost',
				action: 'Get analytics for a post',
				description: 'Get likes, comments, impressions, and other metrics for a post by its Ayrshare post ID',
				routing: {
					request: {
						method: 'POST',
						url: '/analytics/post',
					},
				},
			},
			{
				name: 'Get Social Analytics',
				value: 'getSocial',
				action: 'Get analytics for social accounts',
				description: 'Get account-level analytics such as followers, impressions, and reach for the linked social networks',
				routing: {
					request: {
						method: 'POST',
						url: '/analytics/social',
					},
				},
			},
		],
		default: 'getPost',
	},
	{
		displayName: 'Post ID',
		name: 'postId',
		type: 'string',
		required: true,
		default: '',
		description: 'The Ayrshare post ID to get analytics for',
		displayOptions: {
			show: {
				resource: ['analytics'],
				operation: ['getPost'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'id',
			},
		},
	},
	{
		displayName: 'Platforms',
		name: 'platforms',
		type: 'multiOptions',
		required: true,
		default: [],
		options: PLATFORM_OPTIONS,
		description: 'The social networks to get analytics for',
		displayOptions: {
			show: showOnlyForAnalytics,
		},
		routing: {
			send: {
				type: 'body',
				property: 'platforms',
			},
		},
	},
];
