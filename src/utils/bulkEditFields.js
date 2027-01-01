/**
 * Which properties of a schema "Change a field" offers when a page declares
 * `bulkEdit: { fields: 'schema' }`: those whose one value can be set on many
 * rows at once with the form's own control.
 *
 * @license EUPL-1.2
 * @copyright 2027 Conduction B.V.
 */

/** Property types whose one value can be set on many rows with the form's own control. */
const SETTABLE_TYPES = ['string', 'number', 'integer', 'boolean']

/** String formats that identify one record or hold a file, never one value for many rows. */
const PER_ROW_FORMATS = ['uuid', 'uri', 'url', 'email', 'file', 'binary', 'password']

/**
 * The settable property keys of a schema, in its form order (unordered ones last).
 *
 * A property is offered when it holds a single plain value (string, number,
 * integer, boolean, or an enum of those), is not read-only, hidden from the
 * form or immutable, is not a relation, and has no per-row format.
 *
 * @param {object|null} schema A JSON Schema with `properties`
 * @return {Array<string>} The property keys
 */
export function settableSchemaFields(schema) {
	const properties = schema && isObject(schema.properties) ? schema.properties : {}
	return Object.entries(properties)
		.filter(([, property]) => isSettable(property))
		.map(([key, property], index) => ({ key, order: orderOf(property), index }))
		.sort((a, b) => (a.order - b.order) || (a.index - b.index))
		.map(({ key }) => key)
}

/**
 * Whether one property can take one value for every selected row.
 *
 * @param {object} property A JSON Schema property
 * @return {boolean} True when the property is offered
 */
function isSettable(property) {
	return isObject(property)
		&& property.readOnly !== true
		&& property.hideOnForm !== true
		&& property.immutable !== true
		&& !(property.$ref || property.relation || property.inversedBy)
		&& SETTABLE_TYPES.includes(valueType(property))
		&& !(typeof property.format === 'string' && PER_ROW_FORMATS.includes(property.format))
}

/**
 * The property's value type, the first non-null one of a type list.
 *
 * @param {object} property A JSON Schema property
 * @return {string|undefined} The type
 */
function valueType(property) {
	return Array.isArray(property.type) ? property.type.find((t) => t !== 'null') : property.type
}

/**
 * The property's form order, unordered ones last.
 *
 * @param {object} property A JSON Schema property
 * @return {number} The order
 */
function orderOf(property) {
	const order = Number(property.order)
	return property.order !== undefined && property.order !== null && Number.isFinite(order) ? order : Number.MAX_SAFE_INTEGER
}

/**
 * Whether a value is a non-null object.
 *
 * @param {unknown} value Any value
 * @return {boolean} True for an object or an array
 */
function isObject(value) {
	return Boolean(value) && typeof value === 'object'
}
