import { NodeOperationError, type IExecuteSingleFunctions, type IHttpRequestOptions } from 'n8n-workflow';

/**
 * Builds the URL expression for one path segment taken from a node parameter.
 *
 * The value is trimmed and URL-encoded, so a `/`, `?` or `#` inside an ID stays
 * in its own segment. It cannot reach another endpoint or add query parameters.
 */
export function pathParameter(name: string): string {
	return `{{encodeURIComponent(String($parameter.${name}).trim())}}`;
}

/**
 * Rejects a request whose path has an empty, `.` or `..` segment, before it is sent.
 *
 * Encoding does not change `.` or `..`, and the URL parser resolves them, as it
 * does `%2e`. An ID of `..` would turn `DELETE /comments/{id}` into
 * `DELETE /profiles`, which deletes the User Profile. An empty ID would send the
 * request to the parent path instead.
 */
export async function validateRequestPath(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const path = String(requestOptions.url ?? '').split(/[?#]/)[0];
	const segments = path.split('/').slice(1);
	const invalid = segments.some((segment) => {
		let decoded = segment;
		try {
			decoded = decodeURIComponent(segment);
		} catch {
			// a malformed escape is sent as is and the API rejects it
		}
		const value = decoded.trim();
		return value === '' || value === '.' || value === '..';
	});
	if (invalid) {
		throw new NodeOperationError(this.getNode(), 'An ID in this request is empty or not valid', {
			description: "IDs can't be empty, '.' or '..'. Check the ID fields of this operation.",
		});
	}
	return requestOptions;
}
