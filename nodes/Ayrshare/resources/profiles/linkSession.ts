import { NodeOperationError, type IExecuteSingleFunctions, type IHttpRequestOptions } from 'n8n-workflow';

/**
 * A link session ID is the 64-character lowercase hex digest the API returns
 * from Create Link Session. The API uses the same pattern.
 */
export const SESSION_ID_PATTERN = /^[0-9a-f]{64}$/;

/**
 * Rejects a Session ID that is not a link session ID, before the request is sent.
 *
 * This guards the request path, not only the input format. The ID goes into
 * `/profiles/link-sessions/{sessionId}`, and URL encoding does not change `.` or
 * `..`. A `..` would turn Revoke Link Session's DELETE into `DELETE /profiles`,
 * which deletes the target User Profile.
 */
export async function validateSessionId(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const raw = this.getNodeParameter('sessionId');
	const sessionId = typeof raw === 'string' ? raw.trim() : '';
	if (!SESSION_ID_PATTERN.test(sessionId)) {
		throw new NodeOperationError(this.getNode(), 'Session ID is not valid', {
			description:
				'Use the sessionId returned by Create Link Session: 64 characters, 0-9 and a-f.',
		});
	}
	return requestOptions;
}
