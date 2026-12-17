import type { INodeProperties } from 'n8n-workflow';
import { metaPaginationNext, paginateList, returnAllFields } from '../listOutput';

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
					send: { paginate: true },
					operations: {
						pagination: paginateList({
							results: 'delegations',
							cursor: { param: 'next', next: metaPaginationNext },
							pageSize: { param: 'limit', max: 500 },
						}),
					},
				},
			},
		],
		default: 'getAll',
	},
	...returnAllFields(RESOURCE, ['getAll']),
];
