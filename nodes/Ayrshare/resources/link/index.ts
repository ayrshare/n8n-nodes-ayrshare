import type { INodeProperties } from 'n8n-workflow';
import { pathParameter, validateRequestPath } from '../requestPath';

const showOnlyForLink = {
	resource: ['link'],
};

export const linkDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForLink,
		},
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Create a short link',
				description: 'Create a shortened link with click analytics',
				routing: {
					request: {
						method: 'POST',
						url: '/links',
					},
				},
			},
			{
				name: 'Get Analytics',
				value: 'getAnalytics',
				action: 'Get short link analytics',
				description: 'Get the click analytics of a short link by its ID',
				routing: {
					request: {
						method: 'GET',
						url: `=/links/${pathParameter('linkId')}`,
					},
					send: {
						preSend: [validateRequestPath],
					},
				},
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update a short link',
				description: 'Change the destination URL of an existing short link',
				routing: {
					request: {
						method: 'PUT',
						url: `=/links/${pathParameter('linkId')}`,
					},
					send: {
						preSend: [validateRequestPath],
					},
				},
			},
		],
		default: 'create',
	},
	{
		displayName: 'URL',
		name: 'url',
		type: 'string',
		required: true,
		default: '',
		description: 'The destination URL',
		displayOptions: {
			show: {
				resource: ['link'],
				operation: ['create', 'update'],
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
		displayName: 'Link ID',
		name: 'linkId',
		type: 'string',
		required: true,
		default: '',
		description: 'The ID of the short link, e.g. the trailing part of ayrs.io/&lt;ID&gt;',
		displayOptions: {
			show: {
				resource: ['link'],
				operation: ['getAnalytics', 'update'],
			},
		},
	},
	{
		displayName: 'UTM Parameters',
		name: 'utmParameters',
		type: 'collection',
		placeholder: 'Add UTM Parameter',
		default: {},
		displayOptions: {
			show: {
				resource: ['link'],
				operation: ['create'],
			},
		},
		options: [
			{
				displayName: 'UTM Campaign',
				name: 'utmCampaign',
				type: 'string',
				default: '',
				routing: { send: { type: 'body', property: 'utmCampaign' } },
			},
			{
				displayName: 'UTM Content',
				name: 'utmContent',
				type: 'string',
				default: '',
				routing: { send: { type: 'body', property: 'utmContent' } },
			},
			{
				displayName: 'UTM ID',
				name: 'utmId',
				type: 'string',
				default: '',
				routing: { send: { type: 'body', property: 'utmId' } },
			},
			{
				displayName: 'UTM Medium',
				name: 'utmMedium',
				type: 'string',
				default: '',
				routing: { send: { type: 'body', property: 'utmMedium' } },
			},
			{
				displayName: 'UTM Source',
				name: 'utmSource',
				type: 'string',
				default: '',
				routing: { send: { type: 'body', property: 'utmSource' } },
			},
			{
				displayName: 'UTM Term',
				name: 'utmTerm',
				type: 'string',
				default: '',
				routing: { send: { type: 'body', property: 'utmTerm' } },
			},
		],
	},
];
