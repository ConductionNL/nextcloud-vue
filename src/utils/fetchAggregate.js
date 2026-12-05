/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Shared helper for the abstract data widgets (CnStatWidget, CnDeltaWidget,
 * CnGaugeWidget, …) — fetches ONE scalar from OpenRegister's ad-hoc aggregation
 * `/value` endpoint given a `{ register, schema, metric, field, filter }`
 * descriptor. Filter values run through `resolveFilterTokens` first, so relative
 * tokens (`@me`, `@monthStart`, `@currentFiscalYear`, …) resolve at fetch time.
 *
 * @module utils/fetchAggregate
 */

import { getAggregation } from './batchedAggregation.js'
import { resolveFilterTokens } from './resolveFilterTokens.js'

/**
 * Flatten a filter map into operator-aware `filter[key]` / `filter[key][op]`
 * query params (the OpenRegister aggregation filter vocabulary). Resolves
 * relative tokens before writing.
 *
 * @param {object} target The params object to write into.
 * @param {object} filter The filter map.
 * @param {{objectId?: (string|number), object?: object, workspace?: object}} [ctx] Optional
 *   token-resolution context forwarded to {@link resolveFilterTokens} so a
 *   detail-page aggregate can scope its filter to the current object via
 *   `@objectId` / `@object.<field>`.
 * @return {void}
 */
export function flattenAggFilter(target, filter, ctx) {
	if (!filter || typeof filter !== 'object') {
		return
	}
	filter = resolveFilterTokens(filter, ctx)
	for (const [k, v] of Object.entries(filter)) {
		if (v && typeof v === 'object') {
			for (const [op, ov] of Object.entries(v)) {
				target[`filter[${aggFieldKey(k)}][${op}]`] = ov
			}
		} else if (v !== '' && v !== null && v !== undefined) {
			target[aggFilterParam(k)] = v
		}
	}
}

/**
 * Matches a filter key that spells its operator, `field[op]`.
 *
 * @type {RegExp}
 */
const OPERATOR_KEY = /^(.+)\[([A-Za-z_]+)\]$/
const METADATA_KEY = /^@self(?:\[(\w+)\]|\.(\w+))$/

/**
 * The aggregation endpoint's name for a field: a metadata field written as
 * the list endpoint takes it (`@self[updated]`, `@self.updated`) is the
 * endpoint's `_updated` column; any other field is itself.
 *
 * @param {string} field The field as a filter names it.
 * @return {string} The field as the aggregation endpoint names it.
 */
export function aggFieldKey(field) {
	const match = METADATA_KEY.exec(field)
	return match ? `_${match[1] || match[2]}` : field
}

/**
 * The query parameter of one plain filter key. A key that spells its operator
 * (`scheduledDate[gte]`, the flat form a list page and a lens use) goes out as
 * `filter[scheduledDate][gte]`, the form the aggregation endpoint reads, and
 * not as `filter[scheduledDate[gte]]`, a field it does not have, which counted
 * 0. Any other key goes out as `filter[key]`.
 *
 * @spec openspec/changes/screens-stats-block-operator-keys/specs/stats-block/spec.md#requirement-a-stats-block-filter-can-spell-its-operator-in-the-key
 * @param {string} key The filter key.
 * @return {string} The query parameter name.
 */
export function aggFilterParam(key) {
	const match = OPERATOR_KEY.exec(key)
	return match ? `filter[${aggFieldKey(match[1])}][${match[2]}]` : `filter[${aggFieldKey(key)}]`
}

/**
 * A stats-block count's filter as the shared count batch takes it
 * (`batchedListCount`), or null when the figure has to come from the
 * aggregation endpoint: a metric other than count, a numeric field, a
 * metadata key (`@self…`), a list value, or an operator map holding an empty
 * or nested operand. Empty and null plain values are left out, as the
 * aggregation request leaves them out.
 *
 * @spec openspec/changes/list-counts-in-one-request/specs/index-page/spec.md#requirement-list-counts-go-out-as-one-request
 * @param {object} source The entry (`metric`, `field`).
 * @param {object} filter The resolved filter map.
 * @return {object|null} The filter for the batch, or null.
 */
