/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnDashboardPage gives each grid section a key to remember its cell heights
 * by: the reader, the app, the page and the section; none while editing.
 *
 * @spec openspec/changes/dashboard-cells-keep-their-height/specs/dashboard-grid/spec.md#requirement-a-size-to-content-cell-starts-at-its-remembered-height
 */
import { getCurrentUser } from '@nextcloud/auth'
import CnDashboardPage from '../../src/components/CnDashboardPage/CnDashboardPage.vue'

jest.mock('@nextcloud/auth', () => ({ __esModule: true, getCurrentUser: jest.fn(() => ({ uid: 'admin' })), getRequestToken: jest.fn(() => 't'), onRequestTokenUpdate: jest.fn() }))

const key = (self, section) => CnDashboardPage.methods.gridHeightMemoryKey.call(self, section)

describe('CnDashboardPage: grid height memory key', () => {
	it('names the reader, app, page and section', () => {
		expect(key({ pageId: 'Dashboard', appId: 'dossiq' }, { key: 'page', editable: false })).toBe('admin:dossiq:Dashboard:page')
		expect(key({ pageId: '', appId: 'dossiq', $route: { path: '/termijn' } }, { key: 'view-a', editable: false })).toBe('admin:dossiq:/termijn:view-a')
	})

	it('is empty while editing or without a page to name', () => {
		expect(key({ pageId: 'Dashboard', appId: 'dossiq' }, { key: 'page', editable: true })).toBe('')
		expect(key({ pageId: '', appId: 'dossiq' }, { key: 'page', editable: false })).toBe('')
	})

	it('still keys the page when the user cannot be read', () => {
		getCurrentUser.mockImplementationOnce(() => {
			throw new Error('no user')
		})
		expect(key({ pageId: 'Dashboard', appId: '' }, { key: 'page', editable: false })).toBe('::Dashboard:page')
	})
})
