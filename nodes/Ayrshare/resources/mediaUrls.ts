import {
	NodeOperationError,
	type IDataObject,
	type IExecuteSingleFunctions,
	type IHttpRequestOptions,
} from 'n8n-workflow';
import { isPlainObject } from './jsonOption';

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
 * media the user meant to send. An entry whose expression returns an empty
 * list can't be told apart from the untouched field, so it is left out like
 * one. URLs are trimmed. With `perNetwork`, an object, which /post reads as
 * URLs per network, is sent as it is; otherwise it is not text. `source` names
 * where the value came from, for the error.
 */
export function cleanMediaUrls(
	context: IExecuteSingleFunctions,
	body: IDataObject,
	{ source = 'Media URLs', perNetwork = false }: { source?: string; perNetwork?: boolean } = {},
): void {
	if (!('mediaUrls' in body)) return;
	const value: unknown = body.mediaUrls;
	if (value === undefined) {
		delete body.mediaUrls;
		return;
	}
	if (perNetwork && isPlainObject(value)) return;

	const urls: string[] = [];
	// numbered as the field shows its entries, before a list inside one is flattened
	(Array.isArray(value) ? value : [value]).forEach((entry: unknown, index) => {
		const values: unknown[] = Array.isArray(entry) ? entry.flat(Infinity) : [entry];
		for (const item of values) {
			const url = typeof item === 'string' ? item.trim() : '';
			if (!url) {
				const problem = typeof item === 'string' ? 'is empty' : 'is not text';
				throw new NodeOperationError(context.getNode(), `${source} entry ${index + 1} ${problem}`, {
					description: `Remove that entry from ${source}, or check the expression that sets it. Nothing was sent.`,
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
	if (isPlainObject(body)) cleanMediaUrls(this, body);
	return requestOptions;
}
