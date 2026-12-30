/**
 * The catalogue block of a schema without its empty parts, or null when
 * nothing is left, so a schema nobody described saves as before.
 *
 * @param {object|null} catalogue The block
 * @return {object|null}
 */
export function compactCatalogue(catalogue) {
	if (!catalogue || typeof catalogue !== 'object') {
		return null
	}

	const out = {}
	for (const [key, value] of Object.entries(catalogue)) {
		if (value === null || value === undefined || value === '') {
			continue
		}
		if (Array.isArray(value)) {
			if (value.length > 0) {
				out[key] = value
			}
			continue
		}
		if (typeof value === 'object') {
			const part = compactCatalogue(value)
			if (part !== null) {
				out[key] = part
			}
			continue
		}
		out[key] = value
	}

	return Object.keys(out).length > 0 ? out : null
}
