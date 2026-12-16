import type { INodeProperties } from 'n8n-workflow';
import { limitOption, nextOption } from '../ad/shared';

const RESOURCE = 'adDelegation';

export const adDelegationDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: [RESOURCE] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many boost delegations',
				description:
					"Get the active and revoked delegations that let one profile's ad account boost another profile's posts. Use a credential without a Profile Key. Read only.",
				routing: {
					request: { method: 'GET', url: '/ads/delegations' },
				},
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: { resource: [RESOURCE], operation: ['getAll'] } },
		options: [limitOption(500), nextOption],
	},
];
