import type { IDataObject, INodeProperties } from 'n8n-workflow';
import { pathParameter, validateRequestPath } from '../requestPath';
import { PLATFORM_OPTIONS } from '../shared';
import { joinKeyedLists, paginateList, returnAllFields } from '../listOutput';

const showOnlyForComments = {
	resource: ['comments'],
};

export const commentsDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForComments,
		},
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Add a comment to a post',
				description: 'Add a comment to a published post',
				routing: {
					request: {
						method: 'POST',
						url: '/comments',
					},
				},
			},
			{
				name: 'Delete',
				value: 'delete',
				action: 'Delete comments',
				description:
					'Delete all comments sent via Ayrshare on a post (by post ID), or a single comment (by comment ID)',
				routing: {
					request: {
						method: 'DELETE',
						url: `=/comments/${pathParameter('postId')}`,
					},
					send: {
						preSend: [validateRequestPath],
					},
				},
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many comments on a post',
				description: 'Get the comments on a post by its Ayrshare post ID',
				routing: {
					request: {
						method: 'GET',
						url: `=/comments/${pathParameter('postId')}`,
					},
					send: {
						paginate: true,
						preSend: [validateRequestPath],
					},
					operations: {
						pagination: paginateList({
							results: joinKeyedLists('platform', ['errors']),
							// a network that failed, such as an expired Instagram story, is in `errors`
							errors: (body) =>
								Array.isArray(body.errors)
									? (body.errors as IDataObject[]).filter(
											(error) => typeof error === 'object' && error !== null,
										)
									: [],
						}),
					},
				},
			},
			{
				name: 'Reply',
				value: 'reply',
				action: 'Reply to a comment',
				description: 'Reply to an existing comment by its comment ID',
				routing: {
					request: {
						method: 'POST',
						url: `=/comments/reply/${pathParameter('commentId')}`,
					},
					send: {
						preSend: [validateRequestPath],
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
				resource: ['comments'],
				operation: ['getAll'],
			},
		},
	},
	{
		displayName: 'Post or Comment ID',
		name: 'postId',
		type: 'string',
		required: true,
		default: '',
		description:
			'An Ayrshare post ID to delete all comments sent via Ayrshare on that post, or an Ayrshare comment ID to delete a single comment',
		displayOptions: {
			show: {
				resource: ['comments'],
				operation: ['delete'],
			},
		},
	},
	{
		displayName: 'Post ID',
		name: 'postId',
		type: 'string',
		required: true,
		default: '',
		description: 'The Ayrshare post ID of the post to comment on',
		displayOptions: {
			show: {
				resource: ['comments'],
				operation: ['create'],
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
		displayName: 'Comment ID',
		name: 'commentId',
		type: 'string',
		required: true,
		default: '',
		description: 'The ID of the comment to reply to',
		displayOptions: {
			show: {
				resource: ['comments'],
				operation: ['reply'],
			},
		},
	},
	{
		displayName: 'Comment',
		name: 'comment',
		type: 'string',
		typeOptions: {
			rows: 2,
		},
		required: true,
		default: '',
		description: 'The text of the comment',
		displayOptions: {
			show: {
				resource: ['comments'],
				operation: ['create', 'reply'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'comment',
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
		description: 'The social networks to comment on',
		displayOptions: {
			show: {
				resource: ['comments'],
				operation: ['create', 'reply'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'platforms',
			},
		},
	},
	...returnAllFields('comments', ['getAll']),
];
