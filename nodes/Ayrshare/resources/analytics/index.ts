import type { INodeProperties } from 'n8n-workflow';
import { PLATFORM_OPTIONS } from '../shared';
import { paginateList, returnAllFields } from '../listOutput';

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
				name: 'Get Instagram Online Followers',
				value: 'getInstagramOnlineFollowers',
				action: 'Get instagram online followers',
				description: 'Get the hourly online-follower counts of the linked Instagram account for a given day',
				routing: {
					request: {
						method: 'GET',
						url: '/analytics/getInstagramOnlineFollowers',
					},
				},
			},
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
			{
				name: 'Get YouTube Playlists',
				value: 'getYouTubePlaylists',
				action: 'Get youtube playlists',
				description: 'Get the playlists of the linked YouTube channel',
				routing: {
					request: {
						method: 'GET',
						url: '/analytics/youTubePlaylists',
					},
					send: {
						paginate: true,
					},
					operations: {
						pagination: paginateList({ results: 'playLists' }),
					},
				},
			},
		],
		default: 'getPost',
	},
	{
		displayName: 'Date',
		name: 'date',
		type: 'string',
		required: true,
		default: '',
		description: 'The day to get online-follower counts for, formatted YYYY-MM-DD',
		displayOptions: {
			show: {
				resource: ['analytics'],
				operation: ['getInstagramOnlineFollowers'],
			},
		},
		routing: {
			send: {
				type: 'query',
				property: 'date',
			},
		},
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
			show: {
				resource: ['analytics'],
				operation: ['getPost', 'getSocial'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'platforms',
			},
		},
	},
	...returnAllFields('analytics', ['getYouTubePlaylists']),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['analytics'],
				operation: ['getPost'],
			},
		},
		options: [
			{
				displayName: 'Search by Platform ID',
				name: 'searchPlatformId',
				type: 'boolean',
				default: false,
				description:
					'Whether the Post ID is a native social network post ID instead of an Ayrshare post ID',
				routing: {
					send: {
						type: 'body',
						property: 'searchPlatformId',
					},
				},
			},
		],
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['analytics'],
				operation: ['getSocial'],
			},
		},
		options: [
			{
				displayName: 'Daily',
				name: 'daily',
				type: 'boolean',
				default: false,
				description: 'Whether to return daily analytics breakdowns where supported',
				routing: {
					send: {
						type: 'body',
						property: 'daily',
					},
				},
			},
			{
				displayName: 'Quarters',
				name: 'quarters',
				type: 'number',
				typeOptions: {
					minValue: 1,
				},
				default: 1,
				description: 'Number of quarters of historical analytics to return',
				routing: {
					send: {
						type: 'body',
						property: 'quarters',
					},
				},
			},
		],
	},
];
