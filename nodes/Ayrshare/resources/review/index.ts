import type { INodeProperties } from 'n8n-workflow';
import { pathParameter, validateRequestPath } from '../requestPath';
import { firstList, paginateList, returnAllFields } from '../listOutput';

const showOnlyForReview = {
	resource: ['review'],
};

const REVIEW_PLATFORM_OPTIONS = [
	{ name: 'Facebook', value: 'facebook' },
	{ name: 'Google Business Profile', value: 'gmb' },
];

export const reviewDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForReview,
		},
		options: [
			{
				name: 'Delete Reply',
				value: 'deleteReply',
				action: 'Delete a review reply',
				description: 'Delete the reply previously sent to a review',
				routing: {
					request: {
						method: 'DELETE',
						url: '/reviews',
					},
				},
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a review',
				description: 'Get a single review by its ID',
				routing: {
					request: {
						method: 'GET',
						url: `=/reviews/${pathParameter('reviewId')}`,
					},
					send: {
						preSend: [validateRequestPath],
					},
				},
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many reviews',
				description: 'Get the reviews of a linked Facebook Page or Google Business Profile',
				routing: {
					request: {
						method: 'GET',
						url: '/reviews',
					},
					send: {
						paginate: true,
					},
					operations: {
						pagination: paginateList({ results: firstList(['gmb', 'facebook']) }),
					},
				},
			},
			{
				name: 'Reply',
				value: 'reply',
				action: 'Reply to a review',
				description: 'Send a public reply to a review',
				routing: {
					request: {
						method: 'POST',
						url: '/reviews',
					},
				},
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Platform',
		name: 'platform',
		type: 'options',
		required: true,
		default: 'gmb',
		options: REVIEW_PLATFORM_OPTIONS,
		description: 'The platform the review is on',
		displayOptions: {
			show: {
				resource: ['review'],
				operation: ['get', 'getAll'],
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
		default: 'gmb',
		options: REVIEW_PLATFORM_OPTIONS,
		description: 'The platform the review is on',
		displayOptions: {
			show: {
				resource: ['review'],
				operation: ['deleteReply', 'reply'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'platform',
			},
		},
	},
	{
		displayName: 'Review ID',
		name: 'reviewId',
		type: 'string',
		required: true,
		default: '',
		description: 'The ID of the review',
		displayOptions: {
			show: {
				resource: ['review'],
				operation: ['get'],
			},
		},
	},
	{
		displayName: 'Review ID',
		name: 'reviewId',
		type: 'string',
		required: true,
		default: '',
		description: 'The ID of the review',
		displayOptions: {
			show: {
				resource: ['review'],
				operation: ['deleteReply', 'reply'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'reviewId',
			},
		},
	},
	{
		displayName: 'Reply',
		name: 'reply',
		type: 'string',
		typeOptions: {
			rows: 2,
		},
		required: true,
		default: '',
		description: 'The text of the reply',
		displayOptions: {
			show: {
				resource: ['review'],
				operation: ['reply'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'reply',
			},
		},
	},
	...returnAllFields('review', ['getAll']),
];
