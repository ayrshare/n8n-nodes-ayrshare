import { describe, expect, it } from 'vitest';
import { NodeHelpers } from 'n8n-workflow';
import type {
	IDataObject,
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	INodeParameters,
	INodeProperties,
	INodePropertyOptions,
} from 'n8n-workflow';
import { Ayrshare } from '../nodes/Ayrshare/Ayrshare.node';
import { preparePostBody } from '../nodes/Ayrshare/resources/post/preparePost';
import { mergeObjects, parseJsonObject } from '../nodes/Ayrshare/resources/jsonOption';
import { validateRequestPath } from '../nodes/Ayrshare/resources/requestPath';
import { cleanTextList } from '../nodes/Ayrshare/resources/textList';

type Routed = INodePropertyOptions & {
	routing?: {
		request?: { method?: string; url?: string };
		send?: { preSend?: unknown[] };
	};
};
type PreSend = (this: IExecuteSingleFunctions, o: IHttpRequestOptions) => Promise<IHttpRequestOptions>;

const props = new Ayrshare().description.properties;

function operation(resource: string, value: string): Routed {
	const field = props.find(
		(p) => p.name === 'operation' && p.displayOptions?.show?.resource?.includes(resource),
	)!;
	return (field.options as Routed[]).find((o) => o.value === value)!;
}

function fields(resource: string, op: string): INodeProperties[] {
	return props.filter(
		(p) =>
			p.displayOptions?.show?.resource?.includes(resource) &&
			p.displayOptions?.show?.operation?.includes(op),
	);
}

function context(parameters: IDataObject = {}): IExecuteSingleFunctions {
	return {
		getNode: () => ({ name: 'Ayrshare', type: 'n8n-nodes-ayrshare.ayrshare', typeVersion: 1 }),
		getNodeParameter: (name: string, fallback?: unknown) => parameters[name] ?? fallback,
	} as unknown as IExecuteSingleFunctions;
}

// runs an operation's preSend steps on a request with this body
async function runPreSend(resource: string, op: string, body: IDataObject, url = '/') {
	const preSend = operation(resource, op).routing?.send?.preSend as PreSend[];
	let options = { url, method: 'POST', body } as IHttpRequestOptions;
	for (const step of preSend) options = await step.call(context(), options);
	return options.body as IDataObject;
}

const runPost = (body: IDataObject, additionalFields: IDataObject = {}) =>
	preparePostBody.call(context({ additionalFields }), { url: '/post', method: 'POST', body });

describe('new operations', () => {
	it.each([
		['post', 'setYouTubeWatermark', 'POST', '/post/youTubeWatermark'],
		['post', 'removeYouTubeWatermark', 'DELETE', '/post/youTubeWatermark'],
		['media', 'searchInstagramAudio', 'GET', '/media/instagram/audio/search'],
		['user', 'getBatch', 'GET', '/user/batch'],
		['user', 'getWhatsAppProfile', 'GET', '/user/details/whatsapp'],
		['user', 'updateGoogleBusinessProfile', 'PATCH', '/user/gbp'],
		['user', 'updateWhatsAppProfile', 'PATCH', '/user/whatsapp'],
		['feed', 'add', 'POST', '/feed'],
		['feed', 'getAll', 'GET', '/feed'],
		['feed', 'update', 'PUT', '/feed'],
		['feed', 'delete', 'DELETE', '/feed'],
	])('%s %s calls %s %s', (resource, op, method, url) => {
		expect(operation(resource, op).routing?.request).toEqual({ method, url });
	});

	it('puts the subreddit and audio ID in the path and checks the path', () => {
		for (const [resource, op, param] of [
			['validate', 'checkSubreddit', 'subreddit'],
			['media', 'getInstagramAudio', 'audioId'],
		]) {
			const routing = operation(resource, op).routing!;
			expect(routing.request?.url).toContain(`encodeURIComponent(String($parameter.${param}).trim())`);
			expect(routing.send?.preSend).toContain(validateRequestPath);
		}
	});

	it('sends the watermark image as the one-item mediaUrls list the API reads', () => {
		const image = fields('post', 'setYouTubeWatermark').find((f) => f.name === 'watermarkImageUrl')!;
		expect(image.routing?.send).toMatchObject({ type: 'body', property: 'mediaUrls' });
		expect(String(image.routing?.send?.value)).toContain('[String($value).trim()]');
	});

	it('requires the feed ID on update and delete, sent as id', () => {
		const feedId = fields('feed', 'delete').find((f) => f.name === 'feedId')!;
		expect(feedId.displayOptions?.show?.operation).toEqual(['delete', 'update']);
		expect(feedId).toMatchObject({ required: true, routing: { send: { type: 'body', property: 'id' } } });
	});

	it('sends business profile fields at the paths the API reads', () => {
		const gbp = fields('user', 'updateGoogleBusinessProfile')[0].options as INodeProperties[];
		const paths = Object.fromEntries(gbp.map((o) => [o.name, o.routing?.send?.property]));
		expect(paths).toMatchObject({
			primaryPhone: 'phoneNumbers.primaryPhone',
			additionalPhones: 'phoneNumbers.additionalPhones',
			description: 'profile.description',
			latitude: 'latlng.latitude',
			longitude: 'latlng.longitude',
		});
	});
});

