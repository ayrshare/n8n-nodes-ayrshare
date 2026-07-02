import type { INodeProperties } from 'n8n-workflow';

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
				name: 'Get Many',
				value: 'getAll',
				action: 'Get media in gallery',
				description: 'Get the media files in the profile\'s media gallery',
				routing: {
					request: {
						method: 'GET',
						url: '/media',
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
];
