/**
 * Schema utility functions for auto-generating table columns, cell formatting,
 * form field definitions, and faceted filter definitions from OpenRegister
 * schema property definitions.
 *
 * @module utils/schema
 */

import { getCurrentUser } from '@nextcloud/auth'
import { fieldWithOptionsFrom, isOptionsFrom } from './optionsFrom.js'
import { propertyTitle } from './propertyTitle.js'
import { schemaRefSlug } from './schemaRefSlug.js'
import { userLocale } from './userLocale.js'
import { isLocallyDecidableVisibleWhen } from './visibleWhen.js'

/**
 * Default column widths per property type/format.
 */
const DEFAULT_WIDTHS = {
	boolean: '80px',
	integer: '100px',
	number: '100px',
	'string:uuid': '140px',
	'string:date-time': '180px',
	'string:email': '200px',
}

/**
 * Get default width for a property type + format combination.
 *
 * @param {string} type Property type
 * @param {string} [format] Property format
 * @return {string|undefined} CSS width or undefined
 */
function getDefaultWidth(type, format) {
	if (format) {
		return DEFAULT_WIDTHS[`${type}:${format}`]
	}
	return DEFAULT_WIDTHS[type]
}

/**
 * The language a caller passed for property names, as `propertyTitle` reads
 * it (`nl_BE` -> `nl-BE`); undefined (the reader's language) when none.
 *
 * @param {string} [language] The caller's language.
 * @return {string|undefined}
 */
function titleLanguage(language) {
	return typeof language === 'string' && language !== '' ? language.replace('_', '-') : undefined
}

/**
 * Generate CnDataTable column definitions from a schema's properties.
 *
 * Reads `schema.properties` and creates column objects sorted by the `order`
 * hint (if present) then alphabetically. Filters out properties marked
 * `visible: false`. Supports include/exclude lists and per-column overrides.
 *
 * @param {object} schema The schema object with a `properties` field
 * @param {object} [options] Configuration options
 * @param {string[]} [options.exclude] Property keys to exclude
 * @param {string[]} [options.include] Property keys to include (whitelist mode)
 * @param {object} [options.overrides] Per-key column overrides, e.g. `{ status: { width: '200px' } }`
 * @param {string} [options.language] The language whose `titles` entry names each column (e.g. `nl`, `nl_BE`); default the reader's Nextcloud language.
 * @param {(text: string) => string} [options.translate] Optional display-layer translation function applied to each column label. Schema property titles are authored in English as the canonical source; consumers pass their bound `t()` (via the injected `cnTranslate`) so the visible header follows the user's language. When omitted, the label is the English source string unchanged (pure, backward-compatible).
 * @return {Array<{key: string, label: string, sortable: boolean, type: string, format: string, width: string}>}
 */
export function columnsFromSchema(schema, options = {}) {
	const { exclude = [], include = null, overrides = {}, translate } = options
	const tr = typeof translate === 'function' ? translate : (text) => text
	const lang = titleLanguage(options.language)

	if (!schema || !schema.properties) {
		return []
	}

	const entries = Object.entries(schema.properties)
		.filter(([key, prop]) => {
			// Skip properties marked as not visible
			if (prop.visible === false) {
				return false
			}
			// Apply exclude list
			if (exclude.includes(key)) {
				return false
			}
			// Apply include whitelist
			if (include && !include.includes(key)) {
				return false
			}
			// Skip complex object types by default (they don't render well in tables)
			if (prop.type === 'object') {
				return false
			}
			return true
		})
		.sort(([keyA, propA], [keyB, propB]) => {
			// Sort by order hint first, then alphabetically
			const orderA = typeof propA.order === 'number' ? propA.order : Infinity
			const orderB = typeof propB.order === 'number' ? propB.order : Infinity
			if (orderA !== orderB) {
				return orderA - orderB
			}
			return keyA.localeCompare(keyB)
		})

	return entries.map(([key, prop]) => {
		const column = {
			key,
			label: tr(propertyTitle(prop, key, lang)),
			// The schema already explains what the property MEANS; carrying that
			// through as the header tooltip means a column like "Maturity" or a
			// computed score explains itself in place, instead of the description
			// living only in the schema editor where no reader of the table looks.
			description: prop.description ? tr(prop.description) : '',
			sortable: true,
			type: prop.type || 'string',
			format: prop.format || null,
		}

		// Apply default width
		const defaultWidth = getDefaultWidth(column.type, column.format)
		if (defaultWidth) {
			column.width = defaultWidth
		}

		// Store enum values for cell renderer
		if (prop.enum) {
			column.enum = prop.enum
		}

		// Store items type for arrays
		if (prop.items) {
			column.items = prop.items
		}

		// Apply per-column overrides
		if (overrides[key]) {
			Object.assign(column, overrides[key])
		}

		return column
	})
}

/**
 * Whether a numeric schema property holds a year: `format: 'year'` first, else a
 * key, name or title that ends in "year" or "jaar".
 *
 * @param {object} property The schema property definition
 * @return {boolean} True when the value should render without digit grouping
 */
function isYearProperty(property) {
	if (property.format === 'year') {
		return true
	}
	return [property.key, property.name, property.title]
		.some((label) => typeof label === 'string' && /(year|jaar)$/i.test(label.trim()))
}

/**
 * Format a cell value based on its schema property definition.
 *
 * Handles dates, booleans, arrays, numbers, UUIDs, emails, and markdown.
 * Returns a plain string suitable for display in a table cell.
 *
 * @param {unknown} value The raw value
 * @param {object} [property] The schema property definition `{ type, format, enum, items }`
 * @param {object} [options] Formatting options
 * @param {number} [options.truncate] Maximum string length before truncation
 * @return {string} Formatted display string
 */
