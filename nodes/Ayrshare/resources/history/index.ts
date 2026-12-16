import type { IDataObject, INodeProperties } from 'n8n-workflow';
import { pathParameter, validateRequestPath } from '../requestPath';
import { PLATFORM_OPTIONS } from '../shared';
import { metaPaginationNext, paginateList, returnAllFields, type ListConfig } from '../listOutput';

const PLATFORM_HISTORY_LIST: ListConfig = {
	results: 'posts',
	// the docs advise at most 100: Facebook and Instagram can fail above that
	pageSize: { param: 'limit', max: 100 },
	cursor: { param: 'next', next: metaPaginationNext },
};

const HISTORY_LIST: ListConfig = {
	results: 'history',
	pageSize: { param: 'limit', max: 1000 },
	// with no posts in range the API answers HTTP 400, code 221, inside `history`
	noResults: (body) => (body.history as IDataObject | undefined)?.code === 221,
};

const showOnlyForHistory = {
	resource: ['history'],
};

// The platforms GET /history/:socialId can look a post up on.
export const SOCIAL_ID_PLATFORM_OPTIONS = PLATFORM_OPTIONS.filter((option) =>
	['facebook', 'instagram', 'linkedin', 'threads', 'tiktok', 'twitter', 'youtube'].includes(
		option.value as string,
	),
);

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
						url: `=/history/${pathParameter('postId')}`,
					},
					send: {
						preSend: [validateRequestPath],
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
						url: `=/history/${pathParameter('platform')}`,
					},
					send: {
						paginate: true,
						preSend: [validateRequestPath],
					},
					operations: {
						pagination: paginateList(PLATFORM_HISTORY_LIST),
					},
				},
			},
			{
				name: 'Get by Social ID',
				value: 'getBySocialId',
				action: 'Get history by social post ID',
				description:
					'Get a post by the ID the social network gave it, including posts sent outside of Ayrshare (Business plan)',
				routing: {
					request: {
						method: 'GET',
						url: `=/history/${pathParameter('socialId')}`,
						qs: {
							searchPlatformId: true,
						},
					},
					send: {
						preSend: [validateRequestPath],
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
					send: {
						paginate: true,
					},
					operations: {
						pagination: paginateList(HISTORY_LIST),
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
		displayName: 'Social Post ID',
		name: 'socialId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. 104923907983682_108329000309742',
		description:
			'The ID the social network gave the post, such as one from Post → Create (postIds), History → Get Many, or a post URL. The linked account must own the post.',
		displayOptions: {
			show: {
				resource: ['history'],
				operation: ['getBySocialId'],
			},
		},
	},
	{
		displayName: 'Platform',
		name: 'socialIdPlatform',
		type: 'options',
		required: true,
		default: 'facebook',
		options: SOCIAL_ID_PLATFORM_OPTIONS,
		description: 'The social network the post is on',
		displayOptions: {
			show: {
				resource: ['history'],
				operation: ['getBySocialId'],
			},
		},
		routing: {
			send: {
				type: 'query',
				property: 'platform',
			},
		},
	},
	...returnAllFields('history', ['getAll', 'getByPlatform']),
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
				displayName: 'End Date',
				name: 'endDate',
				type: 'dateTime',
				default: '',
				description: 'Only return posts created before this UTC datetime',
				routing: {
					send: {
						type: 'query',
						property: 'endDate',
					},
				},
			},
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
				displayName: 'Start Date',
				name: 'startDate',
				type: 'dateTime',
				default: '',
				description: 'Only return posts created after this UTC datetime',
				routing: {
					send: {
						type: 'query',
						property: 'startDate',
					},
				},
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				default: 'success',
				description: 'Only return posts with this status',
				options: [
					{ name: 'Awaiting Approval', value: 'awaiting approval' },
					{ name: 'Deleted', value: 'deleted' },
					{ name: 'Error', value: 'error' },
					{ name: 'Pending', value: 'pending' },
					{ name: 'Success', value: 'success' },
				],
				routing: {
					send: {
						type: 'query',
						property: 'status',
					},
				},
			},
		],
	},
];
