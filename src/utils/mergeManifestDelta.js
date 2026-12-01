/**
 * Keyed structural merge for app manifests (the `delta` merge mode).
 *
 * Unlike a plain deep-merge (which replaces arrays wholesale), this merges
 * the manifest's identity-bearing arrays BY KEY: `pages[]` by `page.id`,
 * `widgets[]` by `widget.id`, `menu[]` by `menu.id`, and a menu entry's nested
 * `children[]` by child `id`. That lets a stored delta patch a single page,
 * widget, or nested menu child — and lets a backend `/api/manifest` override
 * ADD children to an existing menu group (e.g. one nav entry per case type
 * under a "Cases" group) without resending or clobbering the group's other
 * children. It also lets a built app inherit later changes to its base manifest.
 *
 * Semantics (per the manifest-delta-merge capability):
 *  - Plain objects merge recursively; scalars and non-keyed arrays are
 *    replaced (delta wins) — preserving today's deep-merge behaviour.
 *  - A keyed array whose delta holds an entry without its key (a bare string,
 *    an id-less object) is replaced as a whole, as diffManifest emits it.
 *  - In a keyed array, a delta entry whose key MATCHES a base entry is merged
 *    into it; a delta entry whose key is NEW is appended.
 *  - A delta entry of the form `{ "<key>": "x", "$op": "remove" }` deletes the
 *    matching base entry. `$op:"remove"` targeting a key not present in the
 *    base is an ORPHAN: it is skipped, warned, and its path recorded.
 *  - An optional `__order` object on the parent maps an array name to an id
 *    sequence (`{ "widgets": ["w2", "w1"] }`) and reorders the merged entries
 *    to it; unlisted entries keep their relative order after the listed ones.
 *    Using an object (not a bare array) keeps it unambiguous when a parent
 *    holds more than one keyed array (the manifest has both `pages` and
 *    `menu`).
 *
 * The function is pure and Vue-free so it can be unit-tested in isolation and
 * reused by OpenBuilt (client-side preview + a server-side port).
 *
 * @module utils/mergeManifestDelta
 */

/**
 * Map of array property name → the field that identifies its entries.
 * Only arrays listed here merge by key; every other array replaces.
 *
 * @type {Readonly<Record<string, string>>}
 */
export const KEYED_ARRAYS = Object.freeze({
	pages: 'id',
	widgets: 'id',
	menu: 'id',
	// A menu entry's nested nav children merge by child `id` too, so a delta
	// (or a backend `/api/manifest` override) can add/patch/remove individual
	// children of a group without replacing the whole `children[]` array.
	children: 'id',
	// An index page's default views merge by `slug`, so the per-user delta
	// (`/api/manifest`) can add a user's own defaults (dossiq's case type
	// pins) without wiping the defaults the page ships.
	defaultSavedViews: 'slug',
	// An index page's query presets merge by `id`, so an install's delta can
	// retitle one preset (its title, add label, count text) without resending
	// the columns, lenses and filters of every preset the page ships.
	queryPresets: 'id',
	// A detail page's side column merges by card `id`, so a story's delta can
	// retitle or reconfigure one side card without resending the column.
	// An entry may also be a bare widget id (a string); a delta that carries
	// one replaces the column, as diffManifest emits it.
	sideColumn: 'id',
})

/** Reserved delta markers — never part of a base manifest. */
export const DELTA_REMOVE = 'remove'
const ORDER_KEY = '__order'
const OP_KEY = '$op'

/**
 * Apply a keyed structural delta to a base manifest.
 *
 * @param {object} base The base manifest (bundled manifest or stub).
 * @param {object} delta The delta payload to apply.
 * @return {{ manifest: object, orphanedDeltaPaths: string[] }}
 *   `manifest` is a new merged object (inputs are never mutated); only the
 *   objects on the paths the delta touches are new, every untouched page,
 *   menu entry or subtree is the base's own object (shared, not copied);
 *   `orphanedDeltaPaths` lists the paths of delta entries that targeted a
 *   missing base entry and were therefore skipped.
 */
export function mergeManifestDelta(base, delta) {
	const orphans = []
	const manifest = mergeValue(base, delta, '', orphans)
	return { manifest, orphanedDeltaPaths: orphans }
}

/**
 * Recursively merge `delta` onto `base` at `path`, collecting orphan paths.
 *
 * @param {unknown} base Base value.
 * @param {unknown} delta Delta value (takes precedence).
 * @param {string} path Current JSON-ish path (for orphan reporting).
 * @param {string[]} orphans Accumulator for orphaned delta paths.
 * @return {unknown} Merged value.
 */
