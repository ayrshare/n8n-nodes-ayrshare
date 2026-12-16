import {
	NodeOperationError,
	type DeclarativeRestApiSettings,
	type IDataObject,
	type IExecutePaginationFunctions,
	type IHttpRequestOptions,
	type IN8nHttpFullResponse,
	type INodeExecutionData,
	type INodeProperties,
	sleep,
} from 'n8n-workflow';
import { apiError } from './apiError';

/**
 * How a list operation's response holds its results and how it pages.
 *
 * A list operation's routing sets `send.paginate: true` and
 * `operations.pagination: paginateList(config)`, so n8n always calls the
 * pagination function, which splits the results and applies Return All and Limit.
 */
export interface ListConfig {
	/**
	 * Where the results are in the response body. A dot path such as `history`
	 * or `data.items`, or a function for bodies that hold more than one list.
	 * Omit it when the body is the list itself.
	 */
	results?: string | ((body: IDataObject) => unknown[]);
	/**
	 * The query parameter that sets the page size, and its largest and smallest
	 * values. The page size is set from Limit, or to `max` with Return All. Below
	 * `min`, `min` is sent and the extra results are dropped.
	 */
	pageSize?: { param: string; max: number; min?: number };
	/** The response's next-page cursor and the query parameter that sends it back. */
	cursor?: { param: string; next: (body: IDataObject) => unknown };
	/**
	 * For an endpoint that answers "nothing found" with an HTTP error: true
	 * when an error response only means there are no results.
	 */
	noResults?: (body: IDataObject) => boolean;
	/**
	 * The per-network errors of a response that can partly succeed, such as
	 * Comment Get Many's `errors` list. With results, each is output as an item
	 * too; with no results, the response is thrown as an error.
	 */
	errors?: (body: IDataObject) => IDataObject[];
}

type ResultOptions = DeclarativeRestApiSettings.ResultOptions;

const CREDENTIAL_TYPE = 'ayrshareApi';

/**
 * The longest single wait, and the most waiting in one run, when the API asks for
 * a pause. A longer pause than either allows is not waited at all: the node stops
 * rather than ask again before the time the API gave.
 */
const MAX_PAUSE_SECONDS = 60;
const MAX_TOTAL_PAUSE_SECONDS = 180;

/** Most times one page is read again after a pause, and most pages one run reads. */
const MAX_REREADS = 3;
const MAX_PAGES = 1000;

