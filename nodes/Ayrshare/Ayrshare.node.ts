import { NodeConnectionTypes, type INodeType, type INodeTypeDescription } from 'n8n-workflow';
import { postDescription } from './resources/post';
import { historyDescription } from './resources/history';
import { analyticsDescription } from './resources/analytics';
import { commentsDescription } from './resources/comments';
import { mediaDescription } from './resources/media';
import { profilesDescription } from './resources/profiles';
import { validateDescription } from './resources/validate';

export class Ayrshare implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Ayrshare',
		name: 'ayrshare',
		icon: { light: 'file:ayrshare.svg', dark: 'file:ayrshare.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			'Publish, schedule, and manage social media posts across 13+ networks with the Ayrshare API',
		defaults: {
			name: 'Ayrshare',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'ayrshareApi',
				required: true,
			},
		],
		requestDefaults: {
			baseURL: 'https://api.ayrshare.com/api',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Analytics',
						value: 'analytics',
					},
					{
						name: 'Comment',
						value: 'comments',
					},
					{
						name: 'History',
						value: 'history',
					},
					{
						name: 'Media',
						value: 'media',
					},
					{
						name: 'Post',
						value: 'post',
					},
					{
						name: 'Profile',
						value: 'profiles',
					},
					{
						name: 'Validation',
						value: 'validate',
					},
				],
				default: 'post',
			},
			...postDescription,
			...historyDescription,
			...analyticsDescription,
			...commentsDescription,
			...mediaDescription,
			...profilesDescription,
			...validateDescription,
		],
	};
}
