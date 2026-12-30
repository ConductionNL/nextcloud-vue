/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 *
 * useUnionSources: the load side of an index page over several schemas
 * (`sources: [{ register?, schema, label?, limit? }]`). Every source is read
 * at once, and the rows become one list through `unionRows`, each carrying
 * its source type, sorted together and narrowed by the chosen type.
 */

import { computed, onMounted, ref, watch } from 'vue'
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
 * The sources a tab carries: its `sources`, else its own `schema` (with its
 * `register` and `label`) as one source; empty when it carries none.
 *
 * @param {object|null|undefined} tab The tab (a quick-filter entry).
 * @return {Array<{register?: string, schema: string, label?: string, limit?: number}>} The tab's sources.
 */
export function tabSources(tab) {
	if (!tab || typeof tab !== 'object') {
		return []
	}
	if (Array.isArray(tab.sources)) {
		return tab.sources.filter((source) => source && source.schema)
	}
	if (typeof tab.schema === 'string' && tab.schema !== '') {
		return [{ register: tab.register, schema: tab.schema, label: tab.typeLabel, limit: tab.limit }]
	}
	return []
}

/**
 * The union rows of an index page's `sources`, or of the active tab's own
 * sources when it carries any (`tabSources`).
 *
 * Inactive (no reads, empty rows) when neither the page nor any tab declares
 * sources, or a parent passes `objects`.
 *
 * @spec openspec/changes/multi-source-index-timeline/specs/index-sources/spec.md#requirement-an-index-page-can-list-the-union-of-several-schemas
 * @param {object} props The page props: `sources`, `quickFilters`, `register`, `objects`, `sortKey`, `sortOrder`.
 * @param {object} [options] Options.
 * @param {(source: object, register: string) => Promise<Array<object>>} [options.read] Reads one source's rows; `readSourceRows` by default.
 * @param {(text: string) => string} [options.translate] Translates a type label.
 * @param {() => (object|null)} [options.activeTab] The active tab, whose own sources replace the page's.
 * @return {object} { isUnionSource, unionRowsShown, unionLoading, unionFailed, unionTypes, unionType, unionReload }
 */
export function useUnionSources(props, options = {}) {
	const pageSources = Array.isArray(props.sources) ? props.sources.filter((s) => s && s.schema) : []
	const tabs = Array.isArray(props.quickFilters) ? props.quickFilters : []
	const objectsProvided = !!(props.objects && props.objects.length > 0)
	const isUnionSource = (pageSources.length > 0 || tabs.some((tab) => tabSources(tab).length > 0)) && !objectsProvided
	const read = typeof options.read === 'function' ? options.read : readSourceRows
	const activeTab = typeof options.activeTab === 'function' ? options.activeTab : () => null

	const sources = computed(() => {
		const own = tabSources(activeTab())
		return own.length > 0 ? own : pageSources
	})
	const rowsBySource = ref([])
	const unionLoading = ref(false)
	const unionFailed = ref(false)
	const unionType = ref('')

	const unionTypes = computed(() => unionTypeOptions(sources.value, options.translate))
	const unionRowsShown = computed(() => {
		const rows = unionRows(sources.value, rowsBySource.value, { sortKey: props.sortKey || '', order: props.sortOrder === 'desc' ? 'desc' : 'asc' })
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
		const reading = sources.value
		unionLoading.value = true
		let failed = false
		const rows = await Promise.all(reading.map((source) => read(source, props.register).catch(() => {
			failed = true
			return []
		})))
		// A tab switched while reading: only the latest read lands.
		if (reading !== sources.value) {
			return
		}
		rowsBySource.value = rows
		unionFailed.value = failed
		unionLoading.value = false
	}

	if (isUnionSource) {
		onMounted(unionReload)
		watch(sources, () => {
			rowsBySource.value = []
			unionType.value = ''
			unionReload()
		})
	}

	return { isUnionSource, unionRowsShown, unionLoading, unionFailed, unionTypes, unionType, unionReload }
}
