import type {
	IDataObject,
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	INodeProperties,
} from 'n8n-workflow';
import { parseJsonObject } from '../jsonOption';
import { paginateList, returnAllFields } from '../listOutput';

const showOnlyForFeeds = {
	resource: ['feed'],
};

// The networks a feed can publish to, from the Add RSS Feed docs.
const FEED_PLATFORM_OPTIONS = [
	{ name: 'Bluesky', value: 'bluesky' },
	{ name: 'Facebook', value: 'facebook' },
	{ name: 'Instagram', value: 'instagram' },
	{ name: 'LinkedIn', value: 'linkedin' },
	{ name: 'Pinterest', value: 'pinterest' },
	{ name: 'Snapchat', value: 'snapchat' },
	{ name: 'Telegram', value: 'telegram' },
	{ name: 'Threads', value: 'threads' },
];

/** Sends Linked Account IDs (JSON) as an object instead of the string n8n gives. */
async function sendLinkedAccountIds(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const body = (requestOptions.body ?? {}) as IDataObject;
	const value = parseJsonObject(this, body.linkedAccountIds, 'Linked Account IDs (JSON)');
	if (value && Object.keys(value).length > 0) body.linkedAccountIds = value;
	else delete body.linkedAccountIds;
	requestOptions.body = body;
	return requestOptions;
}

const linkedAccountIds: INodeProperties = {
	displayName: 'Linked Account IDs (JSON)',
	name: 'linkedAccountIds',
	type: 'json',
	default: '{}',
	description:
		'For a profile with several accounts on one network: which account the feed publishes to, for example {"facebook": "LINKED_ACCOUNT_ID"}. Find the IDs in User → Get.',
	routing: {
		send: {
			type: 'body',
			property: 'linkedAccountIds',
			preSend: [sendLinkedAccountIds],
		},
	},
};

const useFirstImage: INodeProperties = {
	displayName: 'Use First Image',
	name: 'useFirstImage',
	type: 'boolean',
	default: false,
	description: "Whether to attach the article's top image to the post",
	routing: {
		send: {
			type: 'body',
			property: 'useFirstImage',
		},
	},
};

const autoHashtag: INodeProperties = {
	displayName: 'Auto Hashtag',
	name: 'autoHashtag',
	type: 'boolean',
	default: false,
	description: 'Whether to add up to 3 relevant hashtags to each post',
	routing: {
		send: {
			type: 'body',
			property: 'autoHashtag',
		},
	},
};

export const feedDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForFeeds,
		},
		options: [
			{
				name: 'Add',
				value: 'add',
				action: 'Add an RSS feed',
				description: 'Add an RSS, Substack or YouTube feed whose new articles are posted automatically',
				routing: {
					request: {
						method: 'POST',
						url: '/feed',
					},
				},
			},
			{
				name: 'Delete',
				value: 'delete',
				action: 'Delete an RSS feed',
				description: 'Stop posting from a feed and remove it',
				routing: {
					request: {
						method: 'DELETE',
						url: '/feed',
					},
				},
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many RSS feeds',
				description: 'Get every feed on the profile with its settings',
				routing: {
					request: {
						method: 'GET',
						url: '/feed',
					},
					send: {
						paginate: true,
					},
					operations: {
						pagination: paginateList({ results: 'feeds' }),
					},
				},
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update an RSS feed',
				description: 'Change the image, hashtag or linked account settings of a feed',
				routing: {
					request: {
						method: 'PUT',
						url: '/feed',
					},
				},
			},
		],
		default: 'add',
	},
	{
		displayName: 'Feed URL',
		name: 'url',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'https://www.example.com/feed/',
		description: 'URL of the RSS, Substack or YouTube feed',
		displayOptions: {
			show: { resource: ['feed'], operation: ['add'] },
		},
		routing: {
			send: {
				type: 'body',
				property: 'url',
				value: '={{ String($value).trim() }}',
			},
		},
	},
	{
		displayName: 'Feed ID',
		name: 'feedId',
		type: 'string',
		required: true,
		default: '',
		description: 'ID of the feed, as returned by Add or Get Many',
		displayOptions: {
			show: { resource: ['feed'], operation: ['delete', 'update'] },
		},
		routing: {
			send: {
				type: 'body',
				property: 'id',
				value: '={{ String($value).trim() }}',
			},
		},
	},
	...returnAllFields('feed', ['getAll']),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: { resource: ['feed'], operation: ['add'] },
		},
		options: [
			autoHashtag,
			{
				displayName: 'Feed Type',
				name: 'type',
				type: 'options',
				options: [
					{ name: 'RSS', value: 'rss' },
					{ name: 'Substack', value: 'substack' },
					{ name: 'YouTube', value: 'youtube' },
				],
				default: 'rss',
				description: 'What kind of feed the URL is',
				routing: {
					send: {
						type: 'body',
						property: 'type',
					},
				},
			},
			linkedAccountIds,
			{
				displayName: 'Platforms',
				name: 'platforms',
				type: 'multiOptions',
				options: FEED_PLATFORM_OPTIONS,
				default: [],
				description:
					'Networks to post new articles to. Leave empty to post to every linked network that supports feeds.',
				routing: {
					send: {
						type: 'body',
						property: 'platforms',
					},
				},
			},
			useFirstImage,
		],
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: { resource: ['feed'], operation: ['update'] },
		},
		options: [autoHashtag, linkedAccountIds, useFirstImage],
	},
];
