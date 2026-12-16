import type { INodeProperties } from 'n8n-workflow';
import { pathParameter, validateRequestPath } from '../requestPath';

const RESOURCE = 'googleAdsCampaign';

export const googleAdsCampaignDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: [RESOURCE] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				action: 'Get a campaign',
				description:
					"Get a Google Ads campaign created through Ayrshare: its status, daily budget and Google's review of each ad. Read only.",
				routing: {
					request: {
						method: 'GET',
						url: `=/ads/google/campaigns/${pathParameter('campaignId')}`,
					},
					send: { preSend: [validateRequestPath] },
				},
			},
		],
		default: 'get',
	},
	{
		displayName: 'Campaign ID',
		name: 'campaignId',
		type: 'string',
		required: true,
		default: '',
		description: 'The campaignId returned when the campaign was created',
		displayOptions: { show: { resource: [RESOURCE], operation: ['get'] } },
	},
];