describe('Post Create body', () => {
	describe('Post Text and Random Post Text', () => {
		const node = (parameters: INodeParameters) => ({
			id: '1',
			name: 'Ayrshare',
			type: 'n8n-nodes-ayrshare.ayrshare',
			typeVersion: 1,
			position: [0, 0] as [number, number],
			parameters: { resource: 'post', operation: 'create', platforms: ['bluesky'], ...parameters },
		});
		const missing = (parameters: INodeParameters) =>
			Object.keys(NodeHelpers.getNodeParametersIssues(props, node(parameters), null)?.parameters ?? {});
		const saved = (parameters: INodeParameters) =>
			NodeHelpers.getNodeParameters(props, node(parameters).parameters, true, false, node(parameters), null)!;

		it('needs text unless random text is on', () => {
			expect(missing({})).toEqual(['post']);
			expect(missing({ additionalFields: {} })).toEqual(['post']);
			expect(missing({ additionalFields: { randomPost: false } })).toEqual(['post']);
			expect(missing({ additionalFields: { randomMediaUrl: true } })).toEqual(['post']);
			expect(missing({ additionalFields: { randomPost: true } })).toEqual([]);
			expect(missing({ post: 'Hi' })).toEqual([]);
		});

		it('stays valid once saved with the empty default, and never drops text the user typed', () => {
			expect(missing(saved({ additionalFields: { randomPost: true } }))).toEqual([]);
			for (const randomPost of [true, false, '={{ $json.test }}'])
				expect(saved({ post: 'Hi', additionalFields: { randomPost } })).toHaveProperty('post', 'Hi');
		});

		it('sends typed text only while random text is off', () => {
			// n8n sends a field only when displayParameter says it is shown
			const sent = (randomPost: boolean) => {
				const n = node({ post: 'Hi', additionalFields: { randomPost } });
				return props
					.filter((p) => p.routing?.send && NodeHelpers.displayParameter(n.parameters, p, n, null))
					.map((p) => p.routing!.send!.property);
			};
			expect(sent(true)).toContain('platforms');
			expect(sent(true)).not.toContain('post');
			expect(sent(false)).toContain('post');
		});
	});

	it('sends YouTube and Reddit fields inside their options objects', () => {
		const options = fields('post', 'create').find((f) => f.name === 'additionalFields')!
			.options as INodeProperties[];
		const paths = Object.fromEntries(options.map((o) => [o.name, o.routing?.send?.property]));
		expect(paths).toMatchObject({
			youTubeTitle: 'youTubeOptions.title',
			youTubeVisibility: 'youTubeOptions.visibility',
			redditTitle: 'redditOptions.title',
			redditSubreddit: 'redditOptions.subreddit',
		});
		expect(operation('post', 'create').routing?.send?.preSend).toContain(preparePostBody);
	});

	it('merges Platform Options under the named fields, so the named fields win', async () => {
		const result = await runPost(
			{ post: 'Hi', platforms: ['youtube'], youTubeOptions: { title: 'Named' } },
			{
				platformOptions: JSON.stringify({
					post: 'from JSON',
					youTubeOptions: { title: 'JSON', tags: ['a'] },
					instagramOptions: { shareReelsFeed: false },
				}),
			},
		);
		expect(result.body).toEqual({
			post: 'Hi',
			platforms: ['youtube'],
			youTubeOptions: { title: 'Named', tags: ['a'] },
			instagramOptions: { shareReelsFeed: false },
		});
	});

	it('accepts Platform Options given as an object by an expression', async () => {
		const result = await runPost({ post: 'Hi', platforms: ['x'] }, { platformOptions: { firstComment: { comment: 'c' } } });
		expect((result.body as IDataObject).firstComment).toEqual({ comment: 'c' });
	});

	it('leaves the body alone when Platform Options is empty', async () => {
		for (const platformOptions of [undefined, '', '  ', '{}']) {
			const result = await runPost({ post: 'Hi', platforms: ['facebook'] }, { platformOptions });
			expect(result.body).toEqual({ post: 'Hi', platforms: ['facebook'] });
		}
	});

	it('rejects Platform Options that is not a JSON object', async () => {
		await expect(runPost({ post: 'Hi' }, { platformOptions: '{oops' })).rejects.toThrow('is not valid JSON');
		for (const platformOptions of ['[1]', '"text"', '3', 'null']) {
			await expect(runPost({ post: 'Hi' }, { platformOptions })).rejects.toThrow('must be a JSON object');
		}
	});

	it("can't change an object's prototype through Platform Options", async () => {
		const result = await runPost(
			{ post: 'Hi', platforms: ['facebook'] },
			{ platformOptions: '{"__proto__": {"polluted": true}, "faceBookOptions": {"constructor": {"prototype": {"x": 1}}}}' },
		);
		expect(({} as IDataObject).polluted).toBeUndefined();
		expect(Object.getPrototypeOf(result.body)).toBe(Object.prototype);
		expect(result.body).toEqual({ post: 'Hi', platforms: ['facebook'], faceBookOptions: {} });
	});

	it('stops a YouTube post without a title before it is sent', async () => {
		await expect(runPost({ post: 'Hi', platforms: ['facebook', 'youtube'] })).rejects.toThrow(
			'YouTube needs a video title',
		);
		await expect(
			runPost({ post: 'Hi', platforms: ['youtube'], youTubeOptions: { title: '   ' } }),
		).rejects.toThrow('YouTube needs a video title');
		// a top-level title counts, as it does in the API, when there are no youTubeOptions
		await expect(runPost({ post: 'Hi', platforms: ['youtube'], title: 'Top' })).resolves.toBeTruthy();
		await expect(
			runPost({ post: 'Hi', platforms: ['youtube'] }, { platformOptions: '{"youTubeOptions": {"title": "T"}}' }),
		).resolves.toBeTruthy();
	});

	it('stops a Reddit post without a title and subreddit before it is sent', async () => {
		for (const redditOptions of [undefined, { title: 'T' }, { subreddit: 'n8n' }, { title: ' ', subreddit: 'n8n' }]) {
			await expect(runPost({ post: 'Hi', platforms: ['reddit'], redditOptions })).rejects.toThrow(
				'Reddit needs a title and a subreddit',
			);
		}
		await expect(
			runPost({ post: 'Hi', platforms: ['reddit'], title: 'T', subreddit: 'n8n' }),
		).resolves.toBeTruthy();
	});

	it('removes a leading r/ from the subreddit', async () => {
		for (const subreddit of ['r/n8n', '/r/n8n', ' R/n8n ', 'n8n']) {
			const result = await runPost({ post: 'Hi', platforms: ['reddit'], redditOptions: { title: 'T', subreddit } });
			expect((result.body as IDataObject).redditOptions).toEqual({ title: 'T', subreddit: 'n8n' });
		}
	});

	it("doesn't check YouTube or Reddit fields when those networks aren't selected", async () => {
		await expect(runPost({ post: 'Hi', platforms: ['facebook', 'linkedin'] })).resolves.toBeTruthy();
	});

	// n8n saves Media URLs added and left empty as [[]] (one entry holding the
	// field's default), and the API rejects any empty list with error 164
	it('leaves out Media URLs that were added but left empty', async () => {
		for (const mediaUrls of [[[]], [], [[], []], undefined]) {
			const result = await runPost({ post: 'Hi', platforms: ['facebook'], mediaUrls });
			expect(result.body, JSON.stringify(mediaUrls)).toEqual({ post: 'Hi', platforms: ['facebook'] });
		}
	});

	// usually an expression that found no URL: posting without it would drop the media
	it('stops the post when a Media URLs entry is empty or not text', async () => {
		for (const [mediaUrls, problem] of [
			[[''], 'Media URLs entry 1 is empty'],
			[['https://example.com/a.png', '  '], 'Media URLs entry 2 is empty'],
			// counted as n8n shows the entries, so an untouched empty one still counts
			[[[], ''], 'Media URLs entry 2 is empty'],
			[[['https://example.com/a.png', '']], 'Media URLs entry 1 is empty'],
			['', 'Media URLs entry 1 is empty'],
			[null, 'Media URLs entry 1 is not text'],
			[[3], 'Media URLs entry 1 is not text'],
			[[{ url: 'https://example.com/a.png' }], 'Media URLs entry 1 is not text'],
		] as const) {
			await expect(
				runPost({ post: 'Hi', platforms: ['facebook'], mediaUrls: mediaUrls as IDataObject['mediaUrls'] }),
				JSON.stringify(mediaUrls),
			).rejects.toThrow(problem);
		}
	});

	it('names Platform Options when its mediaUrls has an empty or non-text entry', async () => {
		for (const [mediaUrls, problem] of [
			[[''], 'Platform Options (JSON) mediaUrls entry 1 is empty'],
			[null, 'Platform Options (JSON) mediaUrls entry 1 is not text'],
		] as const) {
			await expect(
				runPost({ post: 'Hi', platforms: ['facebook'] }, { platformOptions: JSON.stringify({ mediaUrls }) }),
			).rejects.toThrow(problem);
		}
	});

	it('drops Media URLs when Random Media is on, as the field says', async () => {
		const result = await runPost({ post: 'Hi', platforms: ['facebook'], randomMediaUrl: true, mediaUrls: [''] });
		expect(result.body).toEqual({ post: 'Hi', platforms: ['facebook'], randomMediaUrl: true });
		const fromJson = await runPost(
			{ post: 'Hi', platforms: ['facebook'], mediaUrls: [''] },
			{ platformOptions: '{"randomMediaUrl": true, "mediaUrls": [""]}' },
		);
		expect(fromJson.body).toEqual({ post: 'Hi', platforms: ['facebook'], randomMediaUrl: true });
		// a named Random Media turned off wins over the JSON's
		await expect(
			runPost(
				{ post: 'Hi', platforms: ['facebook'], randomMediaUrl: false, mediaUrls: [''] },
				{ platformOptions: '{"randomMediaUrl": true}' },
			),
		).rejects.toThrow('Media URLs entry 1 is empty');
		// so does a named Random Media that an expression left empty
		await expect(
			runPost(
				{ post: 'Hi', platforms: ['facebook'], randomMediaUrl: null, mediaUrls: [''] },
				{ platformOptions: '{"randomMediaUrl": true}' },
			),
		).rejects.toThrow('Media URLs entry 1 is empty');
	});

	it('sends Media URLs given per network in Platform Options as they are', async () => {
		const perNetwork = { default: ['https://example.com/a.png'], instagram: ['https://example.com/b.png'] };
		const result = await runPost(
			{ post: 'Hi', platforms: ['facebook'] },
			{ platformOptions: JSON.stringify({ mediaUrls: perNetwork }) },
		);
		expect((result.body as IDataObject).mediaUrls).toEqual(perNetwork);
	});

	it('sends only the Media URLs that are filled in, trimmed', async () => {
		const result = await runPost({
			post: 'Hi',
			platforms: ['facebook'],
			mediaUrls: [[], ' https://example.com/a.png ', ['https://example.com/b.png']],
		});
		expect((result.body as IDataObject).mediaUrls).toEqual([
			'https://example.com/a.png',
			'https://example.com/b.png',
		]);
		const single = await runPost({ post: 'Hi', platforms: ['facebook'], mediaUrls: ' https://example.com/a.png ' });
		expect((single.body as IDataObject).mediaUrls).toEqual(['https://example.com/a.png']);
	});

	it('keeps Media URLs from Platform Options when the Media URLs field is empty', async () => {
		const result = await runPost(
			{ post: 'Hi', platforms: ['facebook'], mediaUrls: [[]] },
			{ platformOptions: '{"mediaUrls": ["https://example.com/a.png"]}' },
		);
		expect((result.body as IDataObject).mediaUrls).toEqual(['https://example.com/a.png']);
		const empty = await runPost({ post: 'Hi', platforms: ['facebook'] }, { platformOptions: '{"mediaUrls": []}' });
		expect(empty.body).toEqual({ post: 'Hi', platforms: ['facebook'] });
	});
});

