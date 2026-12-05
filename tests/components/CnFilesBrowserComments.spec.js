/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Comments in the files browser: off unless the host asks, a row action and a
 * count when it does, and no action on an instance without comments.
 *
 * @spec openspec/changes/file-comments-in-the-files-browser/specs/files-browser/spec.md
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnFilesBrowser from '../../src/components/CnFilesBrowser/CnFilesBrowser.vue'
import { commentsAvailable } from '../../src/components/CnFilesBrowser/fileComments.js'
import { validateManifest } from '../../src/utils/validateManifest.js'

jest.mock('../../src/components/CnFilesBrowser/fileComments.js', () => ({
	...jest.requireActual('../../src/components/CnFilesBrowser/fileComments.js'),
	commentsAvailable: jest.fn(),
	createCommentsClient: () => ({ root: 'test', request: jest.fn() }),
}))

const ROOT = '/files/admin/Open Registers/Cases/abc'
const STUBS = { NcDateTime: { template: '<time />' }, NcIconSvgWrapper: { template: '<i />' }, CnIcon: { template: '<i />' }, CnCellRenderer: { props: ['value'], template: '<span>{{ value }}</span>' } }

/**
 * A listing: the folder, a subfolder and five files; file 21 has three comments.
 *
 * @return {Array<object>} The DAV entries.
 */
function listing() {
	return [
		{ filename: ROOT, basename: 'abc', type: 'directory', props: { fileid: 10 } },
		{ filename: `${ROOT}/sub`, basename: 'sub', type: 'directory', props: { fileid: 11 } },
		...[21, 22, 23, 24, 25].map((id) => ({
			filename: `${ROOT}/${id}.pdf`,
			basename: `${id}.pdf`,
			type: 'file',
			mime: 'application/pdf',
			size: 1,
			lastmod: '2026-09-01T10:00:00Z',
			props: id === 21 ? { fileid: id, 'comments-count': 3 } : { fileid: id },
		})),
	]
}

/**
 * Mount the browser on the listing.
 *
 * @param {object} props Extra props.
 * @return {Promise<object>} The wrapper.
 */
async function browser(props = {}) {
	const wrapper = mount(CnFilesBrowser, { propsData: { rootPath: '/Open Registers/Cases/abc', ...props }, global: { stubs: STUBS } })
	await flushPromises()
	await wrapper.vm.$nextTick()
	return wrapper
}

describe('CnFilesBrowser comments', () => {
	beforeEach(() => {
		global.__cnDavContents = listing()
		global.__cnFileActions = []
		global.__cnNewMenuEntries = []
		commentsAvailable.mockReset()
	})

	afterEach(() => {
		delete global.__cnDavContents
		delete global.__cnFileActions
		delete global.__cnNewMenuEntries
	})

	it('renders today\'s browser and calls no comments endpoint without the prop', async () => {
		const wrapper = await browser()
		expect(commentsAvailable).not.toHaveBeenCalled()
		expect(wrapper.findAll('[data-testid="cn-files-browser-action-comments"]')).toHaveLength(0)
		expect(wrapper.find('[data-testid="cn-files-browser-comments-count"]').exists()).toBe(false)
		expect(wrapper.vm.propfindBody()).not.toContain('comments-count')
		wrapper.unmount()
	})

	it('offers Comments on every file row, not on a folder, and asks once', async () => {
		commentsAvailable.mockResolvedValue(true)
		const wrapper = await browser({ comments: true })
		expect(commentsAvailable).toHaveBeenCalledTimes(1)
		const rows = wrapper.findAll('[data-testid="cn-files-browser-row"]')
		const offered = rows.map((row) => row.find('[data-testid="cn-files-browser-action-comments"]').exists())
		expect(offered.filter(Boolean)).toHaveLength(5)
		expect(rows.find((row) => row.attributes('data-name') === 'sub').find('[data-testid="cn-files-browser-action-comments"]').exists()).toBe(false)
		expect(wrapper.vm.propfindBody()).toContain('comments-count')
		wrapper.unmount()
	})

	it('shows a count on a file with comments and none on a file without', async () => {
		commentsAvailable.mockResolvedValue(true)
		const wrapper = await browser({ comments: true })
		const row = (name) => wrapper.findAll('[data-testid="cn-files-browser-row"]').find((r) => r.attributes('data-name') === name)
		expect(row('21.pdf').find('[data-testid="cn-files-browser-comments-count"]').text()).toContain('3')
		expect(row('22.pdf').find('[data-testid="cn-files-browser-comments-count"]').exists()).toBe(false)
		wrapper.vm.onCommentCount(wrapper.vm.nodes.find((n) => n.fileid === 22), 1)
		await wrapper.vm.$nextTick()
		expect(row('22.pdf').find('[data-testid="cn-files-browser-comments-count"]').text()).toContain('1')
		wrapper.unmount()
	})

	it('offers no Comments on an instance whose comments endpoint does not answer', async () => {
		commentsAvailable.mockResolvedValue(false)
		const wrapper = await browser({ comments: true })
		expect(commentsAvailable).toHaveBeenCalledTimes(1)
		expect(wrapper.findAll('[data-testid="cn-files-browser-action-comments"]')).toHaveLength(0)
		expect(wrapper.find('[data-testid="cn-files-browser-comments-count"]').exists()).toBe(false)
		wrapper.unmount()
	})

	it('opens the panel on the row\'s file', async () => {
		commentsAvailable.mockResolvedValue(true)
		const wrapper = await browser({ comments: true })
		wrapper.vm.openComments(wrapper.vm.nodes.find((n) => n.fileid === 21))
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.commentsNode.fileid).toBe(21)
		wrapper.unmount()
	})

	it('lets a manifest files widget carry comments, as before any other prop', () => {
		const manifest = {
			version: '2.0.0',
			menu: [],
			pages: [{ id: 'case', route: '/cases/:id', type: 'detail', title: 'Case', config: { register: 'r', schema: 's', widgets: [{ type: 'integration', integrationId: 'files', props: { comments: true } }] } }],
		}
		const withComments = validateManifest(manifest)
		const without = validateManifest({ ...manifest, pages: [{ ...manifest.pages[0], config: { ...manifest.pages[0].config, widgets: [{ type: 'integration', integrationId: 'files' }] } }] })
		expect(withComments.valid).toBe(without.valid)
		expect(withComments.errors).toEqual(without.errors)
	})
})
