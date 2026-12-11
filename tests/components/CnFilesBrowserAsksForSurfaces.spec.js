/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The files browser tells the host when the Files app's scripts are needed,
 * and reads its row actions and New menu again once the host says they ran.
 *
 * @spec openspec/specs/files-browser/spec.md#requirement-the-files-browser-asks-for-the-files-apps-scripts-when-it-mounts
 */
import { emit, subscribe, unsubscribe } from '@nextcloud/event-bus'
import { flushPromises, mount } from '@vue/test-utils'
import CnFilesBrowser from '../../src/components/CnFilesBrowser/CnFilesBrowser.vue'

const ROOT = '/files/admin/Open Registers/Cases/abc'
const STUBS = { NcDateTime: { template: '<time />' }, NcIconSvgWrapper: { template: '<i />' }, CnIcon: { template: '<i />' }, CnCellRenderer: { props: ['value'], template: '<span>{{ value }}</span>' } }

/**
 * Mount the browser on a folder with one file.
 *
 * @param {object} [propsData] Extra props.
 * @return {Promise<object>} The wrapper.
 */
async function mountBrowser(propsData = {}) {
	const wrapper = mount(CnFilesBrowser, {
		propsData: { rootPath: '/Open Registers/Cases/abc', ...propsData },
		global: { stubs: STUBS },
	})
	await flushPromises()
	return wrapper
}

describe('CnFilesBrowser asks for the Files app scripts', () => {
	let asked
	const onAsked = (payload) => asked.push(payload)

	beforeEach(() => {
		asked = []
		subscribe('cn:files:surfaces-needed', onAsked)
		global.__cnDavContents = [
			{ filename: ROOT, basename: 'abc', type: 'directory', props: { fileid: 10 } },
			{ filename: `${ROOT}/a.pdf`, basename: 'a.pdf', type: 'file', mime: 'application/pdf', size: 10, lastmod: '2026-12-10T10:00:00Z', props: { fileid: 20 } },
		]
		global.__cnFileActions = []
		global.__cnNewMenuEntries = []
	})

	afterEach(() => {
		unsubscribe('cn:files:surfaces-needed', onAsked)
		delete global.__cnDavContents
		delete global.__cnFileActions
		delete global.__cnNewMenuEntries
	})

	it('emits cn:files:surfaces-needed when it mounts', async () => {
		const wrapper = await mountBrowser()
		expect(asked).toEqual([{ source: 'cn-files-browser', actions: true }])
		wrapper.unmount()
	})

	it('reads the row actions and the New menu again once the host says the scripts ran', async () => {
		const wrapper = await mountBrowser()
		const node = wrapper.vm.nodes.find((n) => n.basename === 'a.pdf')
		expect(wrapper.vm.actionsFor(node)).toEqual([])
		expect(wrapper.vm.newMenuEntries).toEqual([])
		const before = wrapper.vm.surfacesRevision
		global.__cnFileActions = [{ id: 'download', displayName: () => 'Download', enabled: () => true, exec: async () => true }]
		global.__cnNewMenuEntries = [{ id: 'new-folder', displayName: 'New folder', handler: () => {} }]
		emit('cn:files:surfaces-loaded')
		await flushPromises()
		expect(wrapper.vm.surfacesRevision).toBe(before + 1)
		expect(wrapper.vm.actionsFor(node).map((a) => a.id)).toEqual(['download'])
		expect(wrapper.vm.newMenuEntries.map((e) => e.id)).toEqual(['new-folder'])
		wrapper.unmount()
	})

	it('asks in OpenRegister source mode too, whose files open in the Viewer', async () => {
		const wrapper = await mountBrowser({ source: { kind: 'openregister', register: 'dossiq', schema: 'case', objectId: 'abc' } })
		expect(asked).toEqual([{ source: 'cn-files-browser', actions: false }])
		wrapper.unmount()
	})

	it('stops listening when it unmounts', async () => {
		const wrapper = await mountBrowser()
		wrapper.unmount()
		expect(() => emit('cn:files:surfaces-loaded')).not.toThrow()
	})
})