describe('Message Send media', () => {
	it('cleans Media URLs before the message is sent', async () => {
		const send = (mediaUrls: unknown) =>
			runPreSend('message', 'send', { message: 'Hi', recipientId: '1', mediaUrls }, '/messages/facebook');
		expect(await send([[]])).toEqual({ message: 'Hi', recipientId: '1' });
		expect((await send([' https://example.com/a.png '])).mediaUrls).toEqual(['https://example.com/a.png']);
		await expect(send([''])).rejects.toThrow('Media URLs entry 1 is empty');
		// /messages takes a list only, so an object is stopped too
		await expect(send({ facebook: ['https://example.com/a.png'] })).rejects.toThrow('Media URLs entry 1 is not text');
	});
});

describe('list fields added and left empty', () => {
	it('Auto-Schedule Set leaves out an empty Exclude Dates and stops on an empty entry', async () => {
		const set = (excludeDates: unknown) =>
			runPreSend('autoSchedule', 'set', { schedule: ['13:05Z'], excludeDates });
		expect(await set([[]])).toEqual({ schedule: ['13:05Z'] });
		expect((await set([' 2026-12-25 '])).excludeDates).toEqual(['2026-12-25']);
		await expect(set(['2026-12-25', ''])).rejects.toThrow('Exclude Dates entry 2 is empty');
	});

	it('Update Google Business Profile leaves out empty phones and labels, and the emptied phone numbers', async () => {
		const update = (body: IDataObject) => runPreSend('user', 'updateGoogleBusinessProfile', body);
		expect(
			await update({ title: 'Cafe', phoneNumbers: { additionalPhones: [[]] }, labels: [[]] }),
		).toEqual({ title: 'Cafe' });
		// the primary phone is kept
		expect(
			await update({ phoneNumbers: { primaryPhone: '+15550100', additionalPhones: [[]] } }),
		).toEqual({ phoneNumbers: { primaryPhone: '+15550100' } });
		expect(
			await update({ phoneNumbers: { additionalPhones: [' +15550101 '] }, labels: ['vip'] }),
		).toEqual({ phoneNumbers: { additionalPhones: ['+15550101'] }, labels: ['vip'] });
		await expect(update({ labels: [''] })).rejects.toThrow('Labels entry 1 is empty');
		// left with nothing to update, it stops before Google is asked for an empty change
		await expect(update({ phoneNumbers: { additionalPhones: [[]] }, labels: [[]] })).rejects.toMatchObject({
			message: 'Add at least one field to update',
			description: expect.stringContaining('Update Fields has nothing to send'),
		});
		await expect(update({ phoneNumbers: { additionalPhones: [3] } })).rejects.toThrow(
			'Additional Phones entry 1 is not text',
		);
	});

	it('Update WhatsApp Profile leaves out empty Websites and stops on an entry that is not text', async () => {
		const update = (websites: unknown) => runPreSend('user', 'updateWhatsAppProfile', { about: 'Hi', websites });
		expect(await update([[]])).toEqual({ about: 'Hi' });
		expect((await update(['https://example.com'])).websites).toEqual(['https://example.com']);
		await expect(update([{ url: 'https://example.com' }])).rejects.toThrow('Websites entry 1 is not text');
	});

	it('leaves a nested field alone when its parent is missing or not an object', () => {
		for (const body of [{ phoneNumbers: 'x' }, {}] as IDataObject[]) {
			const before = structuredClone(body);
			cleanTextList(context(), body, 'phoneNumbers.additionalPhones', { source: 'Additional Phones' });
			expect(body).toEqual(before);
		}
	});

	it('removes each object a deeper empty list leaves empty, and keeps the rest', () => {
		const body: IDataObject = { a: { b: { c: [[]] }, keep: 1 } };
		cleanTextList(context(), body, 'a.b.c', { source: 'C' });
		expect(body).toEqual({ a: { keep: 1 } });
	});
});

