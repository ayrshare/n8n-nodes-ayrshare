import {
	NodeOperationError,
	type IDataObject,
	type IExecuteSingleFunctions,
	type IHttpRequestOptions,
} from 'n8n-workflow';
import { mergeObjects, parseJsonObject } from '../jsonOption';
import { cleanMediaUrls } from '../mediaUrls';

function text(value: unknown): string {
	return typeof value === 'string' ? value.trim() : '';
}

/**
 * Builds the Post Create body. Platform Options (JSON) is merged in under the
 * named fields, so a named field wins over the same key in the JSON. YouTube
 * and Reddit fail at publish time without their required fields, after the
 * other networks may already have posted, so they are checked here and the
 * request is not sent.
 */
export async function preparePostBody(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const additionalFields = this.getNodeParameter('additionalFields', {}) as IDataObject;
	const options = parseJsonObject(this, additionalFields.platformOptions, 'Platform Options (JSON)');
	const named = (requestOptions.body ?? {}) as IDataObject;
	// Random Media replaces any Media URLs, so they are not checked or sent. A
	// named key wins in the merge even when it is empty, so it wins here too.
	const randomMedia =
		('randomMediaUrl' in named ? named.randomMediaUrl : options?.randomMediaUrl) === true;
	// before the merge, so an empty Media URLs field doesn't replace the JSON's list
	if (randomMedia) delete named.mediaUrls;
	else cleanMediaUrls(this, named, { perNetwork: true });
	const body = options ? mergeObjects(options, named) : named;
	// what is left to check came from the JSON
	if (randomMedia) delete body.mediaUrls;
	else cleanMediaUrls(this, body, { source: 'Platform Options (JSON) mediaUrls', perNetwork: true });

	const redditOptions = body.redditOptions as IDataObject | undefined;
	if (redditOptions && typeof redditOptions.subreddit === 'string') {
		redditOptions.subreddit = redditOptions.subreddit.trim().replace(/^\/?r\//i, '');
	}

	const platforms = Array.isArray(body.platforms) ? (body.platforms as string[]) : [];

	if (platforms.includes('youtube')) {
		// The API reads youTubeOptions.title, or a top-level title when there are no youTubeOptions.
		const youTubeOptions = body.youTubeOptions as IDataObject | undefined;
		const title = youTubeOptions ? youTubeOptions.title : body.title;
		if (!text(title)) {
			throw new NodeOperationError(this.getNode(), 'YouTube needs a video title', {
				description: 'Set YouTube Title under Additional Fields. Nothing was posted.',
			});
		}
	}

	if (platforms.includes('reddit')) {
		// The API reads redditOptions, or top-level title and subreddit when there are no redditOptions.
		const source = redditOptions ?? body;
		if (!text(source.title) || !text(source.subreddit)) {
			throw new NodeOperationError(this.getNode(), 'Reddit needs a title and a subreddit', {
				description: 'Set Reddit Title and Reddit Subreddit under Additional Fields. Nothing was posted.',
			});
		}
	}

	requestOptions.body = body;
	return requestOptions;
}
