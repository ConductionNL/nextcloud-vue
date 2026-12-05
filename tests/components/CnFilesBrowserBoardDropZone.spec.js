/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Only a drop zone is dashed (screens-empty-state-parity task 3): in the board
 * look an empty folder the user may add to shows ONE dashed drop zone, not an
 * empty state as well; the Nextcloud look keeps the empty state.
 *
 * @spec openspec/changes/screens-empty-state-parity/specs/empty-state/spec.md#requirement-only-a-drop-zone-is-dashed
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnFilesBrowser from '../../src/components/CnFilesBrowser/CnFilesBrowser.vue'

/**
 * Mount a browser over an empty folder.
 *
 * @param {object} props Props.
 * @param {string} look The page's look.
 * @return {import('@vue/test-utils').VueWrapper} The browser.
 */
function mountBrowser(props = {}, look = 'board') {
	return mount(CnFilesBrowser, {
		props: { rootPath: '/Open Registers/Cases/abc', ...props },
		global: {
			provide: { cnLook: look },
			stubs: { NcDateTime: { template: '<time />' }, NcIconSvgWrapper: { template: '<i />' } },
		},
	})
}

describe('CnFilesBrowser board-look drop zone', () => {
	beforeEach(() => {
		global.__cnDavContents = []
		global.__cnFileActions = []
		global.__cnNewMenuEntries = []
	})

	it('draws one dashed drop zone on an empty, writable folder, and no empty state', async () => {
		const w = mountBrowser()
		await flushPromises()
		const zone = w.find('[data-testid="cn-files-browser-dropzone"]')
		expect(zone.exists()).toBe(true)
		expect(zone.element.tagName).toBe('BUTTON')
		expect(zone.find('.cn-files-browser__dropzone-line').text()).toBe('This folder is empty')
		expect(zone.find('.cn-files-browser__dropzone-hint').text()).toBe('Drop files here, or use New')
		expect(w.findAll('.cn-files-browser__state')).toHaveLength(0)
		w.unmount()
	})

	it('opens the file picker from the zone', async () => {
		const w = mountBrowser()
		await flushPromises()
		const pick = jest.spyOn(w.vm, 'pickFiles')
		await w.find('[data-testid="cn-files-browser-dropzone"]').trigger('click')
		expect(pick).toHaveBeenCalled()
		w.unmount()
	})

	it('keeps the empty state in the Nextcloud look', async () => {
		const w = mountBrowser({}, 'nextcloud')
		await flushPromises()
		expect(w.find('[data-testid="cn-files-browser-dropzone"]').exists()).toBe(false)
		expect(w.find('.cn-files-browser__state').exists()).toBe(true)
		w.unmount()
	})
})