export function countBatchFilter(source, filter) {
	const s = source || {}
	if ((s.metric && s.metric !== 'count') || s.field) {
		return null
	}
	const out = {}
	for (const [key, value] of Object.entries(filter || {})) {
		if (key.charAt(0) === '@' || Array.isArray(value)) {
			return null
		}
		if (value === '' || value === null || value === undefined) {
			continue
		}
		if (typeof value === 'object') {
			const operands = Object.values(value)
			if (operands.some((operand) => operand === '' || operand === null || operand === undefined || typeof operand === 'object')) {
				return null
			}
			if (operands.length > 0) {
				out[key] = { ...value }
			}
			continue
		}
		out[key] = value
	}
	return out
}

/**
 * Fetch one aggregated scalar from OpenRegister.
 *
 * @param {object} source The aggregate descriptor.
 * @param {string} source.register The register slug.
 * @param {string} source.schema The schema slug.
 * @param {string} [source.metric] count | sum | avg | min | max (default count).
 * @param {string} [source.field] The numeric field (required for non-count metrics).
 * @param {object} [source.filter] The filter map.
 * @param {{objectId?: (string|number), object?: object, workspace?: object}} [ctx] Optional
 *   token-resolution context (a detail page's object context) so the filter can
 *   scope to the current object via `@objectId` / `@object.<field>`.
 * @return {Promise<number|null>} The aggregated value, or null when unavailable.
 */
export async function fetchAggregateValue(source, ctx) {
	const s = source || {}
	if (!s.register || !s.schema) {
		return null
	}
	const [{ default: axios }, { generateUrl }] = await Promise.all([
		import('@nextcloud/axios'),
		import('@nextcloud/router'),
	])
	const url = generateUrl(
		'/apps/openregister/api/objects/aggregations/{register}/{schema}/value',
		{ register: s.register, schema: s.schema },
	)
	const params = { metric: s.metric || 'count' }
	if (s.field) {
		params.field = s.field
	}
	flattenAggFilter(params, s.filter || {}, ctx)
	const res = await getAggregation(axios, url, { kind: 'value', register: s.register, schema: s.schema }, params)
	return (res && res.data && res.data.value !== undefined) ? res.data.value : null
}

/**
 * Fetch the object count per distinct value of one field, in ONE request,
 * from OpenRegister's `/grouped` aggregation endpoint.
 *
 * @param {object} source The grouped descriptor.
 * @param {string} source.register The register slug.
 * @param {string} source.schema The schema slug.
 * @param {string} source.groupBy The field to group on.
 * @param {object} [source.filter] The filter map.
 * @param {{objectId?: (string|number), object?: object, workspace?: object}} [ctx] Optional
 *   token-resolution context for the filter.
 * @return {Promise<Array<{key: string, count: number}>>} One entry per group; [] when the source is incomplete.
 * @spec openspec/changes/workplace-dashboard-primitives/specs/workplace-dashboard-primitives/spec.md#requirement-stacked-bar-widget
 */
export async function fetchGroupedCounts(source, ctx) {
	const s = source || {}
	if (!s.register || !s.schema || !s.groupBy) {
		return []
	}
	const [{ default: axios }, { generateUrl }] = await Promise.all([
		import('@nextcloud/axios'),
		import('@nextcloud/router'),
	])
	const url = generateUrl(
		'/apps/openregister/api/objects/aggregations/{register}/{schema}/grouped',
		{ register: s.register, schema: s.schema },
	)
	const params = { groupBy: s.groupBy, metric: 'count' }
	flattenAggFilter(params, s.filter || {}, ctx)
	const res = await getAggregation(axios, url, { kind: 'grouped', register: s.register, schema: s.schema }, params)
	const groups = (res && res.data && Array.isArray(res.data.groups)) ? res.data.groups : []
	return groups
		.filter((g) => g && g.key !== null && g.key !== undefined && g.key !== '')
		.map((g) => ({ key: String(g.key), count: Number(g.value) || 0 }))
}
