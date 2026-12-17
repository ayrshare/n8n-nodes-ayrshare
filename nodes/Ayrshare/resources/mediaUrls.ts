import {
	NodeOperationError,
	type IDataObject,
	type IExecuteSingleFunctions,
	type IHttpRequestOptions,
} from 'n8n-workflow';

/**
 * Cleans the `mediaUrls` of a request body before it is sent.
 *
 * n8n saves a Media URLs field that was added and left empty as `[[]]`: one
 * entry holding the field's default, an empty list. The API rejects that, and
 * any empty list, with error 164, so empty lists are removed and the field is
 * left out when nothing is left. A list that an expression puts inside one
 * entry is flattened.
 *
 * An entry that is empty or not text stops the request instead: it is usually
 * an expression that found no URL, and leaving it out would post without the
 * media the user meant to send. URLs are trimmed. An object, which /post reads
 * as URLs per network, is sent as it is.
 */
export function cleanMediaUrls(context: IExecuteSingleFunctions, body: IDataObject): void {
	if (!('mediaUrls' in body)) return;
	const value: unknown = body.mediaUrls;
	if (value === undefined) {
		delete body.mediaUrls;
		return;
	}
	if (typeof value === 'object' && value !== null && !Array.isArray(value)) return;

	const urls: string[] = [];
	// numbered as the field shows its entries, before a list inside one is flattened
	(Array.isArray(value) ? value : [value]).forEach((entry: unknown, index) => {
		const values: unknown[] = Array.isArray(entry) ? entry.flat(Infinity) : [entry];
		for (const item of values) {
			const url = typeof item === 'string' ? item.trim() : '';
			if (!url) {
				const problem = typeof item === 'string' ? 'is empty' : 'is not text';
				throw new NodeOperationError(context.getNode(), `Media URL ${index + 1} ${problem}`, {
					description:
						'Remove that entry from Media URLs, or check the expression that sets it. Nothing was sent.',
				});
			}
			urls.push(url);
		}
	});
	if (urls.length) body.mediaUrls = urls;
	else delete body.mediaUrls;
}

/** A preSend step that cleans the body's `mediaUrls`, as cleanMediaUrls describes. */
export async function prepareMediaUrls(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const body = requestOptions.body;
	if (typeof body === 'object' && body !== null && !Array.isArray(body)) {
		cleanMediaUrls(this, body as IDataObject);
	}
	return requestOptions;
}