export function formatValue(value, property = {}, options = {}) {
	const { truncate = 100 } = options

	// Null/undefined/empty
	if (value === null || value === undefined || value === '') {
		return '—'
	}

	const { type = 'string', format } = property

	// Boolean
	if (type === 'boolean' || typeof value === 'boolean') {
		return value ? '✓' : '—'
	}

	// Number/Integer
	if (type === 'integer' || type === 'number') {
		const num = Number(value)
		if (Number.isNaN(num)) {
			return String(value)
		}
		// A year reads as 2022, never as the grouped number 2,022 (#551).
		if (isYearProperty(property) && Number.isInteger(num)) {
			return String(num)
		}
		return num.toLocaleString(userLocale())
	}

	// Array
	if (type === 'array' || Array.isArray(value)) {
		if (!Array.isArray(value)) {
			return String(value)
		}
		if (value.length === 0) {
			return '—'
		}
		// Stringify each entry so an array of OBJECTS never collapses to the
		// useless "[object Object]" that `Array.prototype.join` produces — a
		// nested object renders as compact JSON instead (ADR-062: a value cell
		// must never show "[object Object]"). Rich array rendering (inline
		// tables / chips) lives in CnObjectDataWidget; this is the flat-string
		// fallback used by tables and truncated cells.
		const parts = value.map((v) => {
			if (v !== null && typeof v === 'object') {
				try {
					return JSON.stringify(v)
				} catch {
					return '[Object]'
				}
			}
			return String(v)
		})
		// For short arrays, join values
		if (parts.length <= 3) {
			return parts.join(', ')
		}
		return `${parts.slice(0, 3).join(', ')} +${parts.length - 3}`
	}

	// Object — render as JSON; tables truncate, multi-line value cells wrap with `<pre>`.
	if (type === 'object' || (typeof value === 'object' && value !== null)) {
		try {
			return truncateString(JSON.stringify(value, null, 2), truncate)
		} catch {
			return '[Object]'
		}
	}

	// String types
	const str = String(value)

	// Date-time
	if (format === 'date-time' || format === 'date') {
		try {
			const date = new Date(str)
			if (Number.isNaN(date.getTime())) {
				return str
			}
			if (format === 'date') {
				return date.toLocaleDateString(userLocale(), {
					day: '2-digit',
					month: '2-digit',
					year: 'numeric',
				})
			}
			return date.toLocaleDateString(userLocale(), {
				day: '2-digit',
				month: '2-digit',
				year: 'numeric',
			}) + ', ' + date.toLocaleTimeString(userLocale(), {
				hour: '2-digit',
				minute: '2-digit',
				second: '2-digit',
			})
		} catch {
			return str
		}
	}

	// UUID — truncate to first 8 chars
	if (format === 'uuid') {
		if (str.length > 8) {
			return str.substring(0, 8) + '...'
		}
		return str
	}

	// URI — show truncated
	if (format === 'uri' || format === 'url') {
		try {
			const url = new URL(str)
			return url.hostname + url.pathname.substring(0, 20)
		} catch {
			return truncateString(str, truncate)
		}
	}

	// Markdown — strip formatting
	if (format === 'markdown') {
		const stripped = str
			.replace(/#{1,6}\s+/g, '') // headings
			.replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, '$1') // bold/italic
			.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // links
			.replace(/`{1,3}[^`]*`{1,3}/g, '') // code
			.replace(/\n+/g, ' ') // newlines
			.trim()
		return truncateString(stripped, truncate)
	}

	// Email — display as-is (no truncation)
	if (format === 'email') {
		return str
	}

	// Plain string — truncate if needed
	return truncateString(str, truncate)
}

/**
 * Truncate a string to the given length, adding ellipsis if needed.
 *
 * @param {string} str The string to truncate
 * @param {number} maxLength Maximum length
 * @return {string} Truncated string
 */
function truncateString(str, maxLength) {
	if (str.length <= maxLength) {
		return str
	}
	return str.substring(0, maxLength) + '...'
}

/**
 * Resolve the form widget type for a JSON Schema property.
 *
 * Resolution priority (first match wins):
 * 1. Explicit `prop.widget` — pass-through custom widget name
 * 2. `prop.enum` → `'select'`
 * 3. OpenRegister object reference: `prop.$ref` (a string schema slug) →
 *    `'select'`; `array` + `items.$ref` → `'multiselect'`. The consuming
 *    surface (CnFormDialog) resolves the reference to a searchable dropdown
 *    of the referenced objects (label = human name, value = UUID).
 * 4. Nextcloud user reference: `referenceType: 'nextcloud-user'` (or
 *    `format: 'user'`/`'username'`/`'nc-user'`) → `'user'`; an array of such
 *    properties → `'user-multiselect'`. CnFormDialog resolves these to a
 *    searchable dropdown of real Nextcloud users (label = display name,
 *    value = UID). A Nextcloud group (`referenceType: 'nextcloud-group'` or
 *    `format: 'nc-group'`) → `'group'`, an array of groups →
 *    `'group-multiselect'`. `format: 'language'` → `'language'` and
 *    `format: 'timezone'` → `'timezone'` (both searchable code lists).
 * 5. Type-based: `boolean` → `'checkbox'`, `integer`/`number` → `'number'`,
 *    `array` + `items.enum` → `'multiselect'`, `array` → `'tags'`
 * 6. Format-based: `date-time` → `'datetime'`, `date` → `'date'`,
 *    `email` → `'email'`, `uri`/`url` → `'url'`,
 *    `markdown`/`textarea` → `'textarea'`
 * 7. Long text: `maxLength > 255` → `'textarea'`
 * 8. Fallback → `'text'`
 *
 * @param {object} prop The schema property definition (type, format, enum, widget, items, maxLength)
 * @return {string} Widget identifier: 'text'|'email'|'url'|'number'|'checkbox'|'select'|'multiselect'|'user'|'user-multiselect'|'tags'|'textarea'|'date'|'datetime' or a custom string
 */
/**
 * Normalise a JSON-Schema `$ref` value into an OpenRegister schema reference
 * identifier. OpenRegister authors a `$ref` as a schema *slug* (string) but
 * persists/serves it as the numeric schema *id* (e.g. `85`). Both forms are
 * valid object-reference targets (the objects API resolves either).
 *
 * The schema editor writes the JSON-Pointer form — `#/components/schemas/<slug>`
 * — so a `$ref` reaching here may be a pointer rather than a bare slug. Passing
 * the whole pointer through as the schema identifier made the object picker query
 * a schema literally named "#/components/schemas/cow", which matches nothing: the
 * dropdown rendered but came back empty. Take the tail after the last `/`, which
 * is what the editor itself does when it resolves a $ref back to a schema.
 *
 * A `$ref` is authored as the schema's PascalCase (or spaced) *title*, not
 * its slug (`ReportPeriod`, not `report-period`); the objects API 404s on
 * the title for any multi-word schema (defect 7, learniq round 1). Routing
 * the tail through {@link schemaRefSlug} fixes that once here, for every
 * consumer of `reference.schema` built below.
 *
 * @param {unknown} ref A `$ref` value (`prop.$ref` or `prop.items.$ref`).
 * @return {string|number|null} The reference identifier, or null.
 */
export function normalizeRef(ref) {
	if (typeof ref === 'string' && ref !== '') {
		const tail = ref.includes('/') ? ref.substring(ref.lastIndexOf('/') + 1) : ref
		if (tail === '') {
			return null
		}
		const slug = schemaRefSlug(tail)
		return slug !== '' ? slug : null
	}
	if (typeof ref === 'number' && !Number.isNaN(ref)) {
		return ref
	}
	return null
}

/**
 * Whether a (single-value) schema property represents a Nextcloud user.
 *
 * A property is a user field when it declares `referenceType: 'nextcloud-user'`
 * (preferred) OR `format: 'user'` / `format: 'username'`. The consuming surface
 * (CnFormDialog) renders such a property as a searchable dropdown of real
 * Nextcloud users (label = display name, value = UID) instead of a free-text box.
 *
 * @param {object} prop A schema property definition (or `items` for an array).
 * @return {boolean} True when the property marks a Nextcloud user.
 */
function isUserProp(prop) {
	if (!prop || typeof prop !== 'object') {
		return false
	}
	if (prop.referenceType === 'nextcloud-user' || prop.widget === 'user') {
		return true
	}
	const format = prop.format || ''
	return format === 'user' || format === 'username' || format === 'nc-user'
}

/**
 * Whether a (single-value) schema property represents a Nextcloud group.
 *
 * A property is a group field when it declares `referenceType: 'nextcloud-group'`
 * or `format: 'nc-group'`. CnFormDialog renders it as a searchable dropdown of
 * Nextcloud groups (label = display name, value = group id).
 *
 * @spec openspec/specs/schema-utilities/spec.md
 * @param {object} prop A schema property definition (or `items` for an array).
 * @return {boolean} True when the property marks a Nextcloud group.
 */
export function isGroupProp(prop) {
	if (!prop || typeof prop !== 'object') {
		return false
	}
	return prop.referenceType === 'nextcloud-group' || prop.format === 'nc-group' || prop.widget === 'group'
}

/**
 * Make a manifest field override that names a picker widget behave exactly
 * like the schema format that triggers it.
 *
 * OpenRegister refuses formats it does not know (`nc-group`, `language`,
 * `timezone`) at import, so an app cannot always put them in its schema. It
 * declares `fieldOverrides.<key>.widget: 'group' | 'language' | 'timezone'`
 * (or `'user'`) instead. The widget alone is not enough for the user and
 * group pickers, which CnFormDialog recognises by `userPicker` /
 * `groupPicker`, so set those here. An override may also carry its own
 * `x-default` (`current-language`, `current-timezone`), which becomes the
 * field's `defaultToken` just as the schema key does.
 *
 * Mutates `field` in place.
 *
 * @spec openspec/specs/schema-utilities/spec.md
 * @param {object} field The field descriptor, overrides already merged in.
 * @param {object} override The raw override for this key.
 * @return {void}
 */
function applyPickerOverride(field, override) {
	if (!override || typeof override !== 'object') {
		return
	}
	const widget = override.widget
	if (widget === 'group' || widget === 'group-multiselect') {
		field.groupPicker = { multiple: widget === 'group-multiselect' }
		field.userPicker = null
	} else if (widget === 'user' || widget === 'user-multiselect') {
		field.userPicker = { multiple: widget === 'user-multiselect' }
		field.groupPicker = null
	}
	if (typeof override['x-default'] === 'string' && override['x-default'] !== '') {
		field.defaultToken = override['x-default']
	}
}

/**
 * The properties a dotted key names inside an object property (`handling.teams`
 * is `teams` in `properties.handling.properties`), so a form can show one key
 * of an object without the whole object. Keys that name no such property are
 * left out.
 *
 * @spec openspec/specs/form-dialog/spec.md#requirement-a-field-can-edit-one-key-inside-an-object-property
 * @param {object} schema The schema.
 * @param {Array<string>} keys Candidate keys (override and include keys).
 * @return {{entries: Array<[string, object]>, required: Array<string>}} The nested properties by dotted key, and those the parent requires.
 */
function dottedPropertyEntries(schema, keys) {
	const entries = []
	const required = []
	const seen = new Set()
	for (const key of keys) {
		if (typeof key !== 'string' || !key.includes('.') || seen.has(key)) {
			continue
		}
		seen.add(key)
		const parts = key.split('.')
		let parent = schema
		let prop = null
		for (const part of parts) {
			prop = parent && parent.properties && typeof parent.properties === 'object' ? parent.properties[part] : null
			if (!prop || typeof prop !== 'object') {
				prop = null
				break
			}
			if (part !== parts[parts.length - 1]) {
				parent = prop
			}
		}
		if (prop) {
			entries.push([key, prop])
			if (Array.isArray(parent.required) && parent.required.includes(parts[parts.length - 1])) {
				required.push(key)
			}
		}
	}
	return { entries, required }
}

/**
 * Read a property's `x-options-from` declaration, on the property or on its
 * `items`.
 *
 * @spec openspec/specs/form-dialog/spec.md#requirement-a-select-field-can-read-its-options-from-a-source
 * @param {object} prop The schema property definition.
 * @return {object|null} The declaration, or null when absent or unusable.
 */
function optionsFromOf(prop) {
	const decl = prop && (prop['x-options-from'] || (prop.items && prop.items['x-options-from']))
	return isOptionsFrom(decl) ? decl : null
}

/**
 * Read a property's `x-openregister-property-source` declaration.
 *
 * @spec openspec/changes/archive/2026-12-05-form-field-property-source/tasks.md#task-1
 * @param {object} prop The schema property definition.
 * @return {{provider: string, mode: string, config: object}|null} The declaration, or null when absent or without a provider.
 */
function propertySourceOf(prop) {
	const decl = prop && prop['x-openregister-property-source']
	if (!decl || typeof decl !== 'object' || typeof decl.provider !== 'string' || decl.provider === '') {
		return null
	}
	return {
		provider: decl.provider,
		mode: decl.mode === 'default' ? 'default' : 'live',
		config: (decl.config && typeof decl.config === 'object') ? decl.config : {},
	}
}

/**
 * The concept-scheme binding of a property, alone or as the items of an array.
 *
 * Two spellings, read by OpenRegister alike: `conceptScheme` (a string) and
 * `x-openregister-concepts` (an object with `scheme`, `store`, `contextProperty`).
 *
 * @param {object} prop The schema property definition.
 * @return {{multiple: boolean, store: string, contextProperty: string|null}|null} The binding, or null when the property is not bound.
 */
function codedBindingOf(prop) {
	const read = (p) => {
		if (!p || typeof p !== 'object') {
			return null
		}
		const ann = p['x-openregister-concepts']
		if (ann && typeof ann === 'object' && ann.scheme) {
			return { store: typeof ann.store === 'string' && ann.store !== '' ? ann.store : 'uri', contextProperty: typeof ann.contextProperty === 'string' && ann.contextProperty !== '' ? ann.contextProperty : null }
		}
		if (typeof p.conceptScheme === 'string' && p.conceptScheme !== '') {
			return { store: 'uri', contextProperty: null }
		}
		return null
	}
	if (prop && prop.type === 'array') {
		const binding = read(prop.items) || read(prop)
		return binding ? { ...binding, multiple: true } : null
	}
	const binding = read(prop)
	return binding ? { ...binding, multiple: false } : null
}

/**
 * Whether a schema property holds a file (`type: "file"`) or several
 * (an array whose items are files).
 *
 * @param {object} prop The schema property definition.
 * @return {boolean} True for a file or array-of-files property.
 */
function isFileProperty(prop) {
	return prop.type === 'file' || (prop.type === 'array' && !!prop.items && prop.items.type === 'file')
}

/**
 * The file field's own settings, from the property (or its items): the
 * accepted types, the size limit, whether it takes several and the camera
 * hint (`capture` or `x-capture`).
 *
 * @param {object} prop The schema property definition.
 * @return {{accept: string, maxSize: number|undefined, multiple: boolean, capture: string}} The settings.
 */
function fileSettings(prop) {
	const source = prop.type === 'array' && prop.items ? prop.items : prop
	const allowed = prop.allowedTypes || source.allowedTypes
	const accept = Array.isArray(allowed) ? allowed.join(',') : (typeof prop.accept === 'string' ? prop.accept : '')
	const maxSize = Number(prop.maxSize ?? source.maxSize)
	return {
		accept,
		maxSize: Number.isFinite(maxSize) && maxSize > 0 ? maxSize : undefined,
		multiple: prop.type === 'array',
		capture: captureHint(prop.capture ?? prop['x-capture']),
	}
}

/**
 * A file property's camera hint: `environment` or `user`, else none.
 *
 * Read from `capture` or the vendor key `x-capture`. OpenRegister refuses
 * property keys outside its vocabulary (and then skips the whole schema), so
 * a schema stored there declares the hint as `x-capture`.
 *
 * @param {string|undefined} value The declared hint.
 * @return {string} The hint, or ''.
 */
function captureHint(value) {
	return value === 'environment' || value === 'user' ? value : ''
}

/**
 * @spec openspec/specs/schema-utilities/spec.md
 * @param {object} prop The schema property definition.
 * @return {string} The widget identifier (see the block above).
 */
function resolveWidget(prop) {
	// Explicit widget hint takes priority
	if (prop.widget) {
		return prop.widget
	}

	// A file property, or an array of files, is the file field.
	if (isFileProperty(prop)) {
		return 'file'
	}

	// Registry-backed property (x-openregister-property-source) → type-ahead
	if (propertySourceOf(prop)) {
		return 'property-source'
	}

	// Array of objects edited as a table (opt-in; the default is unchanged)
	if (prop['x-widget'] === 'sub-objects' && prop.type === 'array' && prop.items && prop.items.type === 'object') {
		return 'sub-objects'
	}

	// Bound to an OpenRegister concept scheme: a select over the options
	// OpenRegister serves (a multiselect for an array).
	{
		const coded = codedBindingOf(prop)
		if (coded) {
			return coded.multiple ? 'multiselect' : 'select'
		}
	}

	// Editable table of another schema's records: an array of references whose
	// property carries `inversedBy` (the child's property pointing back).
	if (prop.type === 'array' && prop.items && normalizeRef(prop.items.$ref) !== null && typeof prop.inversedBy === 'string' && prop.inversedBy !== '') {
		return 'child-records'
	}

	// ISO 8601 duration → number and unit
	if ((prop.type || 'string') === 'string' && prop.format === 'duration' && !prop.enum) {
		return 'duration'
	}

	// Enum → select
	if (prop.enum) {
		return 'select'
	}

	const type = prop.type || 'string'
	const format = prop.format || ''

	// OpenRegister object reference (`$ref` is a schema slug or numeric id) →
	// a searchable dropdown of the referenced objects. An array of
	// references (`items.$ref`) → a multi-select. Checked before the
	// plain type/format fallback so a `{ type: 'string', format: 'uuid',
	// $ref: '<slug-or-id>' }` property renders as a dropdown, not a UUID box.
	if (normalizeRef(prop.$ref) !== null) {
		return 'select'
	}
	if (type === 'array' && prop.items && normalizeRef(prop.items.$ref) !== null) {
		return 'multiselect'
	}

	// Nextcloud user reference (referenceType 'nextcloud-user' or
	// format 'user'/'username'): a searchable dropdown of real Nextcloud
	// users (label = display name, value = UID). An array of users is a
	// multi-select. Checked before the plain type/format fallback so a
	// user-marked property renders as a picker, not a free-text box.
	if (isUserProp(prop)) {
		return 'user'
	}
	if (type === 'array' && isUserProp(prop.items)) {
		return 'user-multiselect'
	}

	// Nextcloud group (`format: 'nc-group'` / `referenceType: 'nextcloud-group'`):
	// a searchable dropdown of groups storing the group id.
	if (isGroupProp(prop)) {
		return 'group'
	}
	if (type === 'array' && isGroupProp(prop.items)) {
		return 'group-multiselect'
	}

	// Language and time zone codes: a searchable list instead of a free-text
	// box, so a person picks "Dutch" and the record stores `nl`.
	if (type === 'string' && format === 'language') {
		return 'language'
	}
	if (type === 'string' && format === 'timezone') {
		return 'timezone'
	}

	// Boolean → switch/checkbox
	if (type === 'boolean') {
		return 'checkbox'
	}

	// Number types
	if (type === 'integer' || type === 'number') {
		return 'number'
	}

	// Array types
	if (type === 'array') {
		if (prop.items && prop.items.enum) {
			return 'multiselect'
		}
		return 'tags'
	}

	// Format-based widgets
	if (format === 'date-time') {
		return 'datetime'
	}
	if (format === 'date') {
		return 'date'
	}
	if (format === 'email') {
		return 'email'
	}
	if (format === 'uri' || format === 'url') {
		return 'url'
	}
	if (format === 'markdown' || format === 'textarea') {
		return 'textarea'
	}

	// Long text → textarea
	if (prop.maxLength && prop.maxLength > 255) {
		return 'textarea'
	}

	return 'text'
}

/**
 * Longest description rendered inline as helper text. Beyond this a field's
 * description is split — a short lead-in stays under the input, the full text
 * moves behind the info popover — because some schema properties document a
 * whole adapter dispatch table and would otherwise dwarf the field itself.
 */
const DESCRIPTION_INLINE_MAX = 120

/** Tokens ending in a period that do not end a sentence. */
const NON_TERMINAL_ABBREVIATIONS = ['e.g', 'i.e', 'etc', 'vs', 'cf', 'incl', 'approx', 'resp', 'no', 'art', 'nr', 'bijv', 'o.a', 'i.v.m', 'm.b.t', 'ca', 'zgn']

/**
 * The first sentence of `text`, or '' when it has no sentence boundary.
 *
 * @param {string} text The text to scan.
 * @return {string} The first sentence including its terminator.
 * @spec openspec/specs/inline-help-first-sentence/spec.md#requirement-an-abbreviation-does-not-end-the-inline-helps-first-sentence
 */
function firstSentenceOf(text) {
	const boundary = /[.!?](?=\s|$)/g
	let match
	while ((match = boundary.exec(text)) !== null) {
		// An opening bracket or quote is not part of the word: "(art. 15)".
		const lastWord = text.slice(0, match.index).split(/\s+/).pop().toLowerCase().replace(/^[([{'"‘“]+/, '')
		// "e.g.", "art." and single-letter initials carry a period mid-sentence.
		if (NON_TERMINAL_ABBREVIATIONS.includes(lastWord) || /^[a-z]$/i.test(lastWord)) {
			continue
		}
		return text.slice(0, match.index + 1)
	}
	return ''
}

/**
 * Truncate to `max` characters on a word boundary, with an ellipsis.
 *
 * @param {string} text The text to clamp.
 * @param {number} max The maximum length before the ellipsis.
 * @return {string} The clamped text.
 */
function clampToWord(text, max) {
	const cut = text.slice(0, max)
	const lastSpace = cut.lastIndexOf(' ')
	// Only honour the word boundary when it isn't hacking off most of the clamp.
	return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`
}

/**
 * Split a description into the part rendered inline and the full text.
 *
 * Short descriptions (the overwhelming majority — "Human-readable name") pass
 * through untouched with no long form. Longer ones yield their first sentence
 * as `short` when that alone fits, else a word-clamped prefix, and the whole
 * original as `long` for the caller to put behind an info affordance.
 *
 * @param {string} text The raw description.
 * @param {number} [max] Longest text kept inline.
 * @return {{short: string, long: string}} The inline text and the full text ('' when nothing was split off).
 */
export function splitDescription(text, max = DESCRIPTION_INLINE_MAX) {
	const full = typeof text === 'string' ? text.trim() : ''
	if (!full || full.length <= max) {
		return { short: full, long: '' }
	}

	const sentence = firstSentenceOf(full)
	return {
		short: sentence && sentence.length <= max ? sentence : clampToWord(full, max),
		long: full,
	}
}

/**
 * Property names that carry the tenant a record belongs to, compared after
 * lower-casing and dropping `_` / `-`, so `tenant_id`, `tenantId` and
 * `tenant-id` all match.
 *
 * @type {Set<string>}
 */
const TENANT_PROPERTY_NAMES = new Set(['tenant', 'tenantid', 'tenantuuid'])

/**
 * Whether a schema property holds the tenant a record belongs to.
 *
 * Tenant is set by the platform, never by the person filling in a form, so
 * a create form must not ask for it. OpenRegister marks no such property
 * itself: learniq's work group ships `tenant_id` as a plain required string
 * with no format, no `readOnly` and no flag, which is why the create dialog
 * showed a required "Tenant *" box. So the test reads the property's
 * semantics in this order:
 *
 * 1. An explicit opt-out, `x-openregister-tenant: false`, keeps it a normal field.
 * 2. An explicit marker makes it a tenant field whatever it is called:
 *    `x-openregister-tenant: true`, `x-platform-managed: true`,
 *    `x-managed-by: 'platform'`, `format: 'tenant'` or `referenceType: 'tenant'`.
 * 3. Otherwise its name decides: `tenant`, `tenant_id` / `tenantId` or `tenant_uuid`.
 *
 * `organisation` is deliberately NOT matched by name: plenty of schemas let a
 * person pick an organisation (a contact's employer, a supplier), and hiding
 * that would take a real question away. A schema whose `organisation`
 * property is the tenant says so with one of the markers above.
 *
 * @param {string} key The property key.
 * @param {object} prop The property definition.
 * @return {boolean} True when the property is platform-managed tenancy.
 */
export function isTenantProperty(key, prop) {
	const p = (prop && typeof prop === 'object') ? prop : {}
	if (p['x-openregister-tenant'] === false) {
		return false
	}
	if (p['x-openregister-tenant'] === true
		|| p['x-platform-managed'] === true
		|| p['x-managed-by'] === 'platform'
		|| p.format === 'tenant'
		|| p.referenceType === 'tenant') {
		return true
	}
	const name = typeof key === 'string' ? key.toLowerCase().replace(/[-_]/g, '') : ''
	return TENANT_PROPERTY_NAMES.has(name)
}

const warnedHelp = new Set()

/**
 * Read a property's `x-help`: a string, or a map of language codes to strings.
 * Anything else is ignored with one warning naming the property.
 *
 * @param {string} key The property key (named in the warning).
 * @param {unknown} value The raw `x-help` value.
 * @param {string} language The user's language, e.g. `nl` or `en_GB`.
 * @param {(text: string) => string} tr Display-layer translation, applied to a plain string only.
 * @return {string} The explanation, or ''.
 */
function readHelp(key, value, language, tr) {
	if (value === undefined || value === null) {
		return ''
	}
	if (typeof value === 'string') {
		return value.trim() !== '' ? tr(value.trim()) : ''
	}
	if (typeof value === 'object' && !Array.isArray(value)) {
		const usable = Object.entries(value).filter(([, text]) => typeof text === 'string' && text.trim() !== '')
		const byCode = new Map(usable.map(([code, text]) => [code.toLowerCase().replace('_', '-'), text.trim()]))
		const wanted = String(language || '').toLowerCase().replace('_', '-')
		return byCode.get(wanted) || byCode.get(wanted.split('-')[0]) || byCode.get('en') || (usable[0] ? usable[0][1].trim() : '')
	}
	if (!warnedHelp.has(key)) {
		warnedHelp.add(key)
		// eslint-disable-next-line no-console
		console.warn(`[fieldsFromSchema] "x-help" on "${key}" must be a string or a map of language codes to strings; ignored.`)
	}
	return ''
}

/**
 * Whether the signed-in Nextcloud user is an instance administrator.
 *
 * @return {boolean} False when nobody is signed in or the user is unknown.
 */
function viewerIsAdmin() {
	try {
		return getCurrentUser()?.isAdmin === true
	} catch {
		return false
	}
}

/**
 * Read one condition annotation from a schema property, keeping it only when
 * the form can decide it locally. A schema is data: a condition that names an
 * `endpoint` or a `source` would make the form call a URL the schema chose,
 * so it is dropped with a warning.
 *
 * @param {unknown} cond The annotation value.
 * @param {string} key The property key, for the warning.
 * @param {string} annotation The annotation name, for the warning.
 * @return {object|null} The condition, or null.
 * @spec openspec/specs/dialog-system/spec.md#requirement-a-property-shows-or-hides-itself-by-another-fields-value
 */
function localSchemaCondition(cond, key, annotation) {
	if (!cond || typeof cond !== 'object' || Array.isArray(cond)) {
		return null
	}
	if (!isLocallyDecidableVisibleWhen(cond)) {
		// eslint-disable-next-line no-console -- schema-authoring mistake surfaced to the developer console
		console.warn(`fieldsFromSchema: "${key}" ${annotation} names an endpoint or a source; a schema condition is local only, so it is ignored`)
		return null
	}
	return cond
}

/**
 * The `visibleWhen` / `requiredWhen` a property's annotations give its field
 * (`x-openregister-visible-when`, `x-openregister-required-when`). Keys are
 * only present when the property declares them.
 *
 * @param {object} prop The schema property.
 * @param {string} key The property key.
 * @return {{visibleWhen?: object, requiredWhen?: object}} The conditions.
 * @spec openspec/specs/dialog-system/spec.md#requirement-a-property-is-required-by-another-fields-value
 */
function schemaConditionsOf(prop, key) {
	const out = {}
	const visibleWhen = localSchemaCondition(prop['x-openregister-visible-when'], key, 'x-openregister-visible-when')
	if (visibleWhen) {
		out.visibleWhen = visibleWhen
	}
	const requiredWhen = localSchemaCondition(prop['x-openregister-required-when'], key, 'x-openregister-required-when')
	if (requiredWhen) {
		out.requiredWhen = requiredWhen
	}
	return out
}

/**
 * Generate form field definitions from a schema's properties.
 *
 * Reads `schema.properties` and creates field descriptor objects suitable
 * for auto-generating form UIs. Follows the same pattern as
 * `columnsFromSchema()` — filters, sorts, and supports overrides. A property
 * flagged `x-openregister-inverse: true` (a back-reference OpenRegister derives
 * from another table's foreign key) is left out unless `include` names it or
 * `overrides[key].hidden === false`.
 *
 * @param {object} schema The schema object with a `properties` field
 * @param {object} [options] Configuration options
 * @param {string[]} [options.exclude] Property keys to exclude
 * @param {string[]} [options.include] Property keys to include (whitelist mode)
 * @param {object} [options.overrides] Per-key field overrides, e.g. `{ status: { widget: 'select' } }`. Recognised keys: `hidden` (true → drop the field), `order` (number → wins over the schema property's `order` for sorting), `readOnly` (false on a schema-readOnly key un-skips it), plus any field props to merge (`label`, `widget`, `enum`, …). A single overrides map therefore controls visibility, ordering and rendering on every surface that consumes this pipeline (data widget + form dialog).
 * @param {boolean} [options.form] Whether the fields are for a form; a form leaves out properties marked `hideOnForm: true`
 * @param {boolean} [options.includeReadOnly] Whether to include readOnly properties
 * @param {boolean} [options.hideTenant] Drop properties that hold the record's tenant (see `isTenantProperty`). Off by default, so a detail page still shows the tenant; CnFormDialog turns it on because nobody should be asked for it. `overrides[key].hidden === false` keeps one visible.
 * @param {boolean} [options.isAdmin] Whether the viewer is an instance administrator, which keeps `x-admin-only` properties. Defaults to the signed-in Nextcloud user's `isAdmin`.
 * @param {string} [options.language] The user's language (e.g. `nl`, `en_GB`) used to pick from a language map in `x-help`, and the `titles` entry that names each field; falls back to the base language, `en`, then the first entry.
 * @param {(text: string) => string} [options.translate] Optional display-layer translation function applied to each field's `label` and `description`. Schema property titles/descriptions are authored in English as the canonical source; consumers pass their bound `t()` (via the injected `cnTranslate`) so the rendered field label follows the user's language. When omitted, label/description are the English source strings unchanged (pure, backward-compatible).
 * @spec openspec/specs/schema-utilities/spec.md
 * @return {Array<{key: string, label: string, description: string, descriptionLong: string, help: string, type: string, format: string|null, widget: string, required: boolean, readOnly: boolean, default: unknown, enum: Array|null, enumLabels: object|null, items: object|null, referenceType: string|null, referenceSemanticType: string|null, referenceSemanticApp: string|null, reference: {schema: string|number, multiple: boolean, register?: string, labelField?: string}|null, allowCreate: boolean, userPicker: {multiple: boolean}|null, groupPicker: {multiple: boolean}|null, defaultToken: string|null, propertySource: {provider: string, mode: string, config: object}|null, fillFrom: object|null, validation: object, order: number}>} `description` is the inline helper text (see `splitDescription`); `help` is the property's `x-help` explanation in the user's language ('' when absent or malformed); `descriptionLong` carries it too when present, else the full description when it was too long to render inline, else ''. `enumLabels` maps each raw enum value to its English display label (from the property's `x-enum-labels`), or null.
 */
export function fieldsFromSchema(schema, options = {}) {
	const { exclude = [], include = null, overrides = {}, includeReadOnly = false, hideTenant = false, form = false, translate, language = '' } = options
	const isAdmin = typeof options.isAdmin === 'boolean' ? options.isAdmin : viewerIsAdmin()
	const tr = typeof translate === 'function' ? translate : (text) => text
	const lang = titleLanguage(language)

	if (!schema || !schema.properties) {
		return []
	}

	const nested = dottedPropertyEntries(schema, [...Object.keys(overrides || {}), ...(Array.isArray(include) ? include : [])])
	const requiredKeys = [...(Array.isArray(schema.required) ? schema.required : []), ...nested.required]

	// A field that is not stored (`stored: false`) and is no property of the
	// schema steers the form only, such as a "Choice list" switch.
	const virtual = Object.entries(overrides || {})
		.filter(([key, o]) => o && o.stored === false && !key.includes('.') && !Object.hasOwn(schema.properties, key))
		.map(([key, o]) => [key, { type: typeof o.type === 'string' ? o.type : 'boolean', title: typeof o.label === 'string' ? o.label : key }])
	const entries = [...Object.entries(schema.properties), ...nested.entries, ...virtual]
		.filter(([key, prop]) => {
			// Skip properties marked as not visible, unless an override brings
			// the field back for this form (`overrides[key].hidden === false`).
			if (prop.visible === false && overrides[key]?.hidden !== false) {
				return false
			}
			// `x-openregister-inverse: true`: a back-reference OpenRegister
			// derives from another table's foreign key (`<table>_via_<column>`
			// on an introspected database register). It is a relation, not an
			// attribute of the record, so it is left out of the Data card and
			// the form; the Related widget and list columns still see it. A
			// page that names it in `include`, or `overrides[key].hidden:
			// false`, shows it (openregister#2181).
			if (prop['x-openregister-inverse'] === true && overrides[key]?.hidden !== false && !(Array.isArray(include) && include.includes(key))) {
				return false
			}
			// `x-admin-only: true`: only an instance administrator sees the
			// field. It hides a control and nothing more; the server still
			// decides who may change the value.
			if (prop['x-admin-only'] === true && !isAdmin) {
				return false
			}
			// `hideOnForm: true`: the property is shown where the record is read
			// but never asked on a form (a status only a workflow moves, say).
			// Only a form surface passes `form: true`; an explicit
			// `overrides[key].hidden === false` brings the field back.
			if (form && prop.hideOnForm === true && overrides[key]?.hidden !== false) {
				return false
			}
			// Per-key override visibility: `overrides[key].hidden === true` hides
			// the field on every surface that consumes this pipeline (data widget
			// + form dialog), so a single config map controls both.
			if (overrides[key]?.hidden === true) {
				return false
			}
			// Platform-managed tenancy (`tenant_id` and friends): nobody is
			// asked for it on a form. An explicit `hidden: false` override
			// brings it back for the rare surface that does need it.
			if (hideTenant && overrides[key]?.hidden !== false && isTenantProperty(key, prop)) {
				return false
			}
			// Skip readOnly properties by default — UNLESS a per-key override
			// explicitly re-enables the field (`overrides[key].readOnly === false`).
			// This lets a consumer surface a schema-readOnly field (e.g. a
			// denormalised name that's read-only on edit but must be collected
			// on create) without flipping the whole form to includeReadOnly.
			if (prop.readOnly === true && !includeReadOnly && overrides[key]?.readOnly !== false) {
				return false
			}
			// Apply exclude list
			if (exclude.includes(key)) {
				return false
			}
			// Apply include whitelist
			if (include && !include.includes(key)) {
				return false
			}
			// Skip complex object types unless the caller opts in with an explicit widget
			// (e.g. `widget: 'json'` or `widget: 'code'` in CnFormDialog) — or unless the
			// property is an OpenRegister object REFERENCE (`$ref`). A reference is a
			// relation to another schema's object, which resolveWidget maps to a
			// searchable 'select'; dropping it here meant a related-object property
			// (e.g. cow.barn → barn) silently never rendered in the form at all.
			// A field override naming a widget opts in the same way, so a page can
			// show an object property its schema gives no widget.
			if (prop.type === 'object' && !prop.widget && !overrides[key]?.widget && normalizeRef(prop.$ref) === null) {
				return false
			}
			return true
		})
		.sort(([keyA, propA], [keyB, propB]) => {
			// Sort by EFFECTIVE order: a per-key `overrides[key].order` wins over
			// the schema property's own `order`, then alphabetically. Honouring the
			// override here means every consumer (data widget + form dialog) gets
			// the same ordering from one map — no per-component re-sort needed.
			const orderA = typeof overrides[keyA]?.order === 'number'
				? overrides[keyA].order
				: (typeof propA.order === 'number' ? propA.order : Infinity)
			const orderB = typeof overrides[keyB]?.order === 'number'
				? overrides[keyB].order
				: (typeof propB.order === 'number' ? propB.order : Infinity)
			if (orderA !== orderB) {
				return orderA - orderB
			}
			return keyA.localeCompare(keyB)
		})

	return entries.map(([key, prop]) => {
		const description = splitDescription(prop.description ? tr(prop.description) : '')
		// `x-help` is the long explanation behind the toggletip; `description` stays the short helper line.
		const help = readHelp(key, prop['x-help'], language, tr)
		const labelField = prop['x-label-field']
			|| (prop.items && prop.items['x-label-field'])
			|| null
		const field = {
			key,
			label: tr(propertyTitle(prop, key, lang)),
			description: description.short,
			descriptionLong: help || description.long,
			help,
			type: prop.type || 'string',
			format: prop.format || null,
			widget: resolveWidget(prop),
			// File field settings (widget `file`): accepted types, size limit, several files, camera.
			...(isFileProperty(prop) ? { file: fileSettings(prop) } : {}),
			// Icon picker (`widget: 'icon'`) config forwarded to CnIconBrowser via
			// CnFormDialog: which sources to offer (`iconSources`), consumer icon
			// catalogues (JSON entries — FontAwesome/OpenGemeenten data is usually
			// supplied via a fieldOverride instead), and whether custom-SVG is
			// enabled. `searchable` is obsolete — the browser always searches.
			// Omitted keys fall back to CnIconBrowser's own defaults, which include
			// the bundled NL-government sets.
			iconSources: prop.iconSources || undefined,
			catalogues: prop.catalogues || undefined,
			allowCustomSvg: prop.allowCustomSvg || undefined,
			searchable: prop.searchable,
			required: requiredKeys.includes(key),
			readOnly: prop.readOnly || false,
			default: prop.default !== undefined ? prop.default : null,
			// A default that depends on who opens the form (`x-default:
			// 'current-language'` / `'current-timezone'`). Resolved by the
			// consuming form on a NEW object only; never on edit.
			defaultToken: typeof prop['x-default'] === 'string' ? prop['x-default'] : null,
			enum: prop.enum || null,
			// Display labels for the enum CODES, keyed by raw value. An enum
			// value is a stored contract value, not display text — several are
			// non-English by design (`ingediend`) — so a schema declares the
			// English label here and the consumer surface translates THAT.
			// Without it the only thing a form can show is the raw code.
			enumLabels: prop.enumLabels
				|| prop['x-enum-labels']
				|| (prop.items && (prop.items.enumLabels || prop.items['x-enum-labels']))
				|| null,
			items: prop.items || null,
			// Pluggable integration registry marker (AD-18): a property
			// can declare `referenceType: '<integration-id>'` so consumer
			// surfaces (CnFormDialog, CnDetailGrid) render that
			// integration's single-entity widget instead of a plain input.
			referenceType: prop.referenceType || null,
			// Cross-app semantic reference (ADR-048): a property can declare
			// `referenceSemanticType: '<canonical-uri>'` (e.g.
			// 'https://schema.org/Organization') plus an optional
			// `referenceSemanticApp: '<appid>'` naming the app expected to
			// provide it. The consuming surface (CnFormDialog) resolves the
			// URI against OpenRegister's discovery endpoint: when SOME
			// installed schema implements it, the field renders as a
			// searchable object picker over that provider schema's register;
			// when NONE does, the field renders DISABLED with a tooltip. This
			// is the semantic sibling of `referenceType` (integration id).
			// `null` when the keys are absent (no behaviour change). Pure: no
			// resolution happens here.
			referenceSemanticType: prop.referenceSemanticType || null,
			referenceSemanticApp: prop.referenceSemanticApp || null,
			// OpenRegister object reference (`$ref`): when a property points
			// at another schema (`$ref: '<slug>'`, or `items.$ref` for an
			// array), record the referenced schema slug + whether it is a
			// multi-value reference. The consuming surface (CnFormDialog)
			// resolves this to a searchable dropdown of the referenced
			// objects, storing the chosen UUID(s). `null` for non-reference
			// properties. Pure: no fetching happens here.
			//
			// Cross-app object relation (ADR-066): a reference property may
			// carry `x-external-register: '<app>'` naming the register the
			// referenced schema lives in — a link into ANOTHER fleet app
			// (e.g. a procest case referencing a decidesk decision). When
			// present it is recorded as `reference.register` so the picker
			// resolves/scopes/creates against that register instead of the
			// form's own; absent, the reference stays same-register (the form's
			// `register` prop is used). Consolidates the ad-hoc caseReference /
			// approvalDecisionId / x-mirror-of variants onto one convention.
			//
			// `x-label-field` names the referenced object's property that labels
			// an option and that an inline create writes the typed term to
			// (`reference.labelField`, default `name` at the consumer).
			reference: (normalizeRef(prop.$ref) !== null)
				? { schema: normalizeRef(prop.$ref), multiple: false, ...(prop['x-external-register'] ? { register: prop['x-external-register'] } : {}), ...(labelField ? { labelField } : {}) }
				: (prop.type === 'array' && prop.items && normalizeRef(prop.items.$ref) !== null)
						? { schema: normalizeRef(prop.items.$ref), multiple: true, ...((prop.items['x-external-register'] || prop['x-external-register']) ? { register: prop.items['x-external-register'] || prop['x-external-register'] } : {}), ...(labelField ? { labelField } : {}) }
						: null,
			// Concept-scheme binding: what the form needs to ask OpenRegister
			// for the options (it fetches nothing here).
			codeList: (() => {
				const coded = codedBindingOf(prop)
				return coded ? { property: key, multiple: coded.multiple, store: coded.store, contextProperty: coded.contextProperty } : null
			})(),
			// Child-records table (widget `child-records`): the child schema,
			// the child property that points back, and the columns shown. From
			// `items.$ref` + `inversedBy`, or named on the property.
			childRecords: resolveWidget(prop) === 'child-records'
				? {
						schema: typeof prop.schema === 'string' && prop.schema !== '' ? prop.schema : (normalizeRef(prop.items && prop.items.$ref) ?? ''),
						parentField: prop.parentField || prop.inversedBy || '',
						columns: Array.isArray(prop.columns) ? prop.columns : [],
						computed: Array.isArray(prop.computed) ? prop.computed : [],
						totals: Array.isArray(prop.totals) ? prop.totals : [],
						addFrom: prop.addFrom && typeof prop.addFrom === 'object' ? prop.addFrom : null,
					}
				: null,
			// Select OR create (`x-allow-create: true`, on the property or on
			// its `items` for an array): the picker offers "Create" next to the
			// existing objects. Only meaningful on a reference.
			allowCreate: prop['x-allow-create'] === true
				|| (prop.type === 'array' && !!prop.items && prop.items['x-allow-create'] === true),
			// Template copy (`x-fill-from: { formKey: sourceKey }`): choosing a
			// referenced object copies those of its values into this form.
			// Registry-backed lookup (`x-openregister-property-source`).
			propertySource: propertySourceOf(prop),
			// Options read from a source (`x-options-from`, on the property or
			// on its `items`): `{ url, params?, responsePath? }` or `{ register,
			// schema, filter? }`, with `valueField` and `labelField`. The form
			// draws a select over them and stores the value.
			optionsFrom: optionsFromOf(prop),
			fillFrom: (prop['x-fill-from'] && typeof prop['x-fill-from'] === 'object') ? prop['x-fill-from'] : null,
			// Nextcloud user reference: when a property marks a NC user
			// (`referenceType: 'nextcloud-user'`, or `format: 'user'`/
			// `'username'`), tag it so CnFormDialog renders a searchable
			// dropdown of real Nextcloud users (label = display name,
			// value = UID) instead of a free-text box. `multiple` is true
			// for an array of users (`items` marks the user). `null` for
			// non-user properties. Pure: no fetching happens here.
			userPicker: isUserProp(prop)
				? { multiple: false }
				: (prop.type === 'array' && isUserProp(prop.items))
						? { multiple: true }
						: null,
			// Nextcloud group reference (`format: 'nc-group'` or
			// `referenceType: 'nextcloud-group'`): the form stores the group id.
			groupPicker: isGroupProp(prop)
				? { multiple: false }
				: (prop.type === 'array' && isGroupProp(prop.items))
						? { multiple: true }
						: null,
			// Conditional immutability (AD: x-openregister-readonly-when): a
			// property can declare it becomes read-only when another field on the
			// same object holds a given value — e.g. a hybrid app's identity
			// fields. Consumers (CnObjectDataWidget) evaluate this against the
			// object's current data. Shape: `{ field, equals }` or `{ field, in: [] }`.
			readOnlyWhen: prop['x-openregister-readonly-when'] || prop.readOnlyWhen || null,
			// The reason shown beside a field that `readOnlyWhen` has locked.
			readOnlyHint: prop['x-openregister-readonly-hint'] || prop.readOnlyHint || null,
			// Administrator-set conditions (form-conditions-from-schema): show and
			// require the field by another field's value. Only a local condition is
			// read from a schema; one naming an endpoint or a source is dropped.
			...schemaConditionsOf(prop, key),
			validation: {
				minLength: prop.minLength,
				maxLength: prop.maxLength,
				minimum: prop.minimum,
				maximum: prop.maximum,
				pattern: prop.pattern,
			},
			order: typeof prop.order === 'number' ? prop.order : Infinity,
		}

		// Apply per-field overrides
		if (overrides[key]) {
			Object.assign(field, overrides[key])
			// An override that writes the help replaces the schema's text, the
			// long form behind the info button included: that text documents the
			// data model, and an emptied help must not leave a lone button.
			if (typeof overrides[key].description === 'string' && overrides[key].descriptionLong === undefined) {
				field.descriptionLong = ''
			}
			applyPickerOverride(field, overrides[key])
			translateOverrideText(field, overrides[key], tr)
		}

		return fieldWithOptionsFrom(field)
	})
}

/**
 * Run an override's display text through the translate function, as the
 * schema's own title and description are. A manifest writes `label`,
 * `description` and `placeholder` in its source language; without this a
 * form showed "Requester" to a Dutch user whose catalogue holds "Aanvrager".
 *
 * @param {object} field The field, with the override already merged in.
 * @param {object} override The per-key override.
 * @param {(text: string) => string} tr The translate function (identity when none).
 * @return {void}
 * @spec openspec/specs/form-override-labels/spec.md#requirement-override-text-reads-in-the-users-language
 */
function translateOverrideText(field, override, tr) {
	for (const name of ['label', 'description', 'placeholder']) {
		if (typeof override[name] === 'string' && override[name] !== '') {
			field[name] = tr(override[name])
		}
	}
}

/**
 * Whether a schema property is facetable: `facetable: true`, or the
 * configuration object OpenRegister also accepts (`{ aggregated, title, ... }`,
 * see its faceting-configuration spec). `false`, `null`, an empty object or an
 * array is not.
 *
 * @param {object} prop The schema property.
 * @return {boolean} True when the property is a facet.
 */
function isFacetableProperty(prop) {
	const facetable = prop && prop.facetable
	if (facetable === true) {
		return true
	}
	return facetable !== null && typeof facetable === 'object' && !Array.isArray(facetable) && Object.keys(facetable).length > 0
}

/**
 * Generate faceted filter definitions from a schema's facetable properties.
 *
 * Reads `schema.properties` and creates filter definitions for properties
 * marked with `facetable: true`. Maps property types to appropriate filter
 * widget types (select, checkbox, text).
 *
 * A property may say how it wants to be asked for, with `inputControl` —
 * the same word openregister answers under `?_facetable=true`. One of
 * `text`, `select`, `multiselect`, `range`, `date-range`, `boolean` or
 * `reference`. It wins over the type guess; an unknown one falls back to it.
 *
 * @param {object} schema The schema object with a `properties` field
 * @param {object} [options] Configuration options
 * @param {string} [options.language] The language whose `titles` entry names each filter (e.g. `nl`, `nl_BE`); default the reader's Nextcloud language.
 * @param {(text: string) => string} [options.translate] Optional display-layer translation function applied to each filter's `label` and `description`. Schema property titles are authored in English as the canonical source; consumers pass their bound `t()` (via the injected `cnTranslate`) so the rendered filter label follows the user's language. When omitted, label/description are the English source strings unchanged (pure, backward-compatible).
 * @return {Array<{key: string, label: string, type: string, propertyType: string, options: Array}>}
 * @spec openspec/changes/archive/2026-12-05-index-sidebar-filter-notes/specs/index-sidebar-filter-notes/spec.md#requirement-a-filter-can-carry-a-note-and-be-a-switch
 */
export function filtersFromSchema(schema, options = {}) {
	if (!schema || !schema.properties) {
		return []
	}

	const { translate } = options
	const lang = titleLanguage(options.language)
	const tr = typeof translate === 'function' ? translate : (text) => text

	return Object.entries(schema.properties)
		.filter(([, prop]) => isFacetableProperty(prop))
		.sort(([keyA, propA], [keyB, propB]) => {
			const orderA = typeof propA.order === 'number' ? propA.order : Infinity
			const orderB = typeof propB.order === 'number' ? propB.order : Infinity
			if (orderA !== orderB) {
				return orderA - orderB
			}
			return keyA.localeCompare(keyB)
		})
		.map(([key, prop]) => {
			const filter = {
				key,
				label: tr(propertyTitle(prop, key, lang)),
				description: prop.description ? tr(prop.description) : '',
				propertyType: prop.type || 'string',
				options: [],
				value: null,
			}

			// Map property type to filter widget type
			if (prop.type === 'boolean') {
				filter.type = 'checkbox'
			} else if (prop.enum) {
				filter.type = 'select'
				const enumLabels = prop.enumLabels || prop['x-enum-labels'] || {}
				filter.options = prop.enum.map((val) => ({
					id: val,
					// The filter VALUE stays the raw schema code (it is what the
					// query sends); only the label follows the user's language.
					label: tr(enumLabels[val] || String(val)),
				}))
			} else {
				// Default to select — options loaded dynamically from facet API
				filter.type = 'select'
			}

			// 🔑 `inputControl` IS THE PROPERTY'S OWN ANSWER TO "HOW DO I ASK
			// FOR THIS", and it wins over the type guess above. It is the same
			// word openregister's PropertySearchProfile reads
			// (`searchable_fields[<prop>].inputControl` under `?_facetable=true`),
			// so a property declared once is asked for the same way on the
			// list, the facet, the API and the portal. Before this, a date
			// property rendered as a multi-select of nothing: the sidebar had
			// exactly two widgets and every non-boolean landed on one of them.
			//
			// An unknown control falls through to the type guess rather than
			// rendering nothing, because a widget this version has not learned
			// yet must degrade to a working one, not to an empty box.
			const control = String(prop.inputControl || '').trim()
			if (control === 'date-range' || control === 'range') {
				filter.type = 'date-range'
				if (Array.isArray(prop.presets)) {
					filter.presets = prop.presets.map((preset) => ({
						...preset,
						label: tr(preset.label || preset.id),
					}))
				}
			} else if (control === 'text') {
				filter.type = 'text'
			} else if (control === 'reference') {
				// A picker over another list. `optionsSource` says where the
				// rows come from; the VALUE is the referenced object's uuid,
				// never its title.
				filter.type = 'reference'
			} else if (control === 'boolean') {
				filter.type = 'checkbox'
			} else if (control === 'switch') {
				// One on/off question with its own words beside the switch
				// ("Ook concepten van anderen tonen"); on sends `true`.
				filter.type = 'switch'
				filter.switchLabel = tr(prop.switchLabel || propertyTitle(prop, key, lang))
			}

			// A line under the filter that says what it reads (DqZaken "Het
			// team staat op de zaak als groep; ...").
			if (typeof prop.facetNote === 'string' && prop.facetNote !== '') {
				filter.note = tr(prop.facetNote)
			}

			if (prop.optionsSource && typeof prop.optionsSource === 'object') {
				filter.optionsSource = prop.optionsSource
			}

			// A facet over a user or a group answers ids ('pieter'); the
			// sidebar names them through the display-name caches.
			if (isUserProp(prop)) {
				filter.valueKind = 'user'
			} else if (isGroupProp(prop)) {
				filter.valueKind = 'group'
			}

			// A single-valued filter is one the server answers with ONE
			// argument (`priority`, `objectUuid`). Declared rather than
			// inferred: `multiselect` and `select` differ in nothing a widget
			// can see, and sending two values to an endpoint that reads one
			// silently answers about the last of them.
			filter.multiple = control !== 'select' && control !== 'reference'

			return filter
		})
}

/**
 * URL-like string formats — values must parse as a `URL` to be considered valid.
 */
const URL_FORMATS = new Set([
	'url',
	'uri',
	'uri-reference',
	'iri',
	'iri-reference',
	'uri-template',
	'accessUrl',
	'shareUrl',
	'downloadUrl',
])

/**
 * Regex-based validators for additional standard string formats.
 */
const FORMAT_PATTERNS = {
	email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/i,
	'idn-email': /^[^\s@]+@[^\s@]+\.[^\s@]+$/i,
	uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
	ipv4: /^((25[0-5]|(2[0-4]|1\d|[1-9]|)\d)\.?\b){4}$/,
	ipv6: /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))$/i,
	hostname: /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i,
	semver: /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/,
	'color-hex': /^#[0-9a-f]{6}$/i,
	'color-hex-alpha': /^#[0-9a-f]{8}$/i,
	'color-rgb': /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i,
	'color-rgba': /^rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*[\d.]+\s*\)$/i,
	'color-hsl': /^hsl\(\s*\d{1,3}\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%\s*\)$/i,
	'color-hsla': /^hsla\(\s*\d{1,3}\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%\s*,\s*[\d.]+\s*\)$/i,
}

/**
 * Validate a single value against a JSON-Schema-style property definition.
 *
 * Returns null when the value is valid, otherwise a short English error
 * message describing the violation (caller is responsible for translation).
 * An empty value (`null`/`undefined`/`''`) is considered valid here unless
 * `options.required` is set; required-ness is typically enforced separately
 * by the form so an empty input doesn't show a redundant inline error.
 *
 * @param {unknown} value The value to validate.
 * @param {object} [property] The schema property definition.
 * @param {object} [options] Extra checks.
 * @param {boolean} [options.required] When true, an empty value is reported.
 * @return {string|null}
 */
export function validateValue(value, property = {}, options = {}) {
	const { required = false } = options
	const empty = value === null || value === undefined || value === ''
		|| (Array.isArray(value) && value.length === 0)
	if (empty) {
		return required ? 'This field is required.' : null
	}
	const type = property.type || 'string'
	if (type === 'integer') {
		if (typeof value !== 'number' || !Number.isInteger(value)) {
			return 'Value must be an integer.'
		}
	} else if (type === 'number') {
		if (typeof value !== 'number' || Number.isNaN(value)) {
			return 'Value must be a number.'
		}
	}
	if (type === 'integer' || type === 'number') {
		if (typeof property.minimum === 'number' && value < property.minimum) {
			return `Value must be at least ${property.minimum}.`
		}
		if (typeof property.maximum === 'number' && value > property.maximum) {
			return `Value must be at most ${property.maximum}.`
		}
	}
	if (type === 'string') {
		if (typeof value !== 'string') {
			return 'Value must be a string.'
		}
		if (typeof property.minLength === 'number' && value.length < property.minLength) {
			return `Must be at least ${property.minLength} characters.`
		}
		if (typeof property.maxLength === 'number' && value.length > property.maxLength) {
			return `Must be at most ${property.maxLength} characters.`
		}
		if (property.pattern) {
			try {
				if (!new RegExp(property.pattern).test(value)) {
					return 'Value does not match the required pattern.'
				}
			} catch {
				// Ignore broken schema patterns.
			}
		}
		if (property.const !== undefined && value !== property.const) {
			return `Value must be '${property.const}'.`
		}
		const fmtErr = validateStringFormat(property.format, value)
		if (fmtErr) {
			return fmtErr
		}
	}
	if (type === 'array') {
		if (!Array.isArray(value)) {
			return 'Value must be a list.'
		}
		if (typeof property.minItems === 'number' && value.length < property.minItems) {
			return `Select at least ${property.minItems} items.`
		}
		if (typeof property.maxItems === 'number' && value.length > property.maxItems) {
			return `Select at most ${property.maxItems} items.`
		}
		if (property.items && typeof property.items === 'object') {
			for (let i = 0; i < value.length; i++) {
				const itemErr = validateValue(value[i], property.items)
				if (itemErr) {
					return `Item ${i + 1}: ${itemErr}`
				}
			}
		}
	}
	if (type === 'boolean' && typeof value !== 'boolean') {
		return 'Value must be a boolean.'
	}
	if (Array.isArray(property.enum) && property.enum.length > 0 && !property.enum.includes(value)) {
		return 'Value must be one of the allowed options.'
	}
	return null
}

/**
 * Validate a string value against a JSON-Schema `format`.
 *
 * @param {string} format Schema format identifier.
 * @param {string} value String value to validate.
 * @return {string|null} Error message or null when valid.
 */
function validateStringFormat(format, value) {
	if (!format) {
		return null
	}
	if (format === 'time') {
		// HTML5 `<input type="time">` produces `HH:MM` or `HH:MM:SS[.sss]`.
		// `new Date()` won't parse a bare time, so check the shape directly.
		return /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/.test(value)
			? null
			: 'Value must be a valid time.'
	}
	if (format === 'date' || format === 'date-time') {
		return Number.isNaN(new Date(value).getTime()) ? `Value must be a valid ${format}.` : null
	}
	if (URL_FORMATS.has(format)) {
		// Accept fully-qualified URLs (`https://example.com`) and protocol-less
		// shorthand (`example.com/path`) by retrying with an `https://` prefix.
		// Reject obviously non-URL inputs (whitespace, missing dots / authority).
		if (/\s/.test(value)) {
			return 'Value must be a valid URL.'
		}
		try {
			new URL(value)
			return null
		} catch {
			// Fall through to the prefix retry.
		}
		try {
			const parsed = new URL('https://' + value)
			if (parsed.hostname && parsed.hostname.includes('.')) {
				return null
			}
		} catch {
			// Fall through to the rejection below.
		}
		return 'Value must be a valid URL.'
	}
	const re = FORMAT_PATTERNS[format]
	if (re && !re.test(value)) {
		return `Value must be a valid '${format}'.`
	}
	return null
}
