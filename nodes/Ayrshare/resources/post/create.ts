import type { INodeProperties } from 'n8n-workflow';

const showOnlyForPostCreate = {
	resource: ['post'],
	operation: ['create'],
};

export const postCreateDescription: INodeProperties[] = [
	{
		displayName: 'Post Text',
		name: 'post',
		type: 'string',
		typeOptions: {
			rows: 4,
		},
		required: true,
		default: '',
		description: 'The text of the post to publish',
		displayOptions: {
			show: showOnlyForPostCreate,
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
		description: 'The social networks to publish to',
		options: [
			{ name: 'Bluesky', value: 'bluesky' },
			{ name: 'Facebook', value: 'facebook' },
			{ name: 'Google Business Profile', value: 'gmb' },
			{ name: 'Instagram', value: 'instagram' },
			{ name: 'LinkedIn', value: 'linkedin' },
			{ name: 'Pinterest', value: 'pinterest' },
			{ name: 'Reddit', value: 'reddit' },
			{ name: 'Snapchat', value: 'snapchat' },
			{ name: 'Telegram', value: 'telegram' },
			{ name: 'Threads', value: 'threads' },
			{ name: 'TikTok', value: 'tiktok' },
			{ name: 'X (Twitter)', value: 'twitter' },
			{ name: 'YouTube', value: 'youtube' },
		],
		displayOptions: {
			show: showOnlyForPostCreate,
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
			show: showOnlyForPostCreate,
		},
		options: [
			{
				displayName: 'Is Video',
				name: 'isVideo',
				type: 'boolean',
				default: false,
				description: 'Whether the attached media should be treated as a video',
				routing: {
					send: {
						type: 'body',
						property: 'isVideo',
					},
				},
			},
			{
				displayName: 'Media URLs',
				name: 'mediaUrls',
				type: 'string',
				typeOptions: {
					multipleValues: true,
				},
				default: [],
				description: 'Publicly accessible URLs of images or videos to attach to the post',
				routing: {
					send: {
						type: 'body',
						property: 'mediaUrls',
					},
				},
			},
			{
				displayName: 'Schedule Date',
				name: 'scheduleDate',
				type: 'dateTime',
				default: '',
				description:
					'UTC datetime to schedule the post for, e.g. 2026-07-08T12:30:00Z. Leave empty to publish immediately.',
				routing: {
					send: {
						type: 'body',
						property: 'scheduleDate',
					},
				},
			},
			{
				displayName: 'Shorten Links',
				name: 'shortenLinks',
				type: 'boolean',
				default: false,
				description: 'Whether to automatically shorten links in the post text',
				routing: {
					send: {
						type: 'body',
						property: 'shortenLinks',
					},
				},
			},
		],
	},
];
