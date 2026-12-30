/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Files browser fixes: the name opens a row from the keyboard (#2190), the empty
 * state says what the bar offers and the drop hint is not said twice (#2189),
 * and the board bar keeps its buttons together at the root (#2188).
 */
import { flushPromises, mount } from '@vue/test-utils'
import fs from 'fs'
import path from 'path'
import CnFilesBrowser from '../../src/components/CnFilesBrowser/CnFilesBrowser.vue'

const ROOT = '/files/admin/Open Registers/Cases/abc'
const css = fs.readFileSync(path.join(__dirname, '../../src/css/look-board-detail.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/**
 * @param {object} propsData Extra props.
 * @return {object} The wrapper.
 */
function mountBrowser(propsData = {}) {
	return mount(CnFilesBrowser, {
		propsData: { rootPath: '/Open Registers/Cases/abc', ...propsData },
		global: { stubs: { NcDateTime: { template: '<time />' }, NcIconSvgWrapper: { template: '<i />' } } },
	})
}

describe('CnFilesBrowser batch 10', () => {
	beforeEach(() => {
		global.__cnFileActions = []
		global.__cnNewMenuEntries = []
	})

	afterEach(() => {
		delete global.__cnDavContents
		delete global.__cnFileActions
		delete global.__cnNewMenuEntries
	})

	it('renders a file name as a button that opens the row (#2190)', async () => {
		global.__cnDavContents = [
			{ filename: ROOT, basename: 'abc', type: 'directory', props: { fileid: 10 } },
			{ filename: `${ROOT}/report.pdf`, basename: 'report.pdf', type: 'file', mime: 'application/pdf', size: 2048, lastmod: '2026-09-01T10:00:00Z', props: { fileid: 12 } },
		]
		const wrapper = mountBrowser()
		await flushPromises()
		const open = jest.spyOn(wrapper.vm, 'open').mockImplementation(() => {})

		const name = wrapper.find('.cn-files-browser__name-button')
		expect(name.element.tagName).toBe('BUTTON')
		expect(name.text()).toBe('report.pdf')
		await name.trigger('click')
		expect(open).toHaveBeenCalledTimes(1)
		wrapper.unmount()
	})

	it.each([
		[{}, 'Drop files here, or use New'],
		[{ newMenu: false, uploadButton: true, uploadButtonLabel: 'Add files' }, 'Drop files here, or use Add files'],
		[{ newMenu: false }, 'Drop files here'],
		[{ emptyHint: 'Own line' }, 'Own line'],
	])('says what the bar offers in the empty state (#2189): %o', async (props, expected) => {
		global.__cnDavContents = [{ filename: ROOT, basename: 'abc', type: 'directory', props: { fileid: 10 } }]
		const wrapper = mountBrowser(props)
		await flushPromises()

		expect(wrapper.vm.emptyHintText).toBe(expected)
		wrapper.unmount()
	})

	it('leaves the drop hint line out while the empty state says it (#2189)', async () => {
		global.__cnDavContents = [{ filename: ROOT, basename: 'abc', type: 'directory', props: { fileid: 10 } }]
		const wrapper = mountBrowser({ dropHint: true })
		await flushPromises()

		expect(wrapper.find('[data-testid="cn-files-browser-drop-hint"]').exists()).toBe(false)
		wrapper.unmount()

		global.__cnDavContents = [
			{ filename: ROOT, basename: 'abc', type: 'directory', props: { fileid: 10 } },
			{ filename: `${ROOT}/report.pdf`, basename: 'report.pdf', type: 'file', mime: 'application/pdf', size: 2048, lastmod: '2026-09-01T10:00:00Z', props: { fileid: 12 } },
		]
		const withFile = mountBrowser({ dropHint: true })
		await flushPromises()

		expect(withFile.find('[data-testid="cn-files-browser-drop-hint"]').exists()).toBe(true)
		withFile.unmount()
	})

	it('keeps the board bar\'s buttons together at the root (#2188)', () => {
		const selector = '.cn-look-board .cn-files-browser__bar:has(> .cn-files-browser__crumbs--at-root):not(.cn-look-nextcloud *) {'
		const at = css.indexOf(selector)
		expect(at).toBeGreaterThan(-1)
		expect(css.slice(at, css.indexOf('}', at))).toMatch(/justify-content:\s*flex-end/)
	})
})
