import {
	NodeOperationError,
	type IDataObject,
	type IExecuteSingleFunctions,
	type IHttpRequestOptions,
} from 'n8n-workflow';
import { isPlainObject } from './jsonOption';

/**
 * Cleans a list-of-text field of a request body before it is sent.
 *
 * n8n saves a list field that was added and left empty as `[[]]`: one entry
 * holding the field's default, an empty list. The API expects text entries
 * (for Media URLs it rejects `[[]]` with error 164), so empty lists are removed and the field is left out when nothing is left. A list
 * that an expression puts inside one entry is flattened, and text is trimmed.
 *
 * An entry that is empty or not text stops the request instead: it is usually
 * an expression that found nothing, and leaving it out would quietly send less
 * than the user meant to. An entry whose expression returns an empty list
 * can't be told apart from the untouched field, so it is left out like one.
 *
 * `path` names the field, with a dot for a field inside an object, such as
 * `phoneNumbers.additionalPhones`. An object that held only the field is left
 * out with it, so no empty object is sent. With `perNetwork`, an object value
 * is sent as it is. `source` names the field as the user sees it, for errors.
 */
export function cleanTextList(
	context: IExecuteSingleFunctions,
	body: IDataObject,
	path: string,
	{ source, perNetwork = false }: { source: string; perNetwork?: boolean },
): void {
	const keys = path.split('.');
	const parents: IDataObject[] = [body];
	for (const key of keys.slice(0, -1)) {
		const next: unknown = parents[parents.length - 1][key];
		if (!isPlainObject(next)) return;
		parents.push(next);
	}
	const key = keys[keys.length - 1];
	const parent = parents[parents.length - 1];
	if (!(key in parent)) return;
	const value: unknown = parent[key];
	if (perNetwork && isPlainObject(value)) return;

	const texts = value === undefined ? [] : textEntries(context, value, source);
	if (texts.length) {
		parent[key] = texts;
		return;
	}
	delete parent[key];
	// leave out each object the removal emptied, innermost first
	for (let i = parents.length - 1; i > 0 && Object.keys(parents[i]).length === 0; i--) {
		delete parents[i - 1][keys[i - 1]];
	}
}

function textEntries(context: IExecuteSingleFunctions, value: unknown, source: string): string[] {
	const texts: string[] = [];
	// numbered as the field shows its entries, before a list inside one is flattened
	(Array.isArray(value) ? value : [value]).forEach((entry: unknown, index) => {
		const values: unknown[] = Array.isArray(entry) ? entry.flat(Infinity) : [entry];
		for (const item of values) {
			const text = typeof item === 'string' ? item.trim() : '';
			if (!text) {
				const problem = typeof item === 'string' ? 'is empty' : 'is not text';
				throw new NodeOperationError(context.getNode(), `${source} entry ${index + 1} ${problem}`, {
					description: `Remove that entry from ${source}, or check the expression that sets it. Nothing was sent.`,
				});
			}
			texts.push(text);
		}
	});
	return texts;
}

/**
 * A preSend step that cleans the body's list fields, as cleanTextList
 * describes. `fields` maps each field's path to its name in the node.
 */
export function prepareTextLists(fields: Record<string, string>) {
	return async function (
		this: IExecuteSingleFunctions,
		requestOptions: IHttpRequestOptions,
	): Promise<IHttpRequestOptions> {
		const body = requestOptions.body;
		if (isPlainObject(body)) {
			for (const [path, source] of Object.entries(fields))
				cleanTextList(this, body, path, { source });
		}
		return requestOptions;
	};
}
