import type {
	ICredentialDataDecryptedObject,
	ICredentialTestRequest,
	ICredentialType,
	IHttpRequestOptions,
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

	// Expose this credential in the HTTP Request node's predefined credential
	// list, so any Ayrshare endpoint not covered by the node can still be
	// called with the same stored credential.
	httpRequestNode = {
		name: 'Ayrshare',
		docsUrl: 'https://www.ayrshare.com/docs',
		apiBaseUrl: 'https://api.ayrshare.com/api/',
	};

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
		// A Profile-Key lets a request act as that User Profile, so it stays masked.
		// eslint-disable-next-line @n8n/community-nodes/credential-unnecessary-password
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

	// Programmatic authentication so the optional headers are only sent when
	// their credential fields are non-empty. An expression like
	// `={{$credentials.profileKey || undefined}}` resolves to the literal
	// string "undefined", which the Ayrshare API rejects (error 144).
	async authenticate(
		credentials: ICredentialDataDecryptedObject,
		requestOptions: IHttpRequestOptions,
	): Promise<IHttpRequestOptions> {
		const headers: Record<string, string> = {
			...(requestOptions.headers as Record<string, string>),
			Authorization: `Bearer ${credentials.apiKey as string}`,
		};
		// A Profile-Key set by an operation (e.g. Profile → Update/Delete/Unlink)
		// takes precedence over the credential's own Profile Key. Presence is
		// checked with `in`, not truthiness: if an operation's key expression
		// resolves empty, the empty value must reach the API (which rejects it)
		// rather than silently retargeting the request to the credential's profile.
		if (credentials.profileKey && !('Profile-Key' in headers)) {
			headers['Profile-Key'] = credentials.profileKey as string;
		}
		if (credentials.xApiKey) {
			headers['X-Twitter-OAuth1-Api-Key'] = credentials.xApiKey as string;
		}
		if (credentials.xApiSecret) {
			headers['X-Twitter-OAuth1-Api-Secret'] = credentials.xApiSecret as string;
		}
		requestOptions.headers = headers;
		return requestOptions;
	}

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.ayrshare.com/api',
			url: '/user',
		},
	};
}
