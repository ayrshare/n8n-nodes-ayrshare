import type { INodeProperties } from 'n8n-workflow';
import { pathParameter, validateRequestPath } from '../requestPath';
import { postCreateDescription } from './create';
import { preparePostBody } from './preparePost';
import { PLATFORM_OPTIONS } from '../shared';
import { paginateList, returnAllFields } from '../listOutput';

const showOnlyForPosts = {
	resource: ['post'],
};

export const postDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForPosts,
		},
		options: [
			{
				name: 'Copy',
				value: 'copy',
				action: 'Copy a post',
				description: 'Copy an existing post to one or more social networks, immediately or scheduled',
				routing: {
					request: {
						method: 'POST',
						url: '/post/copy',
					},
				},
			},
			{
				name: 'Create',
				value: 'create',
				action: 'Create a post',
				description: 'Publish or schedule a post to one or more social networks',
				routing: {
					request: {
						method: 'POST',
						url: '/post',
					},
					send: {
						preSend: [preparePostBody],
					},
				},
			},
			{
				name: 'Delete',
				value: 'delete',
				action: 'Delete a post',
				description: 'Delete a post by its Ayrshare post ID',
				routing: {
					request: {
						method: 'DELETE',
						url: '/post',
					},
				},
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a post',
				description: 'Get the details and status of a post by its Ayrshare post ID',
				routing: {
					request: {
						method: 'GET',
						url: `=/post/${pathParameter('postId')}`,
					},
					send: {
						preSend: [validateRequestPath],
					},
				},
			},
			{
				name: 'Get Instagram Collaborators',
				value: 'getInstagramCollaborators',
				action: 'Get instagram collaborators',
				description: 'Get the status of collaborator requests on an Instagram post',
				routing: {
					request: {
						method: 'GET',
						url: `=/post/collaborators/${pathParameter('postId')}`,
					},
					send: {
						paginate: true,
						preSend: [validateRequestPath],
					},
					operations: {
						pagination: paginateList({ results: 'collaborators' }),
					},
				},
			},
			{
				name: 'Get Reddit Flair',
				value: 'getRedditFlair',
				action: 'Get reddit flair',
				description: 'Get the available flair of a subreddit for use in Reddit posts',
				routing: {
					request: {
						method: 'GET',
						url: `=/post/redditFlair/${pathParameter('subreddit')}`,
					},
					send: {
						paginate: true,
						preSend: [validateRequestPath],
					},
					operations: {
						pagination: paginateList({ results: 'flairs' }),
					},
				},
			},
			{
				name: 'Get YouTube Categories',
				value: 'getYouTubeCategories',
				action: 'Get youtube categories',
				description: 'Get the YouTube category IDs of a region, for use in YouTube post options',
				routing: {
					request: {
						method: 'GET',
						url: `=/post/youtubeCategories/${pathParameter('region')}`,
					},
					send: {
						paginate: true,
						preSend: [validateRequestPath],
					},
					operations: {
						pagination: paginateList({ results: 'categories' }),
					},
				},
			},
			{
				name: 'Remove YouTube Watermark',
				value: 'removeYouTubeWatermark',
				action: 'Remove the youtube watermark',
				description: 'Remove the channel watermark from all existing and future YouTube videos',
				routing: {
					request: {
						method: 'DELETE',
						url: '/post/youTubeWatermark',
					},
				},
			},
			{
				name: 'Retry',
				value: 'retry',
				action: 'Retry a failed post',
				description: 'Retry publishing a post whose status is "error"',
				routing: {
					request: {
						method: 'PUT',
						url: '/post/retry',
					},
				},
			},
			{
				name: 'Set YouTube Watermark',
				value: 'setYouTubeWatermark',
				action: 'Set the youtube watermark',
				description: 'Set a watermark image shown on all videos of the linked YouTube channel',
				routing: {
					request: {
						method: 'POST',
						url: '/post/youTubeWatermark',
					},
				},
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update a scheduled post',
				description: 'Update the schedule date, approval status, notes, or other metadata of a pending scheduled post',
				routing: {
					request: {
						method: 'PATCH',
						url: '/post',
					},
				},
			},
		],
		default: 'create',
	},
	{
		displayName: 'Post ID',
		name: 'postId',
		type: 'string',
		required: true,
		default: '',
		description: 'The Ayrshare post ID returned when the post was created',
		displayOptions: {
			show: {
				resource: ['post'],
				operation: ['get'],
			},
		},
	},
	{
		displayName: 'Post ID',
		name: 'postId',
		type: 'string',
		required: true,
		default: '',
		description: 'The Ayrshare post ID returned when the post was created',
		displayOptions: {
			show: {
				resource: ['post'],
				operation: ['delete', 'retry', 'update'],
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
		displayName: 'Region',
		name: 'region',
		type: 'string',
		required: true,
		default: 'US',
		description: 'The two-letter region code, e.g. US or GB',
		displayOptions: {
			show: {
				resource: ['post'],
				operation: ['getYouTubeCategories'],
			},
		},
	},
	{
		displayName: 'Subreddit',
		name: 'subreddit',
		type: 'string',
		required: true,
		default: '',
		description: 'The name of the subreddit, without the r/ prefix',
		displayOptions: {
			show: {
				resource: ['post'],
				operation: ['getRedditFlair'],
			},
		},
	},
	{
		displayName: 'Post ID',
		name: 'postId',
		type: 'string',
		required: true,
		default: '',
		description: 'The Ayrshare post ID, or a native Instagram post ID when "Search by Platform ID" is enabled',
		displayOptions: {
			show: {
				resource: ['post'],
				operation: ['getInstagramCollaborators'],
			},
		},
	},
	...returnAllFields('post', ['getInstagramCollaborators', 'getRedditFlair', 'getYouTubeCategories']),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['post'],
				operation: ['getInstagramCollaborators'],
			},
		},
		options: [
			{
				displayName: 'Search by Platform ID',
				name: 'searchPlatformId',
				type: 'boolean',
				default: false,
				description: 'Whether the Post ID is a native Instagram post ID instead of an Ayrshare post ID',
				routing: {
					send: {
						type: 'query',
						property: 'searchPlatformId',
					},
				},
			},
		],
	},
	{
		displayName: 'Post ID',
		name: 'postId',
		type: 'string',
		required: true,
		default: '',
		description: 'The Ayrshare post ID of the post to copy',
		displayOptions: {
			show: {
				resource: ['post'],
				operation: ['copy'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'postId',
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
		description: 'The social networks to copy the post to',
		displayOptions: {
			show: {
				resource: ['post'],
				operation: ['copy'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'platforms',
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
				resource: ['post'],
				operation: ['copy'],
			},
		},
		options: [
			{
				displayName: 'Schedule Date',
				name: 'scheduleDate',
				type: 'dateTime',
				default: '',
				description:
					'UTC datetime to schedule the copied post for, e.g. 2026-07-08T12:30:00Z. Leave empty to publish immediately.',
				routing: {
					send: {
						type: 'body',
						property: 'scheduleDate',
					},
				},
			},
		],
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['post'],
				operation: ['update'],
			},
		},
		options: [
			{
				displayName: 'Approved',
				name: 'approved',
				type: 'boolean',
				default: false,
				description: 'Whether the scheduled post is approved for publishing (approval workflow)',
				routing: {
					send: {
						type: 'body',
						property: 'approved',
					},
				},
			},
			{
				displayName: 'Disable Comments',
				name: 'disableComments',
				type: 'boolean',
				default: false,
				description: 'Whether to disable comments on the post (supported platforms only)',
				routing: {
					send: {
						type: 'body',
						property: 'disableComments',
					},
				},
			},
			{
				displayName: 'Notes',
				name: 'notes',
				type: 'string',
				default: '',
				description: 'Internal notes to store with the post',
				routing: {
					send: {
						type: 'body',
						property: 'notes',
					},
				},
			},
			{
				displayName: 'Schedule Date',
				name: 'scheduleDate',
				type: 'dateTime',
				default: '',
				description: 'New UTC datetime to schedule the post for, e.g. 2026-07-08T12:30:00Z',
				routing: {
					send: {
						type: 'body',
						property: 'scheduleDate',
					},
				},
			},
			{
				displayName: 'Scheduled Pause',
				name: 'scheduledPause',
				type: 'boolean',
				default: false,
				description: 'Whether to pause the scheduled post (prevents publishing until unpaused)',
				routing: {
					send: {
						type: 'body',
						property: 'scheduledPause',
					},
				},
			},
		],
	},
	{
		displayName: 'Watermark Image URL',
		name: 'watermarkImageUrl',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'https://example.com/watermark.png',
		description: 'Public URL of a PNG or JPEG image. The URL must contain .png, .jpg or .jpeg.',
		displayOptions: {
			show: { resource: ['post'], operation: ['setYouTubeWatermark'] },
		},
		routing: {
			send: {
				type: 'body',
				property: 'mediaUrls',
				value: '={{ [String($value).trim()] }}',
			},
		},
	},
	{
		displayName: 'Timing',
		name: 'timingType',
		type: 'options',
		required: true,
		options: [
			{
				name: 'From End of Video',
				value: 'offsetFromEnd',
				description: 'Start showing the watermark this long before the video ends',
			},
			{
				name: 'From Start of Video',
				value: 'offsetFromStart',
				description: 'Start showing the watermark this long after the video starts',
			},
		],
		default: 'offsetFromStart',
		displayOptions: {
			show: { resource: ['post'], operation: ['setYouTubeWatermark'] },
		},
		routing: {
			send: {
				type: 'body',
				property: 'timingType',
			},
		},
	},
	{
		displayName: 'Offset (Ms)',
		name: 'offsetMs',
		type: 'number',
		required: true,
		typeOptions: { minValue: 1 },
		default: 1000,
		description: 'Milliseconds from the start or end of the video, as set in Timing, before the watermark shows',
		displayOptions: {
			show: { resource: ['post'], operation: ['setYouTubeWatermark'] },
		},
		routing: {
			send: {
				type: 'body',
				property: 'offsetMs',
			},
		},
	},
	{
		displayName: 'Duration (Ms)',
		name: 'durationMs',
		type: 'number',
		required: true,
		typeOptions: { minValue: 1 },
		default: 15000,
		description: 'How long the watermark shows, in milliseconds',
		displayOptions: {
			show: { resource: ['post'], operation: ['setYouTubeWatermark'] },
		},
		routing: {
			send: {
				type: 'body',
				property: 'durationMs',
			},
		},
	},
	...postCreateDescription,
];
