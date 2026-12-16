import type { IDataObject, INodeProperties } from 'n8n-workflow';
import { PLATFORM_OPTIONS } from '../shared';
import { sendOptionalProfileKey, validateSessionId } from './linkSession';
import { paginateList, returnAllFields, type ListConfig } from '../listOutput';

// GET /profiles pages with pagination.nextCursor, sent back as `cursor`.
function nextProfilesCursor(body: IDataObject): unknown {
	const pagination = body.pagination as IDataObject | undefined;
	return pagination?.hasMore === false ? undefined : pagination?.nextCursor;
}

const PROFILES_LIST: ListConfig = {
	results: 'profiles',
	pageSize: { param: 'limit', max: 5000 },
	cursor: { param: 'cursor', next: nextProfilesCursor },
};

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
				name: 'Create Link Session',
				value: 'createLinkSession',
				action: 'Create a social linking URL',
				description:
					'Create a URL a client opens to link their social accounts (Business plan). The URL signs the client in, so treat it like a password. X links use the X keys set in the credential.',
				routing: {
					request: {
						method: 'POST',
						url: '/profiles/link-sessions',
						headers: {
							'Profile-Key': '={{$parameter.targetProfileKey}}',
						},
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
				name: 'Generate JWT URL (Deprecated)',
				value: 'generateJwtUrl',
				action: 'Generate a JWT social linking URL',
				description:
					'Deprecated: use Create Link Session instead. Generate a URL a client opens to link their social accounts (Business plan). The URL signs the client in, so treat it like a password.',
				routing: {
					request: {
						method: 'POST',
						url: '/profiles/generateJWT',
						// The endpoint reads the profile from the body, but a Profile-Key
						// header wins over it. Sending the same key as the header stops the
						// credential's own Profile Key from making the link for another profile.
						headers: {
							'Profile-Key': '={{$parameter.profileKey}}',
						},
					},
				},
			},
			{
				name: 'Get Link Session',
				value: 'getLinkSession',
				action: 'Get a link session',
				description:
					'Check whether a client has opened a linking URL and which networks they linked (Business plan)',
				routing: {
					request: {
						method: 'GET',
						url: '=/profiles/link-sessions/{{encodeURIComponent(String($parameter.sessionId).trim())}}',
					},
					send: {
						// validateSessionId stops a '..' ID from turning the path into /profiles.
						// The Profile-Key is optional here, so it is set only when filled in.
						preSend: [validateSessionId, sendOptionalProfileKey],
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
					send: {
						paginate: true,
					},
					operations: {
						pagination: paginateList(PROFILES_LIST),
					},
				},
			},
			{
				name: 'Revoke Link Session',
				value: 'revokeLinkSession',
				action: 'Revoke a link session',
				description:
					'Stop a linking URL from working before it expires (Business plan). Revoking it again also succeeds.',
				routing: {
					request: {
						method: 'DELETE',
						url: '=/profiles/link-sessions/{{encodeURIComponent(String($parameter.sessionId).trim())}}',
					},
					send: {
						// validateSessionId stops a '..' ID from turning the path into /profiles.
						// The Profile-Key is optional here, so it is set only when filled in.
						preSend: [validateSessionId, sendOptionalProfileKey],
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
		description:
			'The Profile-Key of the User Profile to act on. Sent as the Profile-Key header, in place of the Profile Key set in the credential.',
		displayOptions: {
			show: {
				resource: ['profiles'],
				operation: ['createLinkSession', 'deleteProfile', 'unlinkSocial', 'update'],
			},
		},
	},
	{
		displayName: 'Target Profile Key',
		name: 'targetProfileKey',
		type: 'string',
		typeOptions: {
			password: true,
		},
		default: '',
		description:
			"Optional. The session is found by its ID within your account. If set, sent as the Profile-Key header. If empty, the credential's Profile Key is used, or none.",
		displayOptions: {
			show: {
				resource: ['profiles'],
				operation: ['getLinkSession', 'revokeLinkSession'],
			},
		},
	},
	{
		displayName: 'Session ID',
		name: 'sessionId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'c7a2434e72e91bde27579efde0fd6dd0b74ceee29a471fd368407f273708c2e8',
		description: 'The sessionId returned by Create Link Session: 64 characters, 0-9 and a-f',
		displayOptions: {
			show: {
				resource: ['profiles'],
				operation: ['getLinkSession', 'revokeLinkSession'],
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
		displayName: 'Profile Key',
		name: 'profileKey',
		type: 'string',
		typeOptions: {
			password: true,
		},
		required: true,
		default: '',
		description:
			'The Profile-Key of the User Profile the client will link accounts for. Sent in the body and as the Profile-Key header, in place of the Profile Key set in the credential.',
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
	{
		displayName: 'Options',
		name: 'linkOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: {
			show: {
				resource: ['profiles'],
				operation: ['createLinkSession', 'generateJwtUrl'],
			},
		},
		options: [
			{
				displayName: 'Allowed Social Networks',
				name: 'allowedSocial',
				type: 'multiOptions',
				default: [],
				options: PLATFORM_OPTIONS,
				description:
					'The networks shown on the linking page, in place of those set on the Social Networks page of the dashboard',
				routing: {
					send: {
						type: 'body',
						property: 'allowedSocial',
					},
				},
			},
			{
				displayName: 'Domain',
				name: 'domain',
				type: 'string',
				default: '',
				description:
					"Your linking domain, when your account has more than one. Leave this option out to use your account's own domain. Generate JWT URL only: Create Link Session does not use it yet.",
				displayOptions: {
					show: {
						'/operation': ['generateJwtUrl'],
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
				displayName: 'Expires In (Minutes)',
				name: 'expiresIn',
				type: 'number',
				typeOptions: {
					minValue: 1,
					maxValue: 2880,
					numberPrecision: 0,
				},
				default: 60,
				description:
					'How long the URL works, from 1 to 2880 minutes (48 hours). If not set, the default for your account is used, usually 5 minutes. Requires the Max Pack.',
				routing: {
					send: {
						type: 'body',
						property: 'expiresIn',
					},
				},
			},
			{
				displayName: 'Instagram Link Method',
				name: 'instagramLinkMethod',
				type: 'options',
				default: 'instagram',
				options: [
					{
						name: 'Facebook Page',
						value: 'facebook',
						description: 'Link Instagram through a connected Facebook Page',
					},
					{
						name: 'Instagram Login',
						value: 'instagram',
						description: 'Link Instagram directly, with no Facebook Page needed',
					},
				],
				description:
					'Which Instagram linking flow this URL uses, in place of the Instagram Login setting of your account. If this override is not enabled for your account, the account setting is used.',
				routing: {
					send: {
						type: 'body',
						property: 'instagramLinkMethod',
					},
				},
			},
			{
				displayName: 'Language',
				name: 'language',
				type: 'options',
				default: 'en',
				options: [
					{ name: 'Arabic', value: 'ar' },
					{ name: 'Chinese (Simplified)', value: 'zh-CN' },
					{ name: 'English', value: 'en' },
					{ name: 'French', value: 'fr' },
					{ name: 'German', value: 'de' },
					{ name: 'Italian', value: 'it' },
					{ name: 'Japanese', value: 'ja' },
					{ name: 'Portuguese', value: 'pt' },
					{ name: 'Spanish', value: 'es' },
				],
				description:
					'The language of the linking screens, in place of the social linking language of your account',
				routing: {
					send: {
						type: 'body',
						property: 'language',
					},
				},
			},
			{
				displayName: 'Redirect URL',
				name: 'redirect',
				type: 'string',
				default: '',
				placeholder: 'https://example.com/linked',
				description:
					'The URL to open when the client clicks Done or the logo on the linking page. Add origin=true to its query to redirect the window that opened the page.',
				routing: {
					send: {
						type: 'body',
						property: 'redirect',
					},
				},
			},
		],
	},
	{
		displayName: 'Connect Accounts Email',
		name: 'connectAccountsEmail',
		type: 'fixedCollection',
		placeholder: 'Add Email',
		default: {},
		description:
			'Have Ayrshare email the URL to the client (Max Pack). If the email fails, you still get the URL, with emailSent false and an emailError.',
		displayOptions: {
			show: {
				resource: ['profiles'],
				operation: ['createLinkSession', 'generateJwtUrl'],
			},
		},
		options: [
			{
				name: 'details',
				displayName: 'Email',
				values: [
					{
						displayName: 'Client Email',
						name: 'to',
						type: 'string',
						placeholder: 'name@email.com',
						required: true,
						default: '',
						description: 'The email address of the client',
						routing: {
							send: {
								type: 'body',
								property: 'email.to',
							},
						},
					},
					{
						displayName: 'Company',
						name: 'company',
						type: 'string',
						required: true,
						default: '',
						description: 'Your company name, shown in the email',
						routing: {
							send: {
								type: 'body',
								property: 'email.company',
							},
						},
					},
					{
						displayName: 'Contact Email',
						name: 'contactEmail',
						type: 'string',
						placeholder: 'name@email.com',
						required: true,
						default: '',
						description: 'The email address the client can contact you at',
						routing: {
							send: {
								type: 'body',
								property: 'email.contactEmail',
							},
						},
					},
					{
						displayName: 'Privacy Policy URL',
						name: 'privacyUrl',
						type: 'string',
						required: true,
						default: '',
						description: 'The URL of your privacy policy',
						routing: {
							send: {
								type: 'body',
								property: 'email.privacyUrl',
							},
						},
					},
					{
						displayName: 'Terms URL',
						name: 'termsUrl',
						type: 'string',
						required: true,
						default: '',
						description: 'The URL of your terms of service',
						routing: {
							send: {
								type: 'body',
								property: 'email.termsUrl',
							},
						},
					},
				],
			},
		],
	},
	...returnAllFields('profiles', ['getAll']),
];
