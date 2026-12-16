import type { INodeProperties } from 'n8n-workflow';
import { validateRequestPath } from '../requestPath';
import {
	adNetworkField,
	adsUrl,
	NEXT_PAGE_DESCRIPTION,
	onlyFor,
	query,
	type AdNetwork,
} from '../ad/shared';

const RESOURCE = 'adAudience';

// The networks GET /ads/{network}/audiences supports.
export const AD_AUDIENCE_NETWORKS: Record<string, AdNetwork[]> = {
	getAll: ['facebook', 'instagram', 'reddit', 'snapchat', 'youtube'],
};

const show = (operation: string) => ({
	show: { resource: [RESOURCE], operation: [operation] },
});

export const adAudienceDescription: INodeProperties[] = [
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
				action: 'Get many ad audiences',
				description: 'Get the custom audiences in an ad account. Read only.',
				routing: {
					request: { method: 'GET', url: adsUrl('audiences') },
					send: { preSend: [validateRequestPath] },
				},
			},
		],
		default: 'getAll',
	},
	...Object.entries(AD_AUDIENCE_NETWORKS).map(([operation, networks]) =>
		adNetworkField(RESOURCE, operation, networks),
	),
	{
		displayName: 'Account ID',
		name: 'accountId',
		type: 'string',
		required: true,
		default: '',
		description: 'The ad account ID, from Ad → Get Ad Accounts',
		displayOptions: show('getAll'),
		routing: query('accountId'),
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('getAll'),
		options: [
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 50,
				description: 'Max number of results to return',
				displayOptions: onlyFor(['facebook', 'instagram', 'reddit', 'youtube']),
				routing: query('limit'),
			},
			{
				displayName: 'Next Page',
				name: 'next',
				type: 'string',
				default: '',
				description: NEXT_PAGE_DESCRIPTION,
				routing: query('next'),
			},
		],
	},
];
