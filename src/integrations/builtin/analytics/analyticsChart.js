/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Draws a linked NC Analytics report with the library's apexcharts widget
 * (CnChartWidget) from the report's own data and chart config, so Analytics'
 * chart logic is consumed, not re-implemented.
 *
 * Source: NC Analytics `GET /apps/analytics/data/{reportId}`
 * (OutputController::read). It answers as the signed-in user, so Analytics'
 * own ACLs decide who sees the data. The answer carries
 *   { header: [...], data: [[dim1, (dim2,) value], ...], options: { chart, ... }, error }
 * The last column is the value. With three columns the first one names the
 * series and the second the category; with two the first is the category.
 *
 * @spec openregister/openspec/specs/integration-analytics/spec.md#requirement-embedded-chart-rendering-via-shared-library
 */

import { buildHeaders, prefixAppPath } from '../../../utils/headers.js'

/** Most categories a sidebar-size chart draws (Analytics keeps the order). */
export const ANALYTICS_CHART_MAX_POINTS = 50

/**
 * The NC Analytics data endpoint of one report.
 *
 * @param {number|string} reportId Analytics report id.
 * @return {string} The routed URL.
 */
export function analyticsDataUrl(reportId) {
	return prefixAppPath(`/apps/analytics/data/${encodeURIComponent(String(reportId))}`)
}

/**
 * The CnChartWidget type for an Analytics chart kind. Analytics names its
 * kinds `column`, `columnSt`, `columnSt100`, `bar`, `barSt`, `line`,
 * `area`, `doughnut`, `pie`, `funnel`, ...; unknown kinds draw as bars.
 *
 * @param {string} kind The report's `options.chart`.
 * @return {string} An apexcharts type CnChartWidget accepts.
 */
export function analyticsChartType(kind) {
	const k = String(kind || '').toLowerCase()
	if (k.startsWith('line')) {
		return 'line'
	}
	if (k.startsWith('area')) {
		return 'area'
	}
	if (k.startsWith('doughnut') || k.startsWith('donut')) {
		return 'donut'
	}
	if (k.startsWith('pie')) {
		return 'pie'
	}
	return 'bar'
}

function toNumber(value) {
	const n = typeof value === 'number' ? value : parseFloat(String(value ?? '').replace(',', '.'))
	return Number.isFinite(n) ? n : 0
}

/**
 * Turn an Analytics data answer into CnChartWidget props.
 *
 * @param {object} answer The parsed `/apps/analytics/data/{id}` body.
 * @return {{type: string, series: Array, categories: Array<string>, labels: Array<string>}|null}
 *   Props for CnChartWidget, or null when the answer has no drawable rows
 *   (an error, no rows, or a table-only report).
 */
export function chartFromAnalytics(answer) {
	if (!answer || typeof answer !== 'object') {
		return null
	}
	if (answer.error && String(answer.error) !== '0') {
		return null
	}
	const rows = Array.isArray(answer.data) ? answer.data.filter((r) => Array.isArray(r) && r.length >= 2) : []
	if (rows.length === 0) {
		return null
	}
	const options = (answer.options && typeof answer.options === 'object') ? answer.options : {}
	const type = analyticsChartType(options.chart)
	const header = Array.isArray(answer.header) ? answer.header : []
	const valueName = String(header[header.length - 1] ?? options.name ?? '')

	if (type === 'pie' || type === 'donut') {
		const slice = rows.slice(0, ANALYTICS_CHART_MAX_POINTS)
		return {
			type,
			series: slice.map((r) => toNumber(r[r.length - 1])),
			labels: slice.map((r) => String(r[r.length - 2] ?? '')),
			categories: [],
		}
	}

	const threeColumns = rows.every((r) => r.length >= 3)
	if (!threeColumns) {
		const slice = rows.slice(0, ANALYTICS_CHART_MAX_POINTS)
		return {
			type,
			series: [{ name: valueName, data: slice.map((r) => toNumber(r[r.length - 1])) }],
			categories: slice.map((r) => String(r[0] ?? '')),
			labels: [],
		}
	}

	const categories = []
	const bySeries = new Map()
	for (const r of rows) {
		const name = String(r[0] ?? '')
		const category = String(r[1] ?? '')
		if (!categories.includes(category)) {
			if (categories.length >= ANALYTICS_CHART_MAX_POINTS) {
				continue
			}
			categories.push(category)
		}
		if (!bySeries.has(name)) {
			bySeries.set(name, new Map())
		}
		bySeries.get(name).set(category, toNumber(r[r.length - 1]))
	}
	return {
		type,
		series: Array.from(bySeries.entries()).map(([name, values]) => ({
			name,
			data: categories.map((c) => (values.has(c) ? values.get(c) : 0)),
		})),
		categories,
		labels: [],
	}
}

/**
 * Fetch one report's data from NC Analytics and turn it into chart props.
 *
 * @param {number|string} reportId Analytics report id.
 * @param {(url: string, init: object) => Promise<Response>} [fetchImpl] fetch to use (tests).
 * @return {Promise<object|null>} CnChartWidget props, or null when Analytics
 *   refuses, fails or has nothing to draw.
 */
export async function fetchAnalyticsChart(reportId, fetchImpl = (...a) => fetch(...a)) {
	if (reportId === '' || reportId === null || reportId === undefined) {
		return null
	}
	try {
		const response = await fetchImpl(analyticsDataUrl(reportId), { headers: buildHeaders() })
		if (!response || !response.ok) {
			return null
		}
		return chartFromAnalytics(await response.json())
	} catch (err) {
		// eslint-disable-next-line no-console
		console.warn('[analyticsChart] could not read report data', reportId, err)
		return null
	}
}
