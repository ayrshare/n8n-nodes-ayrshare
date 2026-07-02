import type { INodeProperties } from 'n8n-workflow';

const showOnlyForGenerate = {
	resource: ['generate'],
};

export const generateDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForGenerate,
		},
		options: [
			{
				name: 'Alt Text',
				value: 'altText',
				action: 'Generate image alt text',
				description: 'Generate accessibility alt text for an image (Max Pack)',
				routing: {
					request: {
						method: 'POST',
						url: '/generate/altText',
					},
				},
			},
			{
				name: 'Post Text',
				value: 'postText',
				action: 'Generate a post text',
				description: 'Generate a social media post from a description (Max Pack)',
				routing: {
					request: {
						method: 'POST',
						url: '/generate/post',
					},
				},
			},
			{
				name: 'Rewrite',
				value: 'rewrite',
				action: 'Rewrite a post',
				description: 'Generate alternative versions of a post text (Max Pack)',
				routing: {
					request: {
						method: 'POST',
						url: '/generate/rewrite',
					},
				},
			},
			{
				name: 'Sentiment',
				value: 'sentiment',
				action: 'Analyze sentiment',
				description: 'Analyze the sentiment of a text (Max Pack)',
				routing: {
					request: {
						method: 'POST',
						url: '/generate/sentiment',
					},
				},
			},
			{
				name: 'Transcribe Video',
				value: 'transcribeVideo',
				action: 'Transcribe a video',
				description: 'Generate a transcription of a video by URL (Max Pack)',
				routing: {
					request: {
						method: 'POST',
						url: '/generate/transcription',
					},
				},
			},
			{
				name: 'Translate',
				value: 'translate',
				action: 'Translate a text',
				description: 'Translate a post text into another language (Max Pack)',
				routing: {
					request: {
						method: 'POST',
						url: '/generate/translate',
					},
				},
			},
		],
		default: 'postText',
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
		description: 'The description of the post to generate',
		displayOptions: {
			show: {
				resource: ['generate'],
				operation: ['postText'],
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
		displayName: 'Text',
		name: 'text',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		required: true,
		default: '',
		description: 'The text to analyze',
		displayOptions: {
			show: {
				resource: ['generate'],
				operation: ['sentiment'],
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
		displayName: 'Text',
		name: 'text',
		type: 'string',
		typeOptions: {
			rows: 3,
		},
		required: true,
		default: '',
		description: 'The text to translate',
		displayOptions: {
			show: {
				resource: ['generate'],
				operation: ['translate'],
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
		displayName: 'Language',
		name: 'lang',
		type: 'string',
		required: true,
		default: '',
		description: 'The target language code, e.g. es or fr',
		displayOptions: {
			show: {
				resource: ['generate'],
				operation: ['translate'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'lang',
			},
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
		description: 'The post text to rewrite',
		displayOptions: {
			show: {
				resource: ['generate'],
				operation: ['rewrite'],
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
		displayName: 'Image URL',
		name: 'url',
		type: 'string',
		required: true,
		default: '',
		description: 'The publicly accessible URL of the image',
		displayOptions: {
			show: {
				resource: ['generate'],
				operation: ['altText'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'url',
			},
		},
	},
	{
		displayName: 'Video URL',
		name: 'videoUrl',
		type: 'string',
		required: true,
		default: '',
		description: 'The publicly accessible URL of the video to transcribe',
		displayOptions: {
			show: {
				resource: ['generate'],
				operation: ['transcribeVideo'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'videoUrl',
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
				resource: ['generate'],
				operation: ['postText'],
			},
		},
		options: [
			{
				displayName: 'Emojis',
				name: 'emojis',
				type: 'boolean',
				default: false,
				description: 'Whether to include emojis in the generated post',
				routing: {
					send: {
						type: 'body',
						property: 'emojis',
					},
				},
			},
			{
				displayName: 'Hashtags',
				name: 'hashtags',
				type: 'boolean',
				default: true,
				description: 'Whether to include hashtags in the generated post',
				routing: {
					send: {
						type: 'body',
						property: 'hashtags',
					},
				},
			},
			{
				displayName: 'Twitter Length',
				name: 'twitter',
				type: 'boolean',
				default: false,
				description: 'Whether to limit the generated post to the X/Twitter character limit',
				routing: {
					send: {
						type: 'body',
						property: 'twitter',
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
				resource: ['generate'],
				operation: ['rewrite'],
			},
		},
		options: [
			{
				displayName: 'Rewrites',
				name: 'rewrites',
				type: 'number',
				typeOptions: {
					minValue: 1,
				},
				default: 5,
				description: 'Number of alternative versions to generate',
				routing: {
					send: {
						type: 'body',
						property: 'rewrites',
					},
				},
			},
		],
	},
];
