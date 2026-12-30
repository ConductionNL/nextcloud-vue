/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 *
 * useUnionSources: the load side of an index page over several schemas
 * (`sources: [{ register?, schema, label?, limit? }]`). Every source is read
 * at once, and the rows become one list through `unionRows`, each carrying
 * its source type, sorted together and narrowed by the chosen type.
 */

import { computed, onMounted, ref } from 'vue'
import { filterUnionType, unionRows, unionTypeOptions } from '../../utils/unionSources.js'

/**
 * Read one source's rows from the OpenRegister objects API.
 *
 * @param {{register?: string, schema: string, limit?: number}} source The source.
 * @param {string} register The page's register, used when the source names none.
 * @return {Promise<Array<object>>} The rows.
 */
export async function readSourceRows(source, register) {
	const [{ default: axios }, { generateUrl }] = await Promise.all([
		import('@nextcloud/axios'),
		import('@nextcloud/router'),
	])
	const limit = Number(source.limit) > 0 ? Number(source.limit) : 50
	const url = generateUrl(`/apps/openregister/api/objects/${source.register || register}/${source.schema}`)
	const response = await axios.get(url, { params: { _limit: limit } })
	const data = response && response.data
	const found = (data && (data.results || data)) || []
	return Array.isArray(found) ? found : []
}

/**
 * The union rows of an index page's `sources`.
 *
 * Inactive (no reads, empty rows) when the page has no `sources` or a parent
 * passes `objects`.
 *
 * @spec openspec/changes/multi-source-index-timeline/specs/index-sources/spec.md#requirement-an-index-page-can-list-the-union-of-several-schemas
 * @param {object} props The page props: `sources`, `register`, `objects`, `sortKey`, `sortOrder`.
 * @param {object} [options] Options.
 * @param {(source: object, register: string) => Promise<Array<object>>} [options.read] Reads one source's rows; `readSourceRows` by default.
 * @param {(text: string) => string} [options.translate] Translates a type label.
 * @return {object} { isUnionSource, unionRowsShown, unionLoading, unionFailed, unionTypes, unionType, unionReload }
 */
export function useUnionSources(props, options = {}) {
	const sources = Array.isArray(props.sources) ? props.sources.filter((s) => s && s.schema) : []
	const objectsProvided = !!(props.objects && props.objects.length > 0)
	const isUnionSource = sources.length > 0 && !objectsProvided
	const read = typeof options.read === 'function' ? options.read : readSourceRows

	const rowsBySource = ref([])
	const unionLoading = ref(false)
	const unionFailed = ref(false)
	const unionType = ref('')

	const unionTypes = unionTypeOptions(sources, options.translate)
	const unionRowsShown = computed(() => {
		const rows = unionRows(sources, rowsBySource.value, { sortKey: props.sortKey || '', order: props.sortOrder === 'desc' ? 'desc' : 'asc' })
		return filterUnionType(rows, unionType.value)
	})

	/**
	 * Read every source again; a source that fails shows no rows and marks the page failed.
	 *
	 * @return {Promise<void>}
	 */
	async function unionReload() {
		if (!isUnionSource) {
			return
		}
		unionLoading.value = true
		let failed = false
		rowsBySource.value = await Promise.all(sources.map((source) => read(source, props.register).catch(() => {
			failed = true
			return []
		})))
		unionFailed.value = failed
		unionLoading.value = false
	}

	if (isUnionSource) {
		onMounted(unionReload)
	}

	return { isUnionSource, unionRowsShown, unionLoading, unionFailed, unionTypes, unionType, unionReload }
}
