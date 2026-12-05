/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The comments panel on one file.
 *
 * @spec openspec/changes/file-comments-in-the-files-browser/specs/files-browser/spec.md
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnFileComments from '../../src/components/CnFilesBrowser/CnFileComments.vue'
import { multistatus } from '../fixtures/commentsMultistatus.js'

jest.mock('@nextcloud/auth', () => ({ __esModule: true, getCurrentUser: () => ({ uid: 'karin' }) }))

const STUBS = { NcDateTime: { props: ['timestamp'], template: '<time>{{ timestamp }}</time>' } }
const KARIN = { id: '9', message: 'Signed copy attached', actorId: 'karin', name: 'Karin de Wit', at: 'Fri, 04 Dec 2026 14:30:00 GMT' }
const LARS = { id: '7', message: 'First look', actorId: 'lars', name: 'Lars de Koning', at: 'Mon, 30 Nov 2026 09:00:00 GMT' }

/**
 * A client whose REPORT answers with `report` (a function, so it may throw).
 *
 * @param {Function} report The REPORT handler.
 * @param {object} [more] Other handlers by method.
 * @return {object} The client.
 */
function client(report, more = {}) {
	return {
		root: 'panel',
		async request(request) {
			return request.method === 'REPORT' ? report(request) : more[request.method](request)
		},
	}
}

describe('CnFileComments', () => {
	it('lists the comments newest first with author and text, and deletes only the reader\'s own', async () => {
		const wrapper = mount(CnFileComments, {
			props: { fileId: 42, client: client(() => ({ status: 207, data: multistatus([LARS, KARIN]) })) },
			global: { stubs: STUBS },
		})
		await flushPromises()
		const items = wrapper.findAll('[data-testid="cn-file-comments-item"]')
		expect(items).toHaveLength(2)
		expect(items[0].text()).toContain('Karin de Wit')
		expect(items[0].text()).toContain('Signed copy attached')
		expect(items[1].text()).toContain('Lars de Koning')
		expect(items[0].find('[data-testid="cn-file-comments-delete"]').exists()).toBe(true)
		expect(items[1].find('[data-testid="cn-file-comments-delete"]').exists()).toBe(false)
		expect(wrapper.emitted('count')[0]).toEqual([2])
		wrapper.unmount()
	})

	it('shows the empty state for a file nobody commented on', async () => {
		const wrapper = mount(CnFileComments, { props: { fileId: 42, client: client(() => ({ status: 207, data: multistatus([]) })) }, global: { stubs: STUBS } })
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-file-comments-empty"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-file-comments-read-error"]').exists()).toBe(false)
		wrapper.unmount()
	})

	it('draws a failed read as an error with a retry, never as the empty state', async () => {
		let fail = true
		const report = () => {
			if (fail) {
				throw Object.assign(new Error('down'), { status: 503 })
			}
			return { status: 207, data: multistatus([LARS]) }
		}
		const wrapper = mount(CnFileComments, { props: { fileId: 42, client: client(report) }, global: { stubs: STUBS } })
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-file-comments-read-error"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="cn-file-comments-empty"]').exists()).toBe(false)
		fail = false
		await wrapper.find('[data-testid="cn-file-comments-retry"]').trigger('click')
		await flushPromises()
		expect(wrapper.findAll('[data-testid="cn-file-comments-item"]')).toHaveLength(1)
		wrapper.unmount()
	})

	it('adds a posted comment as the server stored it', async () => {
		const c = client(() => ({ status: 207, data: multistatus([LARS]) }), {
			POST: () => ({ status: 201, data: '', headers: { 'content-location': '/remote.php/dav/comments/files/42/9' } }),
			PROPFIND: () => ({ status: 207, data: multistatus([KARIN]) }),
		})
		const wrapper = mount(CnFileComments, { props: { fileId: 42, client: c }, global: { stubs: STUBS } })
		await flushPromises()
		wrapper.vm.draft = 'Signed copy attached'
		await wrapper.vm.post()
		await flushPromises()
		const items = wrapper.findAll('[data-testid="cn-file-comments-item"]')
		expect(items).toHaveLength(2)
		expect(items[0].text()).toContain('Karin de Wit')
		expect(wrapper.vm.draft).toBe('')
		expect(wrapper.emitted('count').at(-1)).toEqual([2])
		wrapper.unmount()
	})

	it('says so when a delete is refused', async () => {
		const c = client(() => ({ status: 207, data: multistatus([KARIN]) }), {
			DELETE: () => ({ status: 403, data: '' }),
		})
		const wrapper = mount(CnFileComments, { props: { fileId: 42, client: c }, global: { stubs: STUBS } })
		await flushPromises()
		await wrapper.find('[data-testid="cn-file-comments-delete"]').trigger('click')
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-file-comments-delete-error"]').exists()).toBe(true)
		expect(wrapper.findAll('[data-testid="cn-file-comments-item"]')).toHaveLength(1)
		wrapper.unmount()
	})
})
