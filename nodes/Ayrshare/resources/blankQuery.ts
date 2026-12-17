import type { IExecuteSingleFunctions, IHttpRequestOptions } from 'n8n-workflow';

/** A declarative routing preSend function. */
export type PreSend = (
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
) => Promise<IHttpRequestOptions>;

/** True for undefined, null and text that is empty once trimmed. */
export function isBlank(value: unknown): boolean {
	return value === undefined || value === null || String(value).trim() === '';
}

/**
 * Returns a preSend that leaves a blank query parameter out of the request and
 * trims a filled one.
 *
 * n8n sends an empty field as `key=`. Some endpoints reject an empty value
 * (error 101) where they accept the parameter being left out.
 */
export function omitBlankQuery(key: string): PreSend {
	return async function (requestOptions) {
		const qs = requestOptions.qs;
		if (qs && key in qs) {
			if (isBlank(qs[key])) {
				delete qs[key];
			} else {
				qs[key] = String(qs[key]).trim();
			}
		}
		return requestOptions;
	};
}
