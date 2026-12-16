import type { INodeProperties } from 'n8n-workflow';
import {
	adNetworkField,
	adsReadOperation,
	adsShow,
	limitOption,
	nextOption,
	onlyFor,
	query,
	type AdNetwork,
} from '../ad/shared';

const RESOURCE = 'adAudience';

// The networks GET /ads/{network}/audiences supports.
export const AD_AUDIENCE_NETWORKS: Record<string, AdNetwork[]> = {
	getAll: ['facebook', 'instagram', 'reddit', 'snapchat', 'youtube'],
};

const show = adsShow(RESOURCE);

export const adAudienceDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: [RESOURCE] } },
		options: [
			adsReadOperation(
				'Get Many',
				'getAll',
				'audiences',
				'Get many ad audiences',
				'Get the custom audiences in an ad account. Read only.',
			),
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
				...limitOption(),
				displayOptions: onlyFor(['facebook', 'instagram', 'reddit', 'youtube']),
			},
			nextOption,
		],
	},
];
