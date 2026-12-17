import {
	NodeOperationError,
	type IExecuteSingleFunctions,
	type IHttpRequestOptions,
	type INodeProperties,
} from 'n8n-workflow';
import { isPlainObject } from '../jsonOption';
import { joinKeyedLists, paginateList, returnAllFields } from '../listOutput';
import { prepareTextLists } from '../textList';

// Sent with nothing to update, /user/gbp asks Google for an empty change, and
// Google's error reaches the user as a message about update limits.
async function requireUpdateField(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const body = requestOptions.body;
	if (!isPlainObject(body) || Object.keys(body).length === 0) {
		throw new NodeOperationError(this.getNode(), 'Add at least one field to update', {
			description:
				'Update Fields has nothing to send. Add a field, or fill in the ones you added. Nothing was sent.',
		});
	}
	return requestOptions;
}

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
				name: 'Get Details for All Profiles',
				value: 'getBatch',
				action: 'Get details for all profiles',
				description: 'Get a download link to one file with the details of every User Profile, instead of one request per profile (Business plan)',
				routing: {
					request: {
						method: 'GET',
						url: '/user/batch',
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
					send: {
						paginate: true,
					},
					operations: {
						pagination: paginateList({ results: joinKeyedLists('platform') }),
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
					send: {
						paginate: true,
					},
					operations: {
						pagination: paginateList({ results: 'pinterest' }),
					},
				},
			},
			{
				name: 'Get WhatsApp Profile',
				value: 'getWhatsAppProfile',
				action: 'Get the whatsapp business profile',
				description: 'Get the business profile of the linked WhatsApp account',
				routing: {
					request: {
						method: 'GET',
						url: '/user/details/whatsapp',
					},
				},
			},
			{
				name: 'Update Google Business Profile',
				value: 'updateGoogleBusinessProfile',
				action: 'Update the google business profile',
				description: 'Update the linked Google Business Profile location, such as its phone numbers, website and description. Google limits how often a location can change.',
				routing: {
					request: {
						method: 'PATCH',
						url: '/user/gbp',
					},
					send: {
						preSend: [
							prepareTextLists({
								'phoneNumbers.additionalPhones': 'Additional Phones',
								labels: 'Labels',
							}),
							requireUpdateField,
						],
					},
				},
			},
			{
				name: 'Update WhatsApp Profile',
				value: 'updateWhatsAppProfile',
				action: 'Update the whatsapp business profile',
				description: 'Update the linked WhatsApp account\'s business profile, such as its about text, address and websites',
				routing: {
					request: {
						method: 'PATCH',
						url: '/user/whatsapp',
					},
					send: {
						preSend: [
							prepareTextLists({ websites: 'Websites' }),
						],
					},
				},
			},
		],
		default: 'get',
	},
	...returnAllFields('user', ['getLookups', 'getPinterestBoards']),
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
	{
		displayName: 'Update Fields',
		name: 'gbpFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: { resource: ['user'], operation: ['updateGoogleBusinessProfile'] },
		},
		options: [
			{
				displayName: 'Ad Phone',
				name: 'adPhone',
				type: 'string',
				default: '',
				description: 'Phone number shown on Google Ads location extensions instead of the primary phone',
				routing: {
					send: {
						type: 'body',
						property: 'adPhone',
					},
				},
			},
			{
				displayName: 'Additional Phones',
				name: 'additionalPhones',
				type: 'string',
				typeOptions: {
					multipleValues: true,
				},
				default: [],
				description: 'Other phone numbers customers can call',
				routing: {
					send: {
						type: 'body',
						property: 'phoneNumbers.additionalPhones',
					},
				},
			},
			{
				displayName: 'Business Name',
				name: 'title',
				type: 'string',
				default: '',
				description: 'The business\'s real-world name, as customers know it',
				routing: {
					send: {
						type: 'body',
						property: 'title',
					},
				},
			},
			{
				displayName: 'Description',
				name: 'description',
				type: 'string',
				typeOptions: {
					rows: 4,
				},
				default: '',
				description: 'Description of the business in your own words',
				routing: {
					send: {
						type: 'body',
						property: 'profile.description',
					},
				},
			},
			{
				displayName: 'Labels',
				name: 'labels',
				type: 'string',
				typeOptions: {
					multipleValues: true,
				},
				default: [],
				description: 'Private tags for the location, 1 to 255 characters each. Customers never see them.',
				routing: {
					send: {
						type: 'body',
						property: 'labels',
					},
				},
			},
			{
				displayName: 'Latitude',
				name: 'latitude',
				type: 'number',
				default: 0,
				description: 'Latitude in degrees, from -90 to 90. Set Longitude too.',
				routing: {
					send: {
						type: 'body',
						property: 'latlng.latitude',
					},
				},
			},
			{
				displayName: 'Longitude',
				name: 'longitude',
				type: 'number',
				default: 0,
				description: 'Longitude in degrees, from -180 to 180. Set Latitude too.',
				routing: {
					send: {
						type: 'body',
						property: 'latlng.longitude',
					},
				},
			},
			{
				displayName: 'Primary Phone',
				name: 'primaryPhone',
				type: 'string',
				default: '',
				description: 'Main phone number of the business',
				routing: {
					send: {
						type: 'body',
						property: 'phoneNumbers.primaryPhone',
					},
				},
			},
			{
				displayName: 'Store Code',
				name: 'storeCode',
				type: 'string',
				default: '',
				description: 'Your own unique ID for this location',
				routing: {
					send: {
						type: 'body',
						property: 'storeCode',
					},
				},
			},
			{
				displayName: 'Website URL',
				name: 'websiteUrl',
				type: 'string',
				default: '',
				description: 'Website of the business',
				routing: {
					send: {
						type: 'body',
						property: 'websiteUrl',
					},
				},
			},
		],
	},
	{
		displayName: 'Update Fields',
		name: 'whatsAppFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: { resource: ['user'], operation: ['updateWhatsAppProfile'] },
		},
		options: [
			{
				displayName: 'About',
				name: 'about',
				type: 'string',
				default: '',
				description: 'Text under the profile picture, 1 to 139 characters. It cannot be cleared, only replaced.',
				routing: {
					send: {
						type: 'body',
						property: 'about',
					},
				},
			},
			{
				displayName: 'Address',
				name: 'address',
				type: 'string',
				default: '',
				description: 'Business address, up to 256 characters. Send an empty value to clear it.',
				routing: {
					send: {
						type: 'body',
						property: 'address',
					},
				},
			},
			{
				displayName: 'Category',
				name: 'vertical',
				type: 'string',
				default: '',
				description: 'Business category, such as RETAIL, RESTAURANT or PROF_SERVICES. Once set, it cannot be cleared.',
				routing: {
					send: {
						type: 'body',
						property: 'vertical',
					},
				},
			},
			{
				displayName: 'Description',
				name: 'description',
				type: 'string',
				typeOptions: {
					rows: 4,
				},
				default: '',
				description: 'Business description, up to 512 characters. Send an empty value to clear it.',
				routing: {
					send: {
						type: 'body',
						property: 'description',
					},
				},
			},
			{
				displayName: 'Email',
				name: 'email',
				type: 'string',
				placeholder: 'name@email.com',
				default: '',
				description: 'Contact email, up to 128 characters. Send an empty value to clear it.',
				routing: {
					send: {
						type: 'body',
						property: 'email',
					},
				},
			},
			{
				displayName: 'Profile Picture URL',
				name: 'profilePictureUrl',
				type: 'string',
				default: '',
				description: 'Public URL of a square JPEG or PNG, at least 192×192 and up to 5 MB',
				routing: {
					send: {
						type: 'body',
						property: 'profilePictureUrl',
					},
				},
			},
			{
				displayName: 'Websites',
				name: 'websites',
				type: 'string',
				typeOptions: {
					multipleValues: true,
				},
				default: [],
				description: 'Up to 2 website URLs, each starting with http:// or https://',
				routing: {
					send: {
						type: 'body',
						property: 'websites',
					},
				},
			},
		],
	},
];
