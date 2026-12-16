import type { INodeProperties } from 'n8n-workflow';
import { pathParameter, validateRequestPath } from '../requestPath';
import { omitBlankNextCursor } from './nextCursor';

const showOnlyForMessage = {
	resource: ['message'],
};

export const MESSAGE_PLATFORM_OPTIONS = [
	{ name: 'Facebook', value: 'facebook' },
	{ name: 'Instagram', value: 'instagram' },
	{ name: 'WhatsApp', value: 'whatsapp' },
	{ name: 'X (Twitter)', value: 'twitter' },
];

export const messageDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForMessage,
		},
		options: [
			{
				name: 'Get Auto Response',
				value: 'getAutoResponse',
				action: 'Get the auto response settings',
				description: 'Get the direct-message auto-responder settings',
				routing: {
					request: {
						method: 'GET',
						url: '/messages/autoresponse',
					},
				},
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many direct messages',
				description: 'Get the direct-message conversations and messages of a platform',
				routing: {
					request: {
						method: 'GET',
						url: `=/messages/${pathParameter('platform')}`,
					},
					send: {
						preSend: [validateRequestPath],
					},
				},
			},
			{
				name: 'Send',
				value: 'send',
				action: 'Send a direct message',
				description: 'Send a direct message to a recipient on a platform',
				routing: {
					request: {
						method: 'POST',
						url: `=/messages/${pathParameter('platform')}`,
					},
					send: {
						preSend: [validateRequestPath],
					},
				},
			},
			{
				name: 'Set Auto Response',
				value: 'setAutoResponse',
				action: 'Set the auto response settings',
				description: 'Configure the direct-message auto-responder',
				routing: {
					request: {
						method: 'POST',
						url: '/messages/autoresponse',
					},
				},
			},
			{
				name: 'Update Status',
				value: 'updateStatus',
				action: 'Update a conversation status',
				description: 'Mark a direct-message conversation as active or archived',
				routing: {
					request: {
						method: 'PUT',
						url: `=/messages/${pathParameter('platform')}/${pathParameter('conversationId')}`,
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
		displayName: 'Platform',
		name: 'platform',
		type: 'options',
		required: true,
		default: 'facebook',
		options: MESSAGE_PLATFORM_OPTIONS,
		description:
			'The social network to use. Direct messages are supported on Facebook, Instagram, WhatsApp, and X/Twitter. WhatsApp needs the Messaging add-on.',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['getAll', 'send', 'updateStatus'],
			},
		},
	},
	{
		displayName: 'Recipient ID',
		name: 'recipientId',
		type: 'string',
		required: true,
		default: '',
		description:
			"The platform ID of the message recipient. For WhatsApp, the recipient's phone number in international format, digits only, without the leading +.",
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['send'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'recipientId',
			},
		},
	},
	{
		displayName: 'Message',
		name: 'message',
		type: 'string',
		typeOptions: {
			rows: 2,
		},
		required: true,
		default: '',
		description: 'The text of the direct message',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['send'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'message',
			},
		},
	},
	{
		displayName: 'Conversation ID',
		name: 'conversationId',
		type: 'string',
		required: true,
		default: '',
		description:
			"The ID of the conversation to update. For WhatsApp, the correspondent's phone number, digits only.",
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['updateStatus'],
			},
		},
	},
	{
		displayName: 'Status',
		name: 'status',
		type: 'options',
		required: true,
		default: 'archived',
		options: [
			{ name: 'Active', value: 'active' },
			{ name: 'Archived', value: 'archived' },
		],
		description: 'The new status of the conversation',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['updateStatus'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'status',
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
				resource: ['message'],
				operation: ['getAll'],
			},
		},
		options: [
			{
				displayName: 'Conversation ID',
				name: 'conversationId',
				type: 'string',
				default: '',
				description: 'Only return messages of this conversation',
				routing: {
					send: {
						type: 'query',
						property: 'conversationId',
					},
				},
			},
			{
				displayName: 'Conversations Only',
				name: 'conversationsOnly',
				type: 'boolean',
				default: false,
				description: 'Whether to return only the conversation list without messages',
				routing: {
					send: {
						type: 'query',
						property: 'conversationsOnly',
					},
				},
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: {
					minValue: 1,
					maxValue: 100,
				},
				default: 50,
				description: 'Max number of results to return',
				routing: {
					send: {
						type: 'query',
						property: 'limit',
					},
				},
			},
			{
				displayName: 'Next Page Cursor',
				name: 'next',
				type: 'string',
				default: '',
				description:
					"Get the next page. Use meta.pagination.next from the previous response, and keep the same platform and filters. More pages exist while meta.pagination.hasMore is true. Each page holds up to 100 results. On X/Twitter, setting Limit reads X's live timeline instead of stored messages.",
				routing: {
					send: {
						type: 'query',
						property: 'next',
						preSend: [omitBlankNextCursor],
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
				resource: ['message'],
				operation: ['send'],
			},
		},
		options: [
			{
				displayName: 'Media URLs',
				name: 'mediaUrls',
				type: 'string',
				typeOptions: {
					multipleValues: true,
				},
				default: [],
				description: 'Publicly accessible URLs of images or videos to attach',
				routing: {
					send: {
						type: 'body',
						property: 'mediaUrls',
					},
				},
			},
		],
	},
	{
		displayName: 'Auto Response Fields',
		name: 'autoResponseFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['setAutoResponse'],
			},
		},
		options: [
			{
				displayName: 'Active',
				name: 'autoResponseActive',
				type: 'boolean',
				default: false,
				description: 'Whether the auto-responder is active',
				routing: {
					send: {
						type: 'body',
						property: 'autoResponseActive',
					},
				},
			},
			{
				displayName: 'Message',
				name: 'autoResponseMessage',
				type: 'string',
				default: '',
				description: 'The message the auto-responder sends',
				routing: {
					send: {
						type: 'body',
						property: 'autoResponseMessage',
					},
				},
			},
			{
				displayName: 'Wait Seconds',
				name: 'autoResponseWaitSeconds',
				type: 'number',
				default: 0,
				description: 'Seconds to wait before the auto response is sent',
				routing: {
					send: {
						type: 'body',
						property: 'autoResponseWaitSeconds',
					},
				},
			},
		],
	},
];
