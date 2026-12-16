import type { INodeProperties } from 'n8n-workflow';
import { PLATFORM_OPTIONS } from '../shared';
import { pathParameter, validateRequestPath } from '../requestPath';

const showOnlyForValidate = {
	resource: ['validate'],
};

export const validateDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForValidate,
		},
		options: [
			{
				name: 'Check Post Length',
				value: 'checkLength',
				action: 'Check the length of a post',
				description: 'Get the platform-weighted character counts of a post text',
				routing: {
					request: {
						method: 'POST',
						url: '/validate/postLength',
					},
				},
			},
			{
				name: 'Check Subreddit',
				value: 'checkSubreddit',
				action: 'Check that a subreddit exists',
				description: 'Check whether a subreddit exists before posting to it',
				routing: {
					request: {
						method: 'GET',
						url: `=/validate/redditExists/${pathParameter('subreddit')}`,
					},
					send: {
						preSend: [validateRequestPath],
					},
				},
			},
			{
				name: 'Moderate Content',
				value: 'moderate',
				action: 'Moderate post content',
				description: 'Check text or an image for content that may be rejected by the social networks',
				routing: {
					request: {
						method: 'POST',
						url: '/validate/moderation',
					},
				},
			},
			{
				name: 'Validate Post',
				value: 'validatePost',
				action: 'Validate a post',
				description: 'Validate a post against platform requirements without publishing it',
				routing: {
					request: {
						method: 'POST',
						url: '/validate/post',
					},
				},
			},
		],
		default: 'validatePost',
	},
	{
		displayName: 'Subreddit',
		name: 'subreddit',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'n8n',
		description: 'Name of the subreddit, without r/',
		displayOptions: {
			show: { resource: ['validate'], operation: ['checkSubreddit'] },
		},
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
		description: 'The text of the post to check',
		displayOptions: {
			show: {
				resource: ['validate'],
				operation: ['checkLength', 'validatePost'],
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
		displayName: 'Platforms',
		name: 'platforms',
		type: 'multiOptions',
		required: true,
		default: [],
		options: PLATFORM_OPTIONS,
		description: 'The social networks to validate against',
		displayOptions: {
			show: {
				resource: ['validate'],
				operation: ['validatePost'],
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
		displayName: 'Text',
		name: 'text',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		required: true,
		default: '',
		description: 'The text to moderate',
		displayOptions: {
			show: {
				resource: ['validate'],
				operation: ['moderate'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'text',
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
				resource: ['validate'],
				operation: ['moderate'],
			},
		},
		options: [
			{
				displayName: 'Image URL',
				name: 'imageUrl',
				type: 'string',
				default: '',
				description: 'Publicly accessible URL of an image to moderate',
				routing: {
					send: {
						type: 'body',
						property: 'imageUrl',
					},
				},
			},
		],
	},
];
