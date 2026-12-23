import type { INodeProperties } from 'n8n-workflow';
import { PLATFORM_OPTIONS } from '../shared';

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
			// the API ignores the text then, so don't ask for it
			hide: {
				'/additionalFields.randomPost': [true],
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
		description: 'The social networks to publish to',
		options: PLATFORM_OPTIONS,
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
				displayName: 'Platform Options (JSON)',
				name: 'platformOptions',
				type: 'json',
				default: '{}',
				description:
					'Any other documented /post options as a JSON object, such as instagramOptions, faceBookOptions or firstComment. Fields set above win over the same keys here.',
			},
			{
				displayName: 'Random Media',
				name: 'randomMediaUrl',
				type: 'boolean',
				default: false,
				description:
					'Whether to attach a random image, for testing. Media URLs is ignored when this is on.',
				routing: {
					send: {
						type: 'body',
						property: 'randomMediaUrl',
					},
				},
			},
			{
				displayName: 'Random Post Text',
				name: 'randomPost',
				type: 'boolean',
				default: false,
				description:
					'Whether to post random text, for testing. Post Text is hidden when this is on.',
				routing: {
					send: {
						type: 'body',
						property: 'randomPost',
					},
				},
			},
			{
				displayName: 'Reddit Subreddit',
				name: 'redditSubreddit',
				type: 'string',
				default: '',
				description:
					'Subreddit to post to, without r/. Required when posting to Reddit.',
				routing: {
					send: {
						type: 'body',
						property: 'redditOptions.subreddit',
					},
				},
			},
			{
				displayName: 'Reddit Title',
				name: 'redditTitle',
				type: 'string',
				default: '',
				description:
					'Title of the Reddit post. Required when posting to Reddit.',
				routing: {
					send: {
						type: 'body',
						property: 'redditOptions.title',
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
			{
				displayName: 'YouTube Title',
				name: 'youTubeTitle',
				type: 'string',
				default: '',
				description:
					'Title of the YouTube video, up to 100 characters. Required when posting to YouTube.',
				routing: {
					send: {
						type: 'body',
						property: 'youTubeOptions.title',
					},
				},
			},
			{
				displayName: 'YouTube Visibility',
				name: 'youTubeVisibility',
				type: 'options',
				options: [
					{ name: 'Private', value: 'private' },
					{ name: 'Public', value: 'public' },
					{ name: 'Unlisted', value: 'unlisted' },
				],
				default: 'private',
				description: 'Who can see the YouTube video. YouTube videos are private unless this is set.',
				routing: {
					send: {
						type: 'body',
						property: 'youTubeOptions.visibility',
					},
				},
			},
		],
	},
];
