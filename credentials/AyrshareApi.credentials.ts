import type {
	ICredentialDataDecryptedObject,
	ICredentialTestRequest,
	ICredentialType,
	IHttpRequestOptions,
	Icon,
	INodeProperties,
} from 'n8n-workflow';

// Credential field → request header for the customer's own X app keys.
// OAuth 2.0 (Client ID and Secret) is the current pair. The OAuth 1.0a API Key
// pair works only until X turns OAuth 1.0a off on March 31, 2027. When both
// pairs are sent, the Ayrshare API lets an X account linked with OAuth 2.0 use
// the Client ID and Secret, while an account still on OAuth 1.0a keeps using
// the API Key pair and is not moved to OAuth 2.0.
const X_CREDENTIAL_HEADERS: ReadonlyArray<readonly [string, string]> = [
	['xClientId', 'X-Twitter-OAuth2-Client-Id'],
	['xClientSecret', 'X-Twitter-OAuth2-Client-Secret'],
	['xApiKey', 'X-Twitter-OAuth1-Api-Key'],
	['xApiSecret', 'X-Twitter-OAuth1-Api-Secret'],
];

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
			// plain text: n8n removes line breaks and bold here
			displayName:
				'Using X/Twitter? Fill in one full pair: the OAuth 2.0 Client ID and Client Secret (recommended), or the OAuth 1.0a API Key and API Secret (deprecated). If your X account is linked with OAuth 2.0, use the OAuth 2.0 pair. X requests fail without a full pair. Not using X/Twitter? Leave these fields empty.',
			name: 'twitterKeysNotice',
			type: 'notice',
			default: '',
		},
		{
			displayName: 'X/Twitter OAuth 2.0 Client ID',
			name: 'xClientId',
			type: 'string',
			default: '',
			description:
				'Optional. Your X app\'s OAuth 2.0 Client ID, from Keys &amp; Tokens → OAuth 2.0 keys in the X Developer Console. X/Twitter operations need your own X app keys. Set both fields of a pair or neither: with only one set, every request fails with error 419, not only X ones. Sent as the "X-Twitter-OAuth2-Client-Id" header.',
		},
		{
			displayName: 'X/Twitter OAuth 2.0 Client Secret',
			name: 'xClientSecret',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description:
				'Optional. Your X app\'s OAuth 2.0 Client Secret, shown once when you set up user authentication. Set it with the Client ID. Sent as the "X-Twitter-OAuth2-Client-Secret" header.',
		},
		{
			displayName: 'X/Twitter OAuth 1.0a API Key (Deprecated)',
			name: 'xApiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description:
				'Deprecated. For posting, works until March 31, 2027, and only for X apps created before December 1, 2026. Use the Client ID and Client Secret instead. Your X app\'s API Key (Consumer Key), sent as the "X-Twitter-OAuth1-Api-Key" header. Set it with the API Secret or leave both empty: with only one set, every request fails with error 419. If both pairs are set, X accounts still on this pair keep using it and do not move to OAuth 2.0. Clear this pair to move them. Brand → Search Keyword still needs this pair.',
		},
		{
			displayName: 'X/Twitter OAuth 1.0a API Secret (Deprecated)',
			name: 'xApiSecret',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description:
				'Deprecated. For posting, works until March 31, 2027, when X turns off OAuth 1.0a. Your X app\'s API Key Secret (Consumer Secret), sent as the "X-Twitter-OAuth1-Api-Secret" header. Set it with the API Key. See the API Key field for what happens when both pairs are set.',
		},
		// n8n adds these two fields to every credential that has authenticate(), with
		// All as the default. Declaring them here makes api.ayrshare.com the default,
		// so the HTTP Request node does not send the API key and Profile Key to
		// another host unless the user allows it. The Ayrshare node can always reach
		// its own host, whatever is set here.
		{
			displayName: 'Allowed HTTP Request Domains',
			name: 'allowedHttpRequestDomains',
			type: 'options',
			options: [
				{
					name: 'All',
					value: 'all',
					description: 'Allow all requests when used in the HTTP Request node',
				},
				{
					name: 'None',
					value: 'none',
					description: 'Block all requests when used in the HTTP Request node',
				},
				{
					name: 'Specific Domains',
					value: 'domains',
					description: 'Restrict requests to specific domains',
				},
			],
			default: 'domains',
			description:
				'Where the HTTP Request node may send this credential. The Ayrshare node always calls api.ayrshare.com.',
		},
		{
			displayName: 'Allowed Domains',
			name: 'allowedDomains',
			type: 'string',
			default: 'api.ayrshare.com',
			placeholder: 'api.ayrshare.com',
			description: 'Comma-separated list of allowed domains (supports wildcards with *)',
			displayOptions: {
				show: {
					allowedHttpRequestDomains: ['domains'],
				},
			},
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
		// Keys are trimmed: a pasted key often ends in a newline, which Node rejects
		// in a header, and a Profile Key of only spaces is the same as none.
		const headers: Record<string, string> = {
			...(requestOptions.headers as Record<string, string>),
			Authorization: `Bearer ${String(credentials.apiKey ?? '').trim()}`,
		};
		// A Profile-Key set by an operation (e.g. Profile → Update/Delete/Unlink)
		// takes precedence over the credential's own Profile Key. Presence is
		// checked with `in`, not truthiness: if an operation's key expression
		// resolves empty, the empty value must reach the API (which rejects it)
		// rather than silently retargeting the request to the credential's profile.
		const profileKey = String(credentials.profileKey ?? '').trim();
		if (profileKey && !('Profile-Key' in headers)) {
			headers['Profile-Key'] = profileKey;
		}
		// The X headers carry the customer's own X app keys. A blank field is never
		// sent. A field that is set is sent even when the other half of its pair is
		// blank, so the API can name the missing header. Values are trimmed because
		// the API compares them exactly, and a pasted secret often ends in whitespace.
		for (const [field, header] of X_CREDENTIAL_HEADERS) {
			const raw = credentials[field];
			const value = typeof raw === 'string' || typeof raw === 'number' ? String(raw).trim() : '';
			if (value) {
				headers[header] = value;
			}
		}
		requestOptions.headers = headers;
		return requestOptions;
	}

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.ayrshare.com/api',
			url: '/user',
		},
		// n8n shows only the HTTP status text of a failed test, such as
		// "Forbidden", unless a rule gives it a message
		rules: [
			{
				type: 'responseCode',
				properties: {
					value: 403,
					message:
						"Ayrshare didn't accept these keys. Check the API Key and, if you filled it in, the Profile Key. If they are correct, check in the Ayrshare dashboard that the account isn't suspended and is on a plan that includes the API.",
				},
			},
			{
				type: 'responseCode',
				properties: {
					value: 400,
					message:
						"Only half of a pair of X/Twitter keys is filled in. Fill in both the OAuth 2.0 Client ID and Client Secret, or both the OAuth 1.0a API Key and API Secret. If you don't use X/Twitter, clear these fields.",
				},
			},
		],
	};
}
