import type { INodeProperties } from 'n8n-workflow';
import { postCreateDescription } from './create';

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
				name: 'Create',
				value: 'create',
				action: 'Create a post',
				description: 'Publish or schedule a post to one or more social networks',
				routing: {
					request: {
						method: 'POST',
						url: '/post',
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
						url: '=/post/{{$parameter.postId}}',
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
				operation: ['delete', 'retry'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'id',
			},
		},
	},
	...postCreateDescription,
];
