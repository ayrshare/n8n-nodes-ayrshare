import { NodeOperationError, type IDataObject, type IExecuteSingleFunctions } from 'n8n-workflow';

// Keys that would reach an object's prototype if copied by assignment.
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/** True for an object that is not a list or null. */
export function isPlainObject(value: unknown): value is IDataObject {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Reads a JSON field that must hold an object. n8n gives a JSON field as a
 * string, or as an object when it is set with an expression. Returns
 * undefined when the field is empty.
 */
export function parseJsonObject(
	context: IExecuteSingleFunctions,
	value: unknown,
	fieldName: string,
): IDataObject | undefined {
	if (value === undefined || value === null) return undefined;
	let parsed: unknown = value;
	if (typeof value === 'string') {
		if (!value.trim()) return undefined;
		try {
			parsed = JSON.parse(value);
		} catch {
			throw new NodeOperationError(context.getNode(), `${fieldName} is not valid JSON`, {
				description: 'Enter a JSON object, for example {"instagramOptions": {"shareReelsFeed": false}}.',
			});
		}
	}
	if (!isPlainObject(parsed)) {
		throw new NodeOperationError(context.getNode(), `${fieldName} must be a JSON object`, {
			description: 'Wrap the options in curly braces, for example {"faceBookOptions": {"title": "My video"}}.',
		});
	}
	return parsed;
}

/**
 * Deep-merges `override` onto `base` and returns a new object. Values in
 * `override` win; nested objects are merged key by key. Prototype keys are
 * dropped so JSON from a workflow can't change an object's prototype.
 */
export function mergeObjects(base: IDataObject, override: IDataObject): IDataObject {
	const result: IDataObject = {};
	for (const source of [base, override]) {
		for (const [key, value] of Object.entries(source)) {
			if (UNSAFE_KEYS.has(key)) continue;
			const current = result[key];
			result[key] =
				isPlainObject(current) && isPlainObject(value)
					? mergeObjects(current, value)
					: isPlainObject(value)
						? mergeObjects({}, value)
						: value;
		}
	}
	return result;
}
