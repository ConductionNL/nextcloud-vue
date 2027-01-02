/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Find the previous record of a detail field's group, so the field can show
 * its trend against it (nextcloud-vue#3785). A field declares
 * `trend: { groupBy, orderBy }`: the records that share the current record's
 * `groupBy` value form one series, ordered by `orderBy`, and the previous
 * record is the one right before the current one.
 */
import { recordIdOf } from '../components/CnPageRenderer/detailLookup.js'

/**
 * The query asking for the current record's series, newest first.
 *
 * @param {{groupBy: string, orderBy: string}} trend The field's trend config.
 * @param {object} current The record on the page.
 * @return {object|null} The collection query, or null when the group value is missing.
 */
export function trendQueryParams(trend, current) {
	if (!trend || typeof trend.groupBy !== 'string' || trend.groupBy === '' || typeof trend.orderBy !== 'string' || trend.orderBy === '') {
		return null
	}
	const group = current ? current[trend.groupBy] : undefined
	if (group === undefined || group === null || group === '' || typeof group === 'object') {
		return null
	}
	return { [trend.groupBy]: group, _order: { [trend.orderBy]: 'desc' }, _limit: 100 }
}

/**
 * The record right before the current one in its series.
 *
 * @param {Array<object>} records The records of the series, in any order.
 * @param {object} current The record on the page.
 * @param {{groupBy: string, orderBy: string}} trend The field's trend config.
 * @return {object|null} The previous record, or null when there is none.
 */
export function previousRecordOf(records, current, trend) {
	if (!Array.isArray(records) || !current || !trend) {
		return null
	}
	const currentId = recordIdOf(current)
	const order = (record) => {
		const raw = record[trend.orderBy]
		const time = typeof raw === 'string' ? Date.parse(raw) : NaN
		return Number.isFinite(time) ? time : Number(raw)
	}
	const mine = order(current)
	if (!Number.isFinite(mine)) {
		return null
	}
	let best = null
	for (const record of records) {
		if (!record || recordIdOf(record) === currentId || record[trend.groupBy] !== current[trend.groupBy]) {
			continue
		}
		const theirs = order(record)
		if (Number.isFinite(theirs) && theirs < mine && (best === null || theirs > order(best))) {
			best = record
		}
	}
	return best
}
