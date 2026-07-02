import type { INodeProperties } from 'n8n-workflow';

const showOnlyForWebhook = {
	resource: ['webhook'],
};

const WEBHOOK_ACTION_OPTIONS = [
	{ name: 'Automations', value: 'automations' },
	{ name: 'Batch', value: 'batch' },
	{ name: 'Comments', value: 'comments' },
	{ name: 'Feed', value: 'feed' },
	{ name: 'Mentions', value: 'mentions' },
	{ name: 'Messages', value: 'messages' },
	{ name: 'Scheduled', value: 'scheduled' },
	{ name: 'Social', value: 'social' },
];

export const webhookDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForWebhook,
		},
		options: [
			{
				name: 'Get History',
				value: 'getHistory',
				action: 'Get webhook history',
				description: 'Get the webhook deliveries of the last 6 months',
				routing: {
					request: {
						method: 'GET',
						url: '/hook/history',
					},
				},
			},
			{
				name: 'List',
				value: 'list',
				action: 'List registered webhooks',
				description: 'List the webhooks registered on the profile',
				routing: {
					request: {
						method: 'GET',
						url: '/hook/webhook',
					},
				},
			},
			{
				name: 'Register',
				value: 'register',
				action: 'Register a webhook',
				description: 'Register a URL to be called when an action occurs',
				routing: {
					request: {
						method: 'POST',
						url: '/hook/webhook',
					},
				},
			},
			{
				name: 'Unregister',
				value: 'unregister',
				action: 'Unregister a webhook',
				description: 'Remove the webhook registered for an action',
				routing: {
					request: {
						method: 'DELETE',
						url: '/hook/webhook',
					},
				},
			},
		],
		default: 'list',
	},
	{
		displayName: 'Action',
		name: 'action',
		type: 'options',
		required: true,
		default: 'scheduled',
		options: WEBHOOK_ACTION_OPTIONS,
		description: 'The event type the webhook is for',
		displayOptions: {
			show: {
				resource: ['webhook'],
				operation: ['register', 'unregister'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'action',
			},
		},
	},
	{
		displayName: 'URL',
		name: 'url',
		type: 'string',
		required: true,
		default: '',
		description: 'The HTTPS URL to call when the action occurs',
		displayOptions: {
			show: {
				resource: ['webhook'],
				operation: ['register'],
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
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['webhook'],
				operation: ['register'],
			},
		},
		options: [
			{
				displayName: 'Secret',
				name: 'secret',
				type: 'string',
				typeOptions: { password: true },
				default: '',
				description: 'Secret used to sign webhook deliveries (HMAC)',
				routing: {
					send: {
						type: 'body',
						property: 'secret',
					},
				},
			},
		],
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: {
			show: {
				resource: ['webhook'],
				operation: ['getHistory'],
			},
		},
		options: [
			{
				displayName: 'Action',
				name: 'action',
				type: 'options',
				default: 'scheduled',
				options: WEBHOOK_ACTION_OPTIONS,
				description: 'Only return history for this action',
				routing: {
					send: {
						type: 'query',
						property: 'action',
					},
				},
			},
		],
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: {
			show: {
				resource: ['webhook'],
				operation: ['list'],
			},
		},
		options: [
			{
				displayName: 'All Webhooks',
				name: 'allWebhooks',
				type: 'boolean',
				default: false,
				description: 'Whether to return the webhooks of every User Profile under the account',
				routing: {
					send: {
						type: 'query',
						property: 'allWebhooks',
					},
				},
			},
		],
	},
];
