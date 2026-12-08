/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * widgetOptionLabels: the words a widget form's dropdown shows for a stored
 * option value (`avg`, `desc`, `donut`, ...); the stored value stays as it is
 * (nextcloud-vue#3221).
 *
 * @module utils/widgetOptionLabels
 */

import { translate as t } from '@nextcloud/l10n'

/**
 * The reader's label of a stored option value; the value itself when it has none.
 *
 * @param {string} id The stored value.
 * @return {string} The label.
 */
export function widgetOptionLabel(id) {
	switch (id) {
		case 'area': return t('nextcloud-vue', 'Area')
		case 'line': return t('nextcloud-vue', 'Line')
		case 'bar': return t('nextcloud-vue', 'Bar')
		case 'pie': return t('nextcloud-vue', 'Pie')
		case 'donut': return t('nextcloud-vue', 'Donut')
		case 'day': return t('nextcloud-vue', 'Day')
		case 'week': return t('nextcloud-vue', 'Week')
		case 'month': return t('nextcloud-vue', 'Month')
		case 'quarter': return t('nextcloud-vue', 'Quarter')
		case 'year': return t('nextcloud-vue', 'Year')
		case 'count': return t('nextcloud-vue', 'Count')
		case 'sum': return t('nextcloud-vue', 'Sum')
		case 'avg': return t('nextcloud-vue', 'Average')
		case 'min': return t('nextcloud-vue', 'Lowest')
		case 'max': return t('nextcloud-vue', 'Highest')
		case 'desc': return t('nextcloud-vue', 'Highest first')
		case 'asc': return t('nextcloud-vue', 'Lowest first')
		case 'static': return t('nextcloud-vue', 'A fixed number')
		case 'aggregate': return t('nextcloud-vue', 'Calculated from records')
		case 'number': return t('nextcloud-vue', 'Number')
		case 'currency': return t('nextcloud-vue', 'Amount of money')
		case 'percent': return t('nextcloud-vue', 'Percentage')
		case 'up': return t('nextcloud-vue', 'Up is good')
		case 'down': return t('nextcloud-vue', 'Down is good')
		case 'default': return t('nextcloud-vue', 'Neutral')
		case 'primary': return t('nextcloud-vue', 'Primary')
		case 'success': return t('nextcloud-vue', 'Success')
		case 'warning': return t('nextcloud-vue', 'Warning')
		case 'error': return t('nextcloud-vue', 'Error')
		case 'info': return t('nextcloud-vue', 'Information')
		default: return typeof id === 'string' ? id : ''
	}
}
