import type { INodeProperties } from 'n8n-workflow';
import { PLATFORM_OPTIONS } from '../shared';
import { pathParameter, validateRequestPath } from '../requestPath';
import { limitField, paginateList, returnAllFields, type ListConfig } from '../listOutput';

const AUDIO_SEARCH_LIST: ListConfig = {
	results: 'audio',
	pageSize: { param: 'limit', max: 100 },
};

const showOnlyForMedia = {
	resource: ['media'],
};

export const mediaDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForMedia,
		},
		options: [
			{
				name: 'Get Instagram Audio',
				value: 'getInstagramAudio',
				action: 'Get an instagram audio track',
				description: 'Get the title, artist, duration and artwork of an Instagram audio track for Reels',
				routing: {
					request: {
						method: 'GET',
						url: `=/media/instagram/audio/${pathParameter('audioId')}`,
					},
					send: {
						preSend: [validateRequestPath],
					},
				},
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many media files',
				description: 'Get the media files in the profile\'s media gallery',
				routing: {
					request: {
						method: 'GET',
						url: '/media',
					},
					send: {
						paginate: true,
					},
					operations: {
						pagination: paginateList({}),
					},
				},
			},
			{
				name: 'Get Metadata',
				value: 'getMetadata',
				action: 'Get media metadata',
				description: 'Get the type, dimensions, and size of a media file by URL',
				routing: {
					request: {
						method: 'GET',
						url: '/media/meta',
					},
				},
			},
			{
				name: 'Get Upload URL',
				value: 'getUploadUrl',
				action: 'Get a media upload URL',
				description: 'Get a presigned URL to upload a large media file via HTTP PUT',
				routing: {
					request: {
						method: 'GET',
						url: '/media/uploadUrl',
					},
				},
			},
			{
				name: 'Resize',
				value: 'resize',
				action: 'Resize an image',
				description: 'Resize an image to the recommended dimensions of a social network (Max Pack)',
				routing: {
					request: {
						method: 'POST',
						url: '/media/resize',
					},
				},
			},
			{
				name: 'Search Instagram Audio',
				value: 'searchInstagramAudio',
				action: 'Search instagram audio',
				description: 'Search Instagram audio to use in a Reel through instagramOptions.audioId',
				routing: {
					request: {
						method: 'GET',
						url: '/media/instagram/audio/search',
					},
					send: {
						paginate: true,
					},
					operations: {
						pagination: paginateList(AUDIO_SEARCH_LIST),
					},
				},
			},
			{
				name: 'Upload',
				value: 'upload',
				action: 'Upload media',
				description: 'Upload a Base64-encoded media file to the media gallery',
				routing: {
					request: {
						method: 'POST',
						url: '/media/upload',
					},
				},
			},
			{
				name: 'Verify URL',
				value: 'verifyUrl',
				action: 'Verify a media URL',
				description: 'Check that a media URL exists and is publicly accessible before using it in a post',
				routing: {
					request: {
						method: 'POST',
						url: '/media/urlExists',
					},
				},
			},
		],
		default: 'verifyUrl',
	},
	{
		displayName: 'Media URL',
		name: 'url',
		type: 'string',
		required: true,
		default: '',
		description: 'The publicly accessible URL of the image or video to verify',
		displayOptions: {
			show: {
				resource: ['media'],
				operation: ['verifyUrl'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'mediaUrl',
			},
		},
	},
	{
		displayName: 'Media URL',
		name: 'metaUrl',
		type: 'string',
		required: true,
		default: '',
		description: 'The publicly accessible URL of the media file to inspect',
		displayOptions: {
			show: {
				resource: ['media'],
				operation: ['getMetadata'],
			},
		},
		routing: {
			send: {
				type: 'query',
				property: 'url',
			},
		},
	},
	{
		displayName: 'File Name',
		name: 'fileName',
		type: 'string',
		required: true,
		default: '',
		description: 'The file name including extension, e.g. video.mp4',
		displayOptions: {
			show: {
				resource: ['media'],
				operation: ['getUploadUrl'],
			},
		},
		routing: {
			send: {
				type: 'query',
				property: 'fileName',
			},
		},
	},
	{
		displayName: 'Content Type',
		name: 'contentType',
		type: 'string',
		required: true,
		default: '',
		description: 'The MIME type of the file, e.g. image/jpeg or video/mp4',
		displayOptions: {
			show: {
				resource: ['media'],
				operation: ['getUploadUrl'],
			},
		},
		routing: {
			send: {
				type: 'query',
				property: 'contentType',
			},
		},
	},
	{
		displayName: 'File (Base64)',
		name: 'file',
		type: 'string',
		required: true,
		default: '',
		description: 'The media file contents encoded as Base64, e.g. data:image/png;base64,iVBOR…',
		displayOptions: {
			show: {
				resource: ['media'],
				operation: ['upload'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'file',
			},
		},
	},
	...returnAllFields('media', ['getAll']),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['media'],
				operation: ['upload'],
			},
		},
		options: [
			{
				displayName: 'Description',
				name: 'description',
				type: 'string',
				default: '',
				description: 'A description to store with the media file',
				routing: {
					send: {
						type: 'body',
						property: 'description',
					},
				},
			},
			{
				displayName: 'File Name',
				name: 'fileName',
				type: 'string',
				default: '',
				description: 'The file name including extension, e.g. logo.png',
				routing: {
					send: {
						type: 'body',
						property: 'fileName',
					},
				},
			},
		],
	},
	{
		displayName: 'Image URL',
		name: 'imageUrl',
		type: 'string',
		required: true,
		default: '',
		description: 'The publicly accessible URL of the image to resize',
		displayOptions: {
			show: {
				resource: ['media'],
				operation: ['resize'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'imageUrl',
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
		description: 'The social networks whose recommended dimensions to resize for',
		displayOptions: {
			show: {
				resource: ['media'],
				operation: ['resize'],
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
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['media'],
				operation: ['resize'],
			},
		},
		options: [
			{
				displayName: 'Convert to JPG',
				name: 'convertToJpg',
				type: 'boolean',
				default: false,
				description: 'Whether to convert the resized image to JPG',
				routing: {
					send: {
						type: 'body',
						property: 'convertToJpg',
					},
				},
			},
			{
				displayName: 'Mode',
				name: 'mode',
				type: 'options',
				default: 'resize',
				description: 'How the image is fitted to the target dimensions',
				options: [
					{ name: 'Blur', value: 'blur' },
					{ name: 'Crop', value: 'crop' },
					{ name: 'Resize', value: 'resize' },
				],
				routing: {
					send: {
						type: 'body',
						property: 'mode',
					},
				},
			},
		],
	},
	{
		displayName: 'Audio ID',
		name: 'audioId',
		type: 'string',
		required: true,
		default: '',
		description: 'ID of the Instagram audio track, as returned by Search Instagram Audio',
		displayOptions: {
			show: { resource: ['media'], operation: ['getInstagramAudio'] },
		},
	},
	{
		displayName: 'Search Query',
		name: 'query',
		type: 'string',
		required: true,
		default: '',
		description: 'Song title, artist or keywords to search for',
		displayOptions: {
			show: { resource: ['media'], operation: ['searchInstagramAudio'] },
		},
		routing: {
			send: {
				type: 'query',
				property: 'query',
			},
		},
	},
	limitField('media', ['searchInstagramAudio'], 100),
	{
		displayName: 'Additional Fields',
		name: 'audioSearchOptions',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: { resource: ['media'], operation: ['searchInstagramAudio'] },
		},
		options: [
			{
				displayName: 'Audio Type',
				name: 'audioType',
				type: 'options',
				options: [
					{
						name: 'Music',
						value: 'music',
						description: 'Licensed commercial tracks',
					},
					{
						name: 'Original Sound',
						value: 'original_sound',
						description: "Audio from other creators' Reels",
					},
				],
				default: 'music',
				description: 'Which catalog to search',
				routing: {
					send: {
						type: 'query',
						property: 'audioType',
					},
				},
			},
		],
	},
];
