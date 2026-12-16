import { NodeConnectionTypes, type INodeType, type INodeTypeDescription } from 'n8n-workflow';
import { postDescription } from './resources/post';
import { historyDescription } from './resources/history';
import { analyticsDescription } from './resources/analytics';
import { commentsDescription } from './resources/comments';
import { mediaDescription } from './resources/media';
import { profilesDescription } from './resources/profiles';
import { validateDescription } from './resources/validate';
import { userDescription } from './resources/user';
import { autoScheduleDescription } from './resources/autoSchedule';
import { webhookDescription } from './resources/webhook';
import { linkDescription } from './resources/link';
import { messageDescription } from './resources/message';
import { reviewDescription } from './resources/review';
import { hashtagDescription } from './resources/hashtag';
import { generateDescription } from './resources/generate';
import { brandDescription } from './resources/brand';
import { automationDescription } from './resources/automation';
import { feedDescription } from './resources/feed';
import { adDescription } from './resources/ad';
import { adAudienceDescription } from './resources/adAudience';
import { adDelegationDescription } from './resources/adDelegation';
import { adTargetingDescription } from './resources/adTargeting';
import { googleAdsCampaignDescription } from './resources/googleAdsCampaign';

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
						name: 'Ad',
						value: 'ad',
					},
					{
						name: 'Ad Audience',
						value: 'adAudience',
					},
					{
						name: 'Ad Delegation',
						value: 'adDelegation',
					},
					{
						name: 'Ad Targeting',
						value: 'adTargeting',
					},
					{
						name: 'Analytics',
						value: 'analytics',
					},
					{
						name: 'Auto-Schedule',
						value: 'autoSchedule',
					},
					{
						name: 'Automation',
						value: 'automation',
					},
					{
						name: 'Brand',
						value: 'brand',
					},
					{
						name: 'Comment',
						value: 'comments',
					},
					{
						name: 'Generation',
						value: 'generate',
					},
					{
						name: 'Google Ads Campaign',
						value: 'googleAdsCampaign',
					},
					{
						name: 'Hashtag',
						value: 'hashtag',
					},
					{
						name: 'History',
						value: 'history',
					},
					{
						name: 'Link',
						value: 'link',
					},
					{
						name: 'Media',
						value: 'media',
					},
					{
						name: 'Message',
						value: 'message',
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
						name: 'Review',
						value: 'review',
					},
					{
						name: 'RSS Feed',
						value: 'feed',
					},
					{
						name: 'User',
						value: 'user',
					},
					{
						name: 'Validation',
						value: 'validate',
					},
					{
						name: 'Webhook',
						value: 'webhook',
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
			...userDescription,
			...autoScheduleDescription,
			...webhookDescription,
			...linkDescription,
			...messageDescription,
			...reviewDescription,
			...hashtagDescription,
			...generateDescription,
			...brandDescription,
			...automationDescription,
			...feedDescription,
			...adDescription,
			...adAudienceDescription,
			...adDelegationDescription,
			...adTargetingDescription,
			...googleAdsCampaignDescription,
		],
	};
}
