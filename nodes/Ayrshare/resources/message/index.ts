import {
	NodeOperationError,
	type IDataObject,
	type IExecuteSingleFunctions,
	type IHttpRequestOptions,
	type INodeProperties,
} from 'n8n-workflow';
import { pathParameter, validateRequestPath } from '../requestPath';
import { prepareMediaUrls } from '../mediaUrls';
import { metaPaginationNext, paginateList, returnAllFields, type ListConfig } from '../listOutput';

// Messages are under `messages`. With Conversations Only they are conversation
// details (the API spells the key `converstationsDetails`), or bare IDs.
function messageResults(body: IDataObject): unknown[] {
	for (const key of [
		'messages',
		'converstationsDetails',
		'conversationsDetails',
		'conversationIds',
	]) {
		if (Array.isArray(body[key])) return body[key] as unknown[];
	}
	return [];
}

const MESSAGES_LIST: ListConfig = {
	results: messageResults,
	cursor: { param: 'next', next: metaPaginationNext },
};

// The API needs text, media or both. Text left empty is not sent, so a photo or
// file can go out on its own.
async function prepareMessageText(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const body = requestOptions.body as IDataObject;
	if (String(body.message ?? '').trim() === '') delete body.message;
	if (body.message === undefined && body.mediaUrls === undefined) {
		throw new NodeOperationError(this.getNode(), 'Add a message or a media URL', {
			description: 'Fill in Message, or add Media URLs under Additional Fields. Nothing was sent.',
		});
	}
	return requestOptions;
}

const linkedAccountId = (type: 'body' | 'query'): INodeProperties => ({
	displayName: 'Linked Account ID',
	name: 'linkedAccountId',
	type: 'string',
	default: '',
	description:
		'Which linked account to use, when the profile has more than one on this network. Get the ID from User → Get, under accounts.',
	routing: {
		send: {
			type,
			property: 'linkedAccountId',
			value: '={{ String($value).trim() || undefined }}',
		},
	},
});

const WHATSAPP_ID =
	"For WhatsApp, the person's phone number in international format, digits only, without the leading +. If they hide their number, use their WhatsApp user ID, such as CO.2352409372186792";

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
						paginate: true,
						preSend: [validateRequestPath],
					},
					operations: {
						pagination: paginateList(MESSAGES_LIST),
					},
				},
			},
			{
				name: 'React',
				value: 'react',
				action: 'React to a whatsapp message',
				description: 'Add an emoji reaction to a WhatsApp message, or remove it',
				routing: {
					request: {
						method: 'POST',
						url: '/messages/whatsapp',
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
						preSend: [validateRequestPath, prepareMediaUrls, prepareMessageText],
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
		description: `The ID of the person to message on the network. ${WHATSAPP_ID}.`,
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['send'],
				platform: ['facebook', 'instagram', 'whatsapp'],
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
		displayName: 'Send To',
		name: 'sendTo',
		type: 'options',
		noDataExpression: true,
		default: 'recipient',
		options: [
			{
				name: 'Conversation',
				value: 'conversation',
				description: 'Reply in a conversation that already exists',
			},
			{
				name: 'Recipient',
				value: 'recipient',
				description: 'Message a person',
			},
		],
		description: 'Whether to message a person or reply in an existing X conversation',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['send'],
				platform: ['twitter'],
			},
		},
	},
	{
		displayName: 'Recipient ID',
		name: 'recipientId',
		type: 'string',
		required: true,
		default: '',
		description: 'The X user ID of the person to message',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['send'],
				// before platform: n8n shows a field as soon as it meets an
				// expression, and Platform can be one
				sendTo: ['recipient'],
				platform: ['twitter'],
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
		displayName: 'Conversation ID',
		name: 'conversationId',
		type: 'string',
		required: true,
		default: '',
		description: 'The ID of the X conversation to reply in. Get it from Message → Get Many.',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['send'],
				// before platform: n8n shows a field as soon as it meets an
				// expression, and Platform can be one
				sendTo: ['conversation'],
				platform: ['twitter'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'conversationId',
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
		default: '',
		description:
			'The text of the direct message. You can leave it empty if you add Media URLs, except on X/Twitter.',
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
		displayName: 'Recipient ID',
		name: 'recipientId',
		type: 'string',
		required: true,
		default: '',
		description: `The person whose conversation has the message. ${WHATSAPP_ID}.`,
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['react'],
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
		displayName: 'Message ID',
		name: 'messageId',
		type: 'string',
		required: true,
		default: '',
		description:
			'The ID of the WhatsApp message to react to. Get it from Message → Get Many or the messages webhook.',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['react'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'reaction.messageId',
			},
		},
	},
	{
		displayName: 'Emoji',
		name: 'emoji',
		type: 'string',
		default: '👍',
		description: 'A single emoji. Leave it empty to remove your reaction.',
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['react'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'reaction.emoji',
			},
		},
	},
	{
		displayName: 'Conversation ID',
		name: 'conversationId',
		type: 'string',
		required: true,
		default: '',
		description: `The ID of the conversation to update. ${WHATSAPP_ID}.`,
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
	...returnAllFields('message', ['getAll']),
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
				displayName: 'Direction',
				name: 'direction',
				type: 'options',
				default: 'received',
				options: [
					{ name: 'Received', value: 'received' },
					{ name: 'Sent', value: 'sent' },
				],
				description: 'Only return messages in one direction',
				routing: {
					send: {
						type: 'query',
						property: 'action',
					},
				},
			},
			linkedAccountId('query'),
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				default: 'archived',
				options: [
					{ name: 'Active', value: 'active' },
					{ name: 'Archived', value: 'archived' },
				],
				description: 'Which conversations to read. Without this field, only active ones.',
				routing: {
					send: {
						type: 'query',
						property: 'status',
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
			linkedAccountId('body'),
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
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['message'],
				operation: ['react', 'updateStatus'],
			},
		},
		options: [linkedAccountId('body')],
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
