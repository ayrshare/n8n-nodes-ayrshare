import type { INodeProperties } from 'n8n-workflow';

const showOnlyForUser = {
	resource: ['user'],
};

export const userDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForUser,
		},
		options: [
			{
				name: 'Get',
				value: 'get',
				action: 'Get the user profile',
				description: 'Get details of the profile such as linked social accounts and quotas',
				routing: {
					request: {
						method: 'GET',
						url: '/user',
					},
				},
			},
			{
				name: 'Get Lookups',
				value: 'getLookups',
				action: 'Get user lookups',
				description: 'Get the social network users looked up via analytics or history this month (Business plan)',
				routing: {
					request: {
						method: 'GET',
						url: '/user/lookups',
					},
				},
			},
			{
				name: 'Get Pinterest Boards',
				value: 'getPinterestBoards',
				action: 'Get pinterest boards',
				description: 'Get the Pinterest boards of the linked Pinterest account',
				routing: {
					request: {
						method: 'GET',
						url: '/user/details/pinterest',
					},
				},
			},
		],
		default: 'get',
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['user'],
				operation: ['get'],
			},
		},
		options: [
			{
				displayName: 'Instagram Details',
				name: 'instagramDetails',
				type: 'boolean',
				default: false,
				description: 'Whether to include extended details of the linked Instagram account',
				routing: {
					send: {
						type: 'query',
						property: 'instagramDetails',
					},
				},
			},
		],
	},
];