describe('JSON option helpers', () => {
	it('merges nested objects and replaces arrays and plain values', () => {
		expect(mergeObjects({ a: { b: 1, c: [1, 2] }, d: 1 }, { a: { c: [3] }, d: 2 })).toEqual({
			a: { b: 1, c: [3] },
			d: 2,
		});
	});
	it('does not change either input', () => {
		const base = { a: { b: 1 } };
		const override = { a: { c: 2 } };
		mergeObjects(base, override);
		expect(base).toEqual({ a: { b: 1 } });
		expect(override).toEqual({ a: { c: 2 } });
	});
	it('returns undefined for an empty field', () => {
		for (const value of [undefined, null, '', ' \n']) {
			expect(parseJsonObject(context(), value, 'Field')).toBeUndefined();
		}
	});
});

describe('RSS Feed linked account IDs', () => {
	const field = (op: string, collection: string) =>
		(fields('feed', op).find((f) => f.name === collection)!.options as INodeProperties[]).find(
			(o) => o.name === 'linkedAccountIds',
		)!;
	const send = (op: string, collection: string, body: IDataObject) =>
		(field(op, collection).routing!.send!.preSend![0] as PreSend).call(context(), {
			url: '/feed',
			method: 'POST',
			body,
		});

	it('is offered on Add and Update', () => {
		expect(field('add', 'additionalFields')).toBeDefined();
		expect(field('update', 'updateFields')).toBeDefined();
	});
	it('sends the JSON as an object', async () => {
		const result = await send('add', 'additionalFields', { url: 'u', linkedAccountIds: '{"facebook": "abc"}' });
		expect(result.body).toEqual({ url: 'u', linkedAccountIds: { facebook: 'abc' } });
	});
	it('leaves out an empty object', async () => {
		const result = await send('update', 'updateFields', { id: 'f', linkedAccountIds: '{}' });
		expect(result.body).toEqual({ id: 'f' });
	});
	it('rejects JSON that is not an object', async () => {
		await expect(send('add', 'additionalFields', { linkedAccountIds: '["facebook"]' })).rejects.toThrow(
			'must be a JSON object',
		);
	});
});

