/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 */
/**
 * Count one load's entries, asking the server only for filters it was not
 * asked for yet. While the register, schema, base filter and the list total
 * of the count key stay the same, a count already answered (or still on its
 * way) is reused, so tabs that arrive after the first count (options that load
 * later) cost one small request instead of a recount of every tab.
 *
 * The memo lives on `holder.countMemo` (not reactive; it holds promises).
 *
 * @param {object} holder The object that keeps the memo between loads (the index page).
 * @param {object} options The request.
 * @param {string} options.register The register slug.
 * @param {string} options.schema The schema slug.
 * @param {string} [options.requestKey] The count key of this load; its `t` (list total) scopes the memo.
 * @param {Array<{key: (string|number), filter: object}>} options.entries The resolved filters to count.
 * @param {object} [options.baseFilter] The resolved base filter.
 * @param {object} [options.ctx] Token-resolution context.
 * @param {string} [options.via] Passed on to the fetcher (see `fetchFilterCounts`).
 * @param {function(object): Promise<object>} fetcher The count fetcher (`fetchFilterCounts`), passed in by the caller.
 * @return {Promise<{[key: string]: number}>} The count per entry key; a failed count is left out and asked again next load.
 * @spec openspec/specs/workplace-dashboard-primitives/spec.md#requirement-counts-on-filters-and-views
 */
export async function countAskingOnlyNew(holder, { register, schema, requestKey = '', entries = [], baseFilter, ctx, via = '' } = {}, fetcher) {
	const total = totalOf(requestKey)
	const scope = JSON.stringify({ r: register, s: schema, b: baseFilter || null, t: total })
	if (!holder.countMemo || holder.countMemo.scope !== scope) {
		holder.countMemo = { scope, byFilter: new Map() }
	}
	const memo = holder.countMemo.byFilter
	const signature = (entry) => JSON.stringify(entry.filter || {})
	const fresh = []
	const freshFilterKeys = new Set()
	for (const entry of entries) {
		const filterKey = signature(entry)
		if (!memo.has(filterKey) && !freshFilterKeys.has(filterKey)) {
			freshFilterKeys.add(filterKey)
			fresh.push(entry)
		}
	}
	if (fresh.length > 0) {
		const answer = Promise.resolve()
			.then(() => fetcher({ register, schema, entries: fresh, baseFilter, ctx, via }))
			.catch(() => ({}))
		for (const entry of fresh) {
			const filterKey = signature(entry)
			const pending = answer.then((counts) => {
				const value = counts[entry.key]
				if (!Number.isFinite(value) && memo.get(filterKey) === pending) {
					memo.delete(filterKey)
				}
				return value
			})
			memo.set(filterKey, pending)
		}
	}
	const values = await Promise.all(entries.map((entry) => memo.get(signature(entry))))
	const counts = {}
	entries.forEach((entry, index) => {
		if (Number.isFinite(values[index])) {
			counts[entry.key] = values[index]
		}
	})
	return counts
}

/**
 * Keep the memo when the count key moved only because the list's first total
 * arrived (CnIndexPage `onlyFirstTotalArrived`): the counts asked before it
 * still hold, so tabs that join afterwards cost a request for themselves only
 * instead of a recount of every tab (dossiq Cases: 2 filters instead of 21).
 *
 * @param {object} holder The object that keeps the memo (the index page).
 * @param {string} before The count key the memo was filled under.
 * @param {string} now The count key with the first total.
 * @return {void}
 * @spec openspec/specs/workplace-dashboard-primitives/spec.md#requirement-counts-on-filters-and-views
 */
export function carryCountMemo(holder, before, now) {
	if (!holder || !holder.countMemo) {
		return
	}
	let scope
	try {
		scope = JSON.parse(holder.countMemo.scope)
	} catch {
		return
	}
	if (scope && scope.t === totalOf(before)) {
		holder.countMemo.scope = JSON.stringify({ ...scope, t: totalOf(now) })
	}
}

/**
 * The list total `t` of a count key; 0 when it has none.
 *
 * @param {string} requestKey The count key.
 * @return {number} The total.
 */
function totalOf(requestKey) {
	try {
		return Number(JSON.parse(requestKey).t) || 0
	} catch {
		return 0
	}
}
