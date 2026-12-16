/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * dossiq#5868: a link cell whose href is a path inside Nextcloud carries the
 * web root and front controller when the column says `base: "nextcloud"`.
 *
 * @spec openspec/changes/cell-link-nextcloud-base/specs/cell-link-nextcloud-base/spec.md#requirement-a-link-cell-can-name-a-path-inside-nextcloud
 */

import { mount } from '@vue/test-utils'
import CnCellRenderer from '@/components/CnCellRenderer/CnCellRenderer.vue'

jest.mock('@nextcloud/router', () => ({
	...jest.requireActual('@nextcloud/router'),
	generateUrl: (url) => `/sub/index.php${url}`,
}))

const ROW = { id: 'kcc', title: 'KCC desk', settingsUrl: '/settings/admin/dossiq?tab=advanced#section-kcc' }

/**
 * Mount one link cell.
 *
 * @param {object} widgetProps The column's widget props.
 * @param {object} [row] The row.
 * @return {object} The wrapper.
 */
function linkCell(widgetProps, row = ROW) {
	return mount(CnCellRenderer, {
		props: { value: row.title, property: { type: 'string' }, widget: 'link', widgetProps, row },
	})
}

describe('CnCellRenderer: a link cell can name a path inside Nextcloud', () => {
	it('puts the web root and front controller in front of the path, keeping query and anchor', () => {
		const wrapper = linkCell({ href: '{settingsUrl}', base: 'nextcloud', target: '_self' })
		expect(wrapper.find('a').attributes('href')).toBe('/sub/index.php/settings/admin/dossiq?tab=advanced#section-kcc')
		wrapper.unmount()
	})

	it('uses the href as written without base', () => {
		const wrapper = linkCell({ href: '{settingsUrl}', target: '_self' })
		expect(wrapper.find('a').attributes('href')).toBe('/settings/admin/dossiq?tab=advanced#section-kcc')
		wrapper.unmount()
	})

	it('leaves an absolute href alone even with base', () => {
		const wrapper = linkCell({ href: 'https://example.org/{id}', base: 'nextcloud' })
		expect(wrapper.find('a').attributes('href')).toBe('https://example.org/kcc')
		wrapper.unmount()
	})
})