describe('Message', () => {
	const collection = (op: string) =>
		fields('message', op).find((f) => f.name === 'additionalFields')!.options as INodeProperties[];
	// what n8n shows for Send with these settings, and what it reports as missing
	const sendNode = (parameters: INodeParameters) => ({
		id: '1',
		name: 'Ayrshare',
		type: 'n8n-nodes-ayrshare.ayrshare',
		typeVersion: 1,
		position: [0, 0] as [number, number],
		parameters: { resource: 'message', operation: 'send', message: 'Hi', ...parameters },
	});
	const targets = (parameters: INodeParameters) => {
		const node = sendNode(parameters);
		return props
			.filter((p) => NodeHelpers.displayParameter(node.parameters, p, node, null))
			.map((p) => p.name)
			.filter((name) => name === 'recipientId' || name === 'conversationId');
	};
	const issues = (parameters: INodeParameters) =>
		NodeHelpers.getNodeParametersIssues(props, sendNode(parameters), null)?.parameters ?? {};

	it('sends text, media or both, and leaves empty text out', async () => {
		const run = (body: IDataObject) => runPreSend('message', 'send', body, '/messages/whatsapp');
		expect(await run({ recipientId: '1', message: 'Hi' })).toEqual({
			recipientId: '1',
			message: 'Hi',
		});
		for (const message of ['', '  ', undefined]) {
			expect(await run({ recipientId: '1', message, mediaUrls: ['https://a.b/c.png'] })).toEqual({
				recipientId: '1',
				mediaUrls: ['https://a.b/c.png'],
			});
		}
	});

	it('stops a send with neither text nor media, including an untouched Media URLs field', async () => {
		for (const mediaUrls of [undefined, [], [[]]]) {
			await expect(
				runPreSend(
					'message',
					'send',
					{ recipientId: '1', message: ' ', ...(mediaUrls && { mediaUrls }) } as IDataObject,
					'/messages/whatsapp',
				),
			).rejects.toThrow('Add a message or a media URL');
		}
	});

	it('keeps the text as it was typed', async () => {
		const body = await runPreSend(
			'message',
			'send',
			{ recipientId: '1', message: ' Hi\n' },
			'/messages/x',
		);
		expect(body.message).toBe(' Hi\n');
	});

	it('needs text on X, even with media', async () => {
		const body = () => ({ recipientId: '1', message: '', mediaUrls: ['https://a.b/c.png'] });
		await expect(runPreSend('message', 'send', body(), '/messages/twitter')).rejects.toThrow(
			'X/Twitter needs a message',
		);
		for (const network of ['facebook', 'instagram', 'whatsapp'])
			expect(await runPreSend('message', 'send', body(), `/messages/${network}`)).not.toHaveProperty('message');
	});

	const EXPRESSION = '={{ $json.network }}';

	it.each([
		['facebook', undefined, 'recipientId'], // as saved by 0.1.0, with no Send To
		['instagram', undefined, 'recipientId'],
		['whatsapp', undefined, 'recipientId'],
		['twitter', undefined, 'recipientId'],
		['twitter', 'recipient', 'recipientId'],
		['twitter', 'conversation', 'conversationId'],
		[EXPRESSION, undefined, 'recipientId'],
		[EXPRESSION, 'recipient', 'recipientId'],
		[EXPRESSION, 'conversation', 'conversationId'],
	])('Platform %s with Send To %s asks only for %s', (platform, sendTo, target) => {
		const parameters = { platform, ...(sendTo && { sendTo }) };
		expect(targets(parameters)).toEqual([target]);
		expect(Object.keys(issues(parameters))).toEqual([target]);
		expect(issues({ ...parameters, [target]: '1' })).toEqual({});
	});

	it('asks for the recipient again after switching from an X conversation to another network', () => {
		// n8n saves a node through getNodeParameters, which drops hidden fields
		const node = sendNode({ platform: 'facebook', sendTo: 'conversation', conversationId: 'c' });
		const saved = NodeHelpers.getNodeParameters(props, node.parameters, true, false, node, null)!;
		expect(saved).not.toHaveProperty('sendTo');
		expect(targets(saved)).toEqual(['recipientId']);
	});

	it('offers Send To only for X, and messages a person by default', () => {
		const sendTo = fields('message', 'send').find((f) => f.name === 'sendTo')!;
		expect(sendTo).toMatchObject({ default: 'recipient', displayOptions: { show: { platform: ['twitter'] } } });
	});

	it('sends a reaction in the shape the API reads, without message or media', () => {
		expect(operation('message', 'react').routing?.request).toEqual({
			method: 'POST',
			url: '/messages/whatsapp',
		});
		const react = fields('message', 'react');
		expect(react.map((f) => f.routing?.send?.property).filter(Boolean)).toEqual([
			'recipientId',
			'reaction.messageId',
			'reaction.emoji',
		]);
		const emoji = react.find((f) => f.name === 'emoji')!;
		expect(emoji.required).toBeUndefined(); // empty removes the reaction
		expect(collection('react').map((f) => f.name)).toEqual(['linkedAccountId']);
	});

	it.each([
		['getAll', 'query'],
		['send', 'body'],
		['react', 'body'],
		['updateStatus', 'body'],
	])('%s can name the linked account, in the %s', (op, type) => {
		const field = collection(op).find((f) => f.name === 'linkedAccountId')!;
		expect(field.routing?.send).toMatchObject({ type, property: 'linkedAccountId' });
	});

	it('filters Get Many with the names the API reads', () => {
		const sent = Object.fromEntries(
			collection('getAll').map((f) => [f.name, f.routing?.send?.property]),
		);
		expect(sent).toMatchObject({ direction: 'action', status: 'status' });
		const values = (name: string) =>
			(collection('getAll').find((f) => f.name === name)!.options as INodePropertyOptions[]).map(
				(o) => o.value,
			);
		expect(values('direction')).toEqual(['received', 'sent']);
		expect(values('status')).toEqual(['active', 'archived']);
	});
});
