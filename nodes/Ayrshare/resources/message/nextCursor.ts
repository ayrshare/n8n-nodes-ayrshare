import type { IExecuteSingleFunctions, IHttpRequestOptions } from 'n8n-workflow';

/**
 * Leaves a blank Next Page Cursor out of the request and trims a filled one.
 *
 * A paging loop's first pass has no cursor yet, so an expression such as
 * `{{ $json.meta.pagination.next }}` is empty there. The API rejects an empty
 * `next` (error 101), so that request is sent as a first-page request instead.
 */
export async function omitBlankNextCursor(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const qs = requestOptions.qs;
	if (qs && 'next' in qs) {
		const next = qs.next === undefined || qs.next === null ? '' : String(qs.next).trim();
		if (next) {
			qs.next = next;
		} else {
			delete qs.next;
		}
	}
	return requestOptions;
}