function mergeValue(base, delta, path, orphans) {
	// Delta absent → keep base. Base absent / scalar mismatch → delta wins.
	if (delta === undefined) {
		return base
	}
	if (!isPlainObject(base) || !isPlainObject(delta)) {
		return clone(delta)
	}

	// Only the path the delta touches is copied; untouched subtrees keep the
	// base's objects, so their consumers see no change and nothing is cloned.
	const out = { ...base }
	for (const key of Object.keys(delta)) {
		if (key === ORDER_KEY) {
			continue
		}
		const childPath = path ? `${path}/${key}` : key
		const baseChild = base[key]
		const deltaChild = delta[key]

		if (Array.isArray(deltaChild) && Array.isArray(baseChild) && KEYED_ARRAYS[key] && allKeyed(deltaChild, KEYED_ARRAYS[key])) {
			out[key] = mergeKeyedArray(baseChild, deltaChild, KEYED_ARRAYS[key], childPath, orphans)
		} else if (isPlainObject(deltaChild) && isPlainObject(baseChild)) {
			out[key] = mergeValue(baseChild, deltaChild, childPath, orphans)
		} else {
			out[key] = clone(deltaChild)
		}
	}

	// Apply `__order` last so a reorder-only delta (which carries no copy of
	// the array itself) still reorders the base array.
	const orderMap = isPlainObject(delta[ORDER_KEY]) ? delta[ORDER_KEY] : {}
	for (const [arrKey, seq] of Object.entries(orderMap)) {
		if (Array.isArray(seq) && Array.isArray(out[arrKey]) && KEYED_ARRAYS[arrKey]) {
			out[arrKey] = applyOrder(out[arrKey], seq, KEYED_ARRAYS[arrKey])
		}
	}
	return out
}

/**
 * Whether every entry of a delta array is an object carrying its key. A delta
 * array with a bare value or an id-less entry is a whole-array replacement
 * (diffManifest emits one for such arrays), not a keyed patch.
 *
 * @param {unknown[]} deltaArr Delta array.
 * @param {string} keyField Identity field name.
 * @return {boolean}
 */
function allKeyed(deltaArr, keyField) {
	return deltaArr.every((entry) => isPlainObject(entry) && entry[keyField] !== undefined)
}

/**
 * Merge two arrays of keyed entries.
 *
 * @param {object[]} baseArr Base array.
 * @param {object[]} deltaArr Delta array.
 * @param {string} keyField Identity field name (e.g. "id").
 * @param {string} path Current path (for orphan reporting).
 * @param {string[]} orphans Accumulator for orphaned delta paths.
 * @return {object[]} Merged array (ordering, if any, is applied by the caller).
 */
function mergeKeyedArray(baseArr, deltaArr, keyField, path, orphans) {
	// Start from a keyed map of the base entries, preserving order.
	const merged = baseArr.slice()
	const indexByKey = new Map()
	merged.forEach((entry, i) => {
		if (isPlainObject(entry) && entry[keyField] !== undefined) {
			indexByKey.set(entry[keyField], i)
		}
	})

	for (const deltaEntry of deltaArr) {
		if (!isPlainObject(deltaEntry)) {
			continue
		}
		const key = deltaEntry[keyField]
		const op = deltaEntry[OP_KEY]
		const entryPath = `${path}/${key}`

		if (op === DELTA_REMOVE) {
			if (indexByKey.has(key)) {
				merged[indexByKey.get(key)] = undefined // tombstone; compacted below
			} else {
				orphans.push(entryPath)
			}
			continue
		}

		if (indexByKey.has(key)) {
			// Patch an existing entry (recurse so nested widgets[] merge AND a
			// nested __order both apply). Keep __order for the recursion —
			// mergeValue consumes it and never copies it into the output; only
			// $op is meaningless past this point.
			const i = indexByKey.get(key)
			merged[i] = mergeValue(merged[i], stripOp(deltaEntry), entryPath, orphans)
		} else {
			// New key → append as an addition.
			merged.push(clone(stripMarkers(deltaEntry)))
		}
	}

	return merged.filter((e) => e !== undefined)
}

/**
 * Reorder entries to the given key sequence; unlisted entries follow in their
 * original relative order.
 *
 * @param {object[]} entries Merged entries.
 * @param {string[]} order Desired key sequence.
 * @param {string} keyField Identity field name.
 * @return {object[]} Reordered entries.
 */
function applyOrder(entries, order, keyField) {
	const byKey = new Map(entries.map((e) => [e && e[keyField], e]))
	const result = []
	const used = new Set()
	for (const key of order) {
		if (byKey.has(key)) {
			result.push(byKey.get(key))
			used.add(key)
		}
	}
	for (const e of entries) {
		if (!used.has(e && e[keyField])) {
			result.push(e)
		}
	}
	return result
}

/**
 * Strip all delta-only markers from an entry before it lands in the manifest.
 *
 * @param {object} entry A delta array entry, possibly carrying the `$op` and
 *   `__order` markers.
 * @return {object} A shallow copy with both markers removed.
 */
function stripMarkers(entry) {
	const out = { ...entry }
	delete out[OP_KEY]
	delete out[ORDER_KEY]
	return out
}

/**
 * Strip only `$op`, preserving `__order` for a recursive merge to consume.
 *
 * @param {object} entry A delta array entry, possibly carrying the `$op` marker.
 * @return {object} A shallow copy with `$op` removed and `__order` intact.
 */
function stripOp(entry) {
	const out = { ...entry }
	delete out[OP_KEY]
	return out
}

function isPlainObject(value) {
	return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/**
 * Structured clone via JSON (manifests are plain JSON — no cycles/functions).
 *
 * @param {unknown} value Any manifest fragment. `undefined` and primitives are
 *   returned as-is; objects and arrays are deep-copied.
 * @return {unknown} The deep copy, or `value` itself when it is not an object.
 */
function clone(value) {
	if (value === undefined) {
		return undefined
	}
	if (value === null || typeof value !== 'object') {
		return value
	}
	return JSON.parse(JSON.stringify(value))
}
