import type { INodeProperties } from 'n8n-workflow';
import { PLATFORM_OPTIONS } from '../shared';

const showOnlyForProfiles = {
	resource: ['profiles'],
};

export const profilesDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForProfiles,
		},
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Create a user profile',
				description: 'Create a new User Profile under the primary account (Business plan)',
				routing: {
					request: {
						method: 'POST',
						url: '/profiles',
					},
				},
			},
			{
				name: 'Delete',
				value: 'deleteProfile',
				action: 'Delete a user profile',
				description: 'Delete a User Profile by its Profile-Key (Business plan). This cannot be undone.',
				routing: {
					request: {
						method: 'DELETE',
						url: '/profiles',
						headers: {
							'Profile-Key': '={{$parameter.targetProfileKey}}',
						},
					},
				},
			},
			{
				name: 'Generate JWT URL',
				value: 'generateJwtUrl',
				action: 'Generate a social linking URL',
				description:
					'Generate a single sign-on URL a client opens to link their social accounts (Business plan). X links use the X keys set in the credential.',
				routing: {
					request: {
						method: 'POST',
						url: '/profiles/generateJWT',
					},
				},
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many user profiles',
				description: 'Get the User Profiles under the primary account (Business plan)',
				routing: {
					request: {
						method: 'GET',
						url: '/profiles',
					},
				},
			},
			{
				name: 'Unlink Social Network',
				value: 'unlinkSocial',
				action: 'Unlink a social network',
				description: 'Unlink a social account from a User Profile (Business plan). This cannot be undone.',
				routing: {
					request: {
						method: 'DELETE',
						url: '/profiles/social',
						headers: {
							'Profile-Key': '={{$parameter.targetProfileKey}}',
						},
					},
				},
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update a user profile',
				description: 'Update the settings of a User Profile (Business plan)',
				routing: {
					request: {
						method: 'PATCH',
						url: '/profiles',
						headers: {
							'Profile-Key': '={{$parameter.targetProfileKey}}',
						},
					},
				},
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Target Profile Key',
		name: 'targetProfileKey',
		type: 'string',
		typeOptions: {
			password: true,
		},
		required: true,
		default: '',
		description: 'The Profile-Key of the User Profile to act on',
		displayOptions: {
			show: {
				resource: ['profiles'],
				operation: ['deleteProfile', 'unlinkSocial', 'update'],
			},
		},
	},
	{
		displayName: 'Platform',
		name: 'platform',
		type: 'options',
		required: true,
		default: 'instagram',
		options: PLATFORM_OPTIONS,
		description: 'The social network to unlink from the profile',
		displayOptions: {
			show: {
				resource: ['profiles'],
				operation: ['unlinkSocial'],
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
		displayName: 'Title',
		name: 'title',
		type: 'string',
		required: true,
		default: '',
		description: 'The new name of the User Profile',
		displayOptions: {
			show: {
				resource: ['profiles'],
				operation: ['update'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'title',
			},
		},
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['profiles'],
				operation: ['update'],
			},
		},
		options: [
			{
				displayName: 'Hide Logo',
				name: 'hideLogo',
				type: 'boolean',
				default: false,
				description: 'Whether to hide the logo on the social-linking page',
				routing: {
					send: {
						type: 'body',
						property: 'hideLogo',
					},
				},
			},
			{
				displayName: 'Hide Top Header',
				name: 'hideTopHeader',
				type: 'boolean',
				default: false,
				description: 'Whether to hide the header on the social-linking page',
				routing: {
					send: {
						type: 'body',
						property: 'hideTopHeader',
					},
				},
			},
			{
				displayName: 'Messaging Active',
				name: 'messagingActive',
				type: 'boolean',
				default: false,
				description: 'Whether direct-message features are active for the profile',
				routing: {
					send: {
						type: 'body',
						property: 'messagingActive',
					},
				},
			},
			{
				displayName: 'Top Header',
				name: 'topHeader',
				type: 'string',
				default: '',
				description: 'Custom header text on the social-linking page',
				routing: {
					send: {
						type: 'body',
						property: 'topHeader',
					},
				},
			},
		],
	},
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		required: true,
		default: '',
		description: 'The name of the new User Profile',
		displayOptions: {
			show: {
				resource: ['profiles'],
				operation: ['create'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'title',
			},
		},
	},
	{
		displayName: 'Domain',
		name: 'domain',
		type: 'string',
		required: true,
		default: '',
		description: 'Your domain code from the Ayrshare dashboard (Business plan SSO settings)',
		displayOptions: {
			show: {
				resource: ['profiles'],
				operation: ['generateJwtUrl'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'domain',
			},
		},
	},
	{
		displayName: 'Private Key',
		name: 'privateKey',
		type: 'string',
		typeOptions: {
			password: true,
		},
		required: true,
		default: '',
		description: 'The RSA private key from the Ayrshare dashboard used to sign the JWT',
		displayOptions: {
			show: {
				resource: ['profiles'],
				operation: ['generateJwtUrl'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'privateKey',
			},
		},
	},
	{
		displayName: 'Profile Key',
		name: 'profileKey',
		type: 'string',
		typeOptions: {
			password: true,
		},
		required: true,
		default: '',
		description: 'The Profile-Key of the User Profile the client will link accounts for',
		displayOptions: {
			show: {
				resource: ['profiles'],
				operation: ['generateJwtUrl'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'profileKey',
			},
		},
	},
];
