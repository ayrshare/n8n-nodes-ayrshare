import type { INodeProperties } from 'n8n-workflow';
import { pathParameter, validateRequestPath } from '../requestPath';
import { metaPaginationNext, paginateList, returnAllFields, type ListConfig } from '../listOutput';

const ACTIVITY_LIST: ListConfig = {
	results: 'activity',
	pageSize: { param: 'limit', max: 100 },
	cursor: { param: 'next', next: metaPaginationNext },
};

const showOnlyForAutomation = {
	resource: ['automation'],
};

export const automationDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForAutomation,
		},
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Create an automation',
				description: 'Create a direct-message automation (Instagram or Facebook Page, Business plan)',
				routing: {
					request: {
						method: 'POST',
						url: '/automations',
					},
				},
			},
			{
				name: 'Delete',
				value: 'deleteAutomation',
				action: 'Delete an automation',
				description: 'Delete an automation by its ID',
				routing: {
					request: {
						method: 'DELETE',
						url: `=/automations/${pathParameter('automationId')}`,
					},
					send: {
						preSend: [validateRequestPath],
					},
				},
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get an automation',
				description: 'Get an automation by its ID',
				routing: {
					request: {
						method: 'GET',
						url: `=/automations/${pathParameter('automationId')}`,
					},
					send: {
						preSend: [validateRequestPath],
					},
				},
			},
			{
				name: 'Get Activity',
				value: 'getActivity',
				action: 'Get automation activity',
				description: 'Get the recent activity of an automation',
				routing: {
					request: {
						method: 'GET',
						url: `=/automations/${pathParameter('automationId')}/activity`,
					},
					send: {
						paginate: true,
						preSend: [validateRequestPath],
					},
					operations: {
						pagination: paginateList(ACTIVITY_LIST),
					},
				},
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many automations',
				description: 'List the automations of the profile',
				routing: {
					request: {
						method: 'GET',
						url: '/automations',
					},
					send: {
						paginate: true,
					},
					operations: {
						pagination: paginateList({ results: 'automations' }),
					},
				},
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update an automation',
				description: 'Update an automation by its ID',
				routing: {
					request: {
						method: 'PUT',
						url: `=/automations/${pathParameter('automationId')}`,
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
		displayName: 'Automation ID',
		name: 'automationId',
		type: 'string',
		required: true,
		default: '',
		description: 'The ID of the automation, e.g. auto_9xKp2Lm4nQ',
		displayOptions: {
			show: {
				resource: ['automation'],
				operation: ['deleteAutomation', 'get', 'getActivity', 'update'],
			},
		},
	},
	{
		displayName: 'Platform',
		name: 'platform',
		type: 'options',
		required: true,
		default: 'instagram',
		options: [
			{ name: 'Facebook', value: 'facebook' },
			{ name: 'Instagram', value: 'instagram' },
		],
		description:
			'The social network the automation runs on. Facebook means the linked Facebook Page, and supports the comment_keyword, dm_keyword and dm_reaction triggers.',
		displayOptions: {
			show: {
				resource: ['automation'],
				operation: ['create'],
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
		displayName: 'Name',
		name: 'name',
		type: 'string',
		required: true,
		default: '',
		description: 'The name of the automation',
		displayOptions: {
			show: {
				resource: ['automation'],
				operation: ['create'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'name',
			},
		},
	},
	{
		displayName: 'Triggers (JSON)',
		name: 'triggers',
		type: 'json',
		required: true,
		default: '[]',
		description:
			'Array of trigger objects, e.g. [{"type":"comment_keyword","postId":"all","keywords":["LINK"]}]. A comment_keyword trigger needs a postId: the Instagram media ID or Facebook post ID (the social ID in a post\'s postIds entry, not the Ayrshare post ID), or "all" for every post. See the Ayrshare automations documentation.',
		displayOptions: {
			show: {
				resource: ['automation'],
				operation: ['create', 'update'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'triggers',
				value: '={{ typeof $value === "string" ? JSON.parse($value) : $value }}',
			},
		},
	},
	{
		displayName: 'Actions (JSON)',
		name: 'actions',
		type: 'json',
		required: true,
		default: '[]',
		description: 'Array of action objects, e.g. [{"type":"send_dm","message":"Here is the link!"}]. See the Ayrshare automations documentation.',
		displayOptions: {
			show: {
				resource: ['automation'],
				operation: ['create', 'update'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'actions',
				value: '={{ typeof $value === "string" ? JSON.parse($value) : $value }}',
			},
		},
	},
	...returnAllFields('automation', ['getActivity', 'getAll']),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['automation'],
				operation: ['create', 'update'],
			},
		},
		options: [
			{
				displayName: 'Description',
				name: 'description',
				type: 'string',
				default: '',
				description: 'A description of the automation',
				routing: {
					send: {
						type: 'body',
						property: 'description',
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
				resource: ['automation'],
				operation: ['getAll'],
			},
		},
		options: [
			{
				displayName: 'Platform',
				name: 'platform',
				type: 'options',
				default: 'instagram',
				options: [
					{ name: 'Facebook', value: 'facebook' },
					{ name: 'Instagram', value: 'instagram' },
				],
				description: 'Only return automations for this platform',
				routing: {
					send: {
						type: 'query',
						property: 'platform',
					},
				},
			},
		],
	},
];
