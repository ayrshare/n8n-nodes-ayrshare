import type { INodeProperties } from 'n8n-workflow';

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
				name: 'Generate JWT URL',
				value: 'generateJwtUrl',
				action: 'Generate a social linking URL',
				description: 'Generate a single sign-on URL a client opens to link their social accounts (Business plan)',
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
		],
		default: 'getAll',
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
