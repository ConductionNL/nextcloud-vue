/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The month an ISO week belongs to, for charts that bucket a field holding
 * an ISO week (`2026-W07`) by month.
 *
 * @spec openspec/changes/chart-target-fraction-and-iso-week-months/specs/chart-widget/spec.md#requirement-a-bucket-can-read-its-month-from-an-iso-week
 */

const ISO_WEEK = /^(\d{4})-?W(\d{2})$/

/**
 * The month (`2026-02`) of the Thursday of an ISO week, which is the month
 * ISO 8601 assigns the week to, so a week lands in exactly one month.
 *
 * @param {string} week An ISO week key such as `2026-W07`.
 * @return {string|null} The month as `YYYY-MM`, or null when the key is not an ISO week.
 */
export function isoWeekMonth(week) {
	const match = ISO_WEEK.exec(String(week ?? '').trim())
	if (match === null) {
		return null
	}

	const year = Number(match[1])
	const number = Number(match[2])
	if (number < 1 || number > 53) {
		return null
	}

	// 4 January is always in week 1; step back to that week's Monday, then forward to the wanted Thursday.
	const fourthOfJanuary = new Date(Date.UTC(year, 0, 4))
	const mondayOfWeekOne = fourthOfJanuary.getTime() - ((fourthOfJanuary.getUTCDay() + 6) % 7) * 86400000
	const thursday = new Date(mondayOfWeekOne + ((number - 1) * 7 + 3) * 86400000)

	return `${thursday.getUTCFullYear()}-${String(thursday.getUTCMonth() + 1).padStart(2, '0')}`
}
