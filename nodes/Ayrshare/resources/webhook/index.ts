import type { IDataObject, INodeProperties } from 'n8n-workflow';
import { joinKeyedLists, paginateList, returnAllFields, type ListConfig } from '../listOutput';

// GET /hook/webhook lists every webhook under `webhooks` with All Webhooks on.
// Otherwise it returns one object of the profile's webhook URLs, kept as one item.
function webhookList(body: IDataObject): unknown[] {
	return Array.isArray(body.webhooks) ? body.webhooks : [body];
}

const WEBHOOK_LIST: ListConfig = {
	results: webhookList,
	// a profile with no webhooks gets HTTP 400, code 214
	noResults: (body) => body.code === 214,
};

const showOnlyForWebhook = {
	resource: ['webhook'],
};

export const WEBHOOK_ACTION_OPTIONS = [
	{ name: 'Ads', value: 'ads' },
	{ name: 'Automations', value: 'automations' },
	{ name: 'Batch', value: 'batch' },
	{ name: 'Comments', value: 'comments' },
	{ name: 'Demo', value: 'demo' },
	{ name: 'Feed', value: 'feed' },
	{ name: 'Mentions', value: 'mentions' },
	{ name: 'Messages', value: 'messages' },
	{ name: 'Scheduled', value: 'scheduled' },
	{ name: 'Social', value: 'social' },
	{ name: 'Suspended', value: 'suspended' },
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
					send: {
						paginate: true,
					},
					operations: {
						pagination: paginateList({ results: joinKeyedLists('action') }),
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
					send: {
						paginate: true,
					},
					operations: {
						pagination: paginateList(WEBHOOK_LIST),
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
				name: 'Rotate Signing Secret',
				value: 'rotateSecret',
				action: 'Rotate the webhook signing secret',
				description: 'Replace the signing secret, with a 24-hour grace window',
				routing: {
					request: {
						method: 'POST',
						url: '/hook/webhook/secret',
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
		displayName: 'New Secret',
		name: 'secret',
		type: 'string',
		typeOptions: { password: true },
		required: true,
		default: '',
		description:
			'The new signing secret. Use a long random value. It is never returned. For 24 hours, deliveries carry signatures from both secrets in the X-Authorization-Content-SHA256-V2 header, so verify that header before you rotate. The value is saved in the workflow, so set it with an expression that reads an n8n variable or external secret.',
		displayOptions: {
			show: {
				resource: ['webhook'],
				operation: ['rotateSecret'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'secret',
			},
		},
	},
	...returnAllFields('webhook', ['getHistory', 'list']),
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
				description:
					'Secret used to sign webhook deliveries (HMAC). Replaces the signing secret of every webhook on the profile at once. To change it without rejected deliveries, use Rotate Signing Secret instead. The value is saved in the workflow, so set it with an expression that reads an n8n variable or external secret.',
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
