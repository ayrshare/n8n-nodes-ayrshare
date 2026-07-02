import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	Icon,
	INodeProperties,
} from 'n8n-workflow';

export class AyrshareApi implements ICredentialType {
	name = 'ayrshareApi';

	displayName = 'Ayrshare API';

	icon: Icon = {
		light: 'file:../nodes/Ayrshare/ayrshare.svg',
		dark: 'file:../nodes/Ayrshare/ayrshare.dark.svg',
	};

	documentationUrl = 'https://github.com/ayrshare/n8n-nodes-ayrshare?tab=readme-ov-file#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description:
				'Your Ayrshare API key from Dashboard → Settings → API Key. Sent as "Authorization: Bearer &lt;key&gt;".',
		},
		{
			displayName: 'Profile Key',
			name: 'profileKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description:
				'Optional. Profile Key of a User Profile (Business plan). When set, all calls act on behalf of that profile. Leave empty to act on the primary profile.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
				'Profile-Key': '={{$credentials.profileKey || undefined}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.ayrshare.com/api',
			url: '/user',
		},
	};
}
