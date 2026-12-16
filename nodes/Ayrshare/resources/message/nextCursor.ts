import { omitBlankQuery } from '../blankQuery';

/**
 * Leaves a blank Next Page Cursor out of the request and trims a filled one.
 *
 * A paging loop's first pass has no cursor yet, so an expression such as
 * `{{ $json.meta.pagination.next }}` is empty there. The API rejects an empty
 * `next` (error 101), so that request is sent as a first-page request instead.
 */
export const omitBlankNextCursor = omitBlankQuery('next');
