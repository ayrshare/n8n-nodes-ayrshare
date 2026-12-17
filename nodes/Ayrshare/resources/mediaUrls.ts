import type { IDataObject, IExecuteSingleFunctions } from 'n8n-workflow';
import { cleanTextList, prepareTextLists } from './textList';

/**
 * Cleans the `mediaUrls` of a request body before it is sent, as cleanTextList
 * describes. The API rejects an empty Media URLs list with error 164, and an
 * entry an expression left empty would otherwise post without its media.
 * With `perNetwork`, an object, which /post reads as URLs per network, is sent
 * as it is; otherwise it is not text. `source` names where the value came
 * from, for the error.
 */
export function cleanMediaUrls(
	context: IExecuteSingleFunctions,
	body: IDataObject,
	{ source = 'Media URLs', perNetwork = false }: { source?: string; perNetwork?: boolean } = {},
): void {
	cleanTextList(context, body, 'mediaUrls', { source, perNetwork });
}

/** A preSend step that cleans the body's `mediaUrls`, as cleanMediaUrls describes. */
export const prepareMediaUrls = prepareTextLists({ mediaUrls: 'Media URLs' });
