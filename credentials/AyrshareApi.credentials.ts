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
		{
			displayName: 'X/Twitter Consumer Key',
			name: 'xApiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description:
				'Optional. Your X Developer App API Key (Consumer Key). Required for X/Twitter operations since 2026-03-31. Sent as the "X-Twitter-OAuth1-Api-Key" header.',
		},
		{
			displayName: 'X/Twitter Consumer Secret',
			name: 'xApiSecret',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description:
				'Optional. Your X Developer App API Key Secret (Consumer Secret). Sent as the "X-Twitter-OAuth1-Api-Secret" header.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
				'Profile-Key': '={{$credentials.profileKey || undefined}}',
				'X-Twitter-OAuth1-Api-Key': '={{$credentials.xApiKey || undefined}}',
				'X-Twitter-OAuth1-Api-Secret': '={{$credentials.xApiSecret || undefined}}',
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