function isObject(value: unknown): value is IDataObject {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getPath(body: IDataObject, path: string): unknown {
	let value: unknown = body;
	for (const key of path.split('.')) {
		if (!isObject(value)) return undefined;
		value = value[key];
	}
	return value;
}

/** Wraps each result as an n8n item. A result that is not an object is put under `value`. */
function toItems(results: unknown[]): INodeExecutionData[] {
	return results.map((result) => ({
		json: isObject(result) ? result : { value: result as string },
	}));
}

/**
 * Returns the results of one response. A missing or empty list gives no
 * results, so an empty list makes no items and no error.
 */
export function extractResults(config: ListConfig, body: unknown): unknown[] {
	if (config.results === undefined) return Array.isArray(body) ? body : [];
	if (!isObject(body)) return [];
	const results =
		typeof config.results === 'function' ? config.results(body) : getPath(body, config.results);
	return Array.isArray(results) ? results : [];
}

/**
 * Seconds the API asks the caller to wait (`retryAfterSeconds`), at least 1 second,
 * so a zero can't repeat a request without end. Facebook and Instagram
 * history reads send it with `partial: true`, or with error code 444 when the
 * pause comes before any post is read.
 */
function pauseSeconds(body: unknown): number | undefined {
	if (!isObject(body) || typeof body.retryAfterSeconds !== 'number') return undefined;
	const seconds = body.retryAfterSeconds;
	return Number.isFinite(seconds) && seconds >= 0 ? Math.max(seconds, 1) : undefined;
}

/** True for an Ayrshare error object, or a body that holds one at its top level. */
function holdsApiError(body: unknown): boolean {
	if (!isObject(body)) return false;
	const isError = (value: unknown) => isObject(value) && value.status === 'error';
	return isError(body) || Object.values(body).some(isError);
}

function nextCursor(config: ListConfig, body: unknown): string | undefined {
	if (!config.cursor || !isObject(body)) return undefined;
	const next = config.cursor.next(body);
	if (next === undefined || next === null) return undefined;
	const text = String(next).trim();
	return text ? text : undefined;
}

/**
 * Returns the `pagination` function for a list operation. It requests pages
 * until it has Limit results, or with Return All until the API has no more
 * pages, and returns one item per result.
 *
 * It sends the request itself, rather than through `makeRoutingRequest`,
 * because n8n turns a JSON array into one item per element, which can't be
 * told apart from an object once a list has one element. It reads error
 * responses too, so an endpoint that answers "nothing found" with an HTTP
 * error (see `noResults`) gives no items. When the API asks for a pause
 * (`retryAfterSeconds`), it waits and goes on, for up to `MAX_TOTAL_PAUSE_SECONDS`
 * in all; after that it returns the results read so far. Any other error
 * response is thrown with the API's message, details and error code.
 *
 * The operation's preSend hooks, such as the path checks, have already run on
 * `requestData` before n8n calls this function, so they still apply here.
 */
export function paginateList(config: ListConfig) {
	return async function (
		this: IExecutePaginationFunctions,
		requestData: ResultOptions,
	): Promise<INodeExecutionData[]> {
		const returnAll = this.getNodeParameter('returnAll', false) as boolean;
		const limit = returnAll ? Infinity : Number(this.getNodeParameter('limit', 50));
		if (!(limit === Infinity || (Number.isInteger(limit) && limit >= 1))) {
			throw new NodeOperationError(this.getNode(), 'Limit must be a whole number of 1 or more');
		}
		const results: unknown[] = [];
		const seen = new Set<string>();
		let cursor: string | undefined;
		let waited = 0;
		let rereads = 0;
		let pages = 0;
		// failed networks of a partial response, output after the results and never
		// cut by Limit, so a failure is not hidden
		const errorItems: unknown[] = [];
		// a paused page waiting to be read again, kept in case its reread never comes
		let pending: unknown[] = [];
		let pendingErrors: unknown[] = [];
		// waits as the API asked, if the run's waiting time allows; false when it doesn't
		const pause = async (seconds: number): Promise<boolean> => {
			if (seconds > MAX_PAUSE_SECONDS || waited + seconds > MAX_TOTAL_PAUSE_SECONDS) return false;
			waited += seconds;
			await sleep(seconds * 1000);
			return true;
		};

		for (;;) {
			const qs: IDataObject = { ...(requestData.options.qs ?? {}) };
			if (config.pageSize) {
				const { param, max, min = 1 } = config.pageSize;
				qs[param] = Math.max(min, Math.min(max, limit - results.length));
			}
			if (config.cursor) {
				if (cursor) qs[config.cursor.param] = cursor;
				else delete qs[config.cursor.param];
			}
			const response = (await this.helpers.httpRequestWithAuthentication.call(
				this,
				CREDENTIAL_TYPE,
				{
					...requestData.options,
					qs,
					ignoreHttpStatusErrors: true,
					returnFullResponse: true,
				} as IHttpRequestOptions,
			)) as IN8nHttpFullResponse;
			const body: unknown = response.body;
			if (response.statusCode < 200 || response.statusCode >= 300) {
				if (isObject(body) && config.noResults?.(body)) break;
				// asked to pause before this page was read: wait, then send the same request
				const wait = pauseSeconds(body);
				if (wait !== undefined) {
					if (await pause(wait)) continue;
					results.push(...pending);
					errorItems.push(...pendingErrors);
					if (results.length) break;
				}
				throw await apiError(this, body, response.statusCode);
			}
			const failures = isObject(body) ? (config.errors?.(body) ?? []) : [];
			const found = extractResults(config, body);
			// an error sent with HTTP 2xx: nothing found, or a real error to throw. With
			// `status: "partial"` some networks worked, even if they had no results.
			// A body that is itself an error throws even when a list function, such as
			// Webhook List's one-object form, would keep it as a result.
			const partial = isObject(body) && body.status === 'partial';
			const failed = isObject(body) && body.status === 'error';
			if (failed || (!found.length && (holdsApiError(body) || (failures.length && !partial)))) {
				if (isObject(body) && config.noResults?.(body)) break;
				throw await apiError(this, body, response.statusCode);
			}
			const page = found;
			const next = nextCursor(config, body);
			// a paused read: `partial: true` with the time to wait
			const wait = isObject(body) && body.partial === true ? pauseSeconds(body) : undefined;

			// paused with no cursor: this page is incomplete, so read it again after the wait
			if (
				wait !== undefined &&
				next === undefined &&
				rereads < MAX_REREADS &&
				(await pause(wait))
			) {
				rereads++;
				pending = page;
				pendingErrors = failures;
				continue;
			}
			pending = [];
			pendingErrors = [];
			results.push(...page);
			errorItems.push(...failures);
			pages++;

			// a filtered page can be empty while the API still has more, so only the
			// cursor decides; a cursor already used or a page cap stops a bad cursor
			if (next === undefined || seen.has(next) || pages >= MAX_PAGES) break;
			if (results.length >= limit) break;
			seen.add(next);
			cursor = next;
			rereads = 0;

			// paused with a cursor to where it stopped: wait before reading on, or stop
			if (wait !== undefined && !(await pause(wait))) break;
		}

		return toItems([...results.slice(0, limit), ...errorItems]);
	};
}

/** The Return All and Limit fields of a list operation. */
export function returnAllFields(resource: string, operations: string[]): INodeProperties[] {
	return [
		{
			displayName: 'Return All',
			name: 'returnAll',
			type: 'boolean',
			default: false,
			description: 'Whether to return all results or only up to a given limit',
			displayOptions: {
				show: { resource: [resource], operation: operations },
			},
		},
		{
			displayName: 'Limit',
			name: 'limit',
			type: 'number',
			typeOptions: {
				minValue: 1,
			},
			default: 50,
			description: 'Max number of results to return',
			displayOptions: {
				show: { resource: [resource], operation: operations, returnAll: [false] },
			},
		},
	];
}

/**
 * Limit alone, for search operations that make one request: their API returns one
 * capped page, or has a daily call limit that paging would use up.
 */
export function limitField(
	resource: string,
	operations: string[],
	max: number,
	min = 1,
): INodeProperties {
	return {
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: {
			minValue: min,
			maxValue: max,
		},
		default: 50,
		description: 'Max number of results to return',
		displayOptions: {
			show: { resource: [resource], operation: operations },
		},
	};
}

/** The `meta.pagination.next` cursor most Ayrshare list endpoints return. */
export function metaPaginationNext(body: IDataObject): unknown {
	const pagination = getPath(body, 'meta.pagination');
	if (!isObject(pagination) || pagination.hasMore === false) return undefined;
	return pagination.next;
}

/**
 * Joins lists keyed by platform or action, such as `{facebook: [...], instagram: [...]}`,
 * into one list. Each object result gets the key it was under as `field`,
 * unless it already has that field.
 */
export function joinKeyedLists(field: string, skip: string[] = []) {
	return (body: IDataObject): unknown[] =>
		Object.entries(body).flatMap(([key, value]) => {
			if (!Array.isArray(value) || skip.includes(key)) return [];
			return value.map((result: unknown) =>
				isObject(result) ? { [field]: key, ...result } : result,
			);
		});
}

/** The first of `keys` that holds a list, for endpoints that key the list by platform. */
export function firstList(keys: string[]) {
	return (body: IDataObject): unknown[] => {
		for (const key of keys) {
			if (Array.isArray(body[key])) return body[key] as unknown[];
		}
		return [];
	};
}
