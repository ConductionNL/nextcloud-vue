/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Sections on one settings target send one GET while it is in flight
 * (dossiq admin #system read /api/settings five times per load).
 *
 * @spec openspec/changes/settings-reads-shared-across-sections/specs/settings-reads-shared-across-sections/spec.md
 * @spec openspec/changes/settings-reads-seeded-from-the-page/specs/settings-reads-seeded-from-the-page/spec.md
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnSettingsFieldsSection from '../../src/components/CnSettingsFieldsSection/CnSettingsFieldsSection.vue'
import { seedSettingsReads } from '../../src/utils/sharedSettingsRead.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), request: jest.fn() } }))

const STUBS = { CnSettingsSection: { template: '<section><slot /></section>' }, CnSettingsField: { props: ['field', 'modelValue'], template: '<span class="field">{{ modelValue }}</span>' } }

/**
 * Mount one section on the app's settings.
 *
 * @param {string} key The field it shows.
 * @param {string} appId The app, one per test so no read stays in flight from another test.
 * @return {object} The wrapper.
 */
function section(key, appId = 'dossiq') {
	return mount(CnSettingsFieldsSection, {
		props: { appId, name: 'Settings', fields: [{ key, label: key, type: 'text' }] },
		global: { stubs: STUBS },
	})
}

/**
 * The GETs sent to a URL ending in the given path.
 *
 * @param {string} path The path.
 * @return {number}
 */
function getsTo(path) {
	return axios.get.mock.calls.filter(([url]) => String(url).endsWith(path)).length
}

describe('CnSettingsFieldsSection shared reads', () => {
	beforeEach(() => {
		axios.get.mockReset()
		axios.request.mockReset()
	})

	it('five sections on the same target send one GET and all fill from it', async () => {
		let release
		axios.get.mockImplementation(() => new Promise((resolve) => {
			release = () => resolve({ data: { a: 'A', b: 'B', c: 'C', d: 'D', e: 'E' } })
		}))
		const wrappers = ['a', 'b', 'c', 'd', 'e'].map((key) => section(key))
		await flushPromises()
		expect(getsTo('/apps/dossiq/api/settings')).toBe(1)
		release()
		await flushPromises()
		expect(wrappers.map((w) => w.vm.form[Object.keys(w.vm.form)[0]])).toEqual(['A', 'B', 'C', 'D', 'E'])
	})

	it('sections on a target the page seeded send no GET and fill from the seed', async () => {
		seedSettingsReads({ '/apps/seeded/api/settings': { a: 'boot-a', b: 'boot-b' } })
		const a = section('a', 'seeded')
		const b = section('b', 'seeded')
		await flushPromises()
		expect(getsTo('/apps/seeded/api/settings')).toBe(0)
		expect(a.vm.form.a).toBe('boot-a')
		expect(b.vm.form.b).toBe('boot-b')
	})

	it('a section mounted after the first read answered reads again', async () => {
		axios.get.mockResolvedValue({ data: { a: 'old' } })
		section('a')
		await flushPromises()
		axios.get.mockResolvedValue({ data: { a: 'new' } })
		const later = section('a')
		await flushPromises()
		expect(getsTo('/apps/dossiq/api/settings')).toBe(2)
		expect(later.vm.form.a).toBe('new')
	})

	it('a quiet reload sends its own GET while another read is in flight', async () => {
		axios.get.mockResolvedValue({ data: { a: 'x' } })
		const first = section('a', 'quiet')
		await flushPromises()
		axios.get.mockReset()
		axios.get.mockImplementation(() => new Promise(() => {}))
		section('a', 'quiet')
		await flushPromises()
		expect(getsTo('/apps/quiet/api/settings')).toBe(1)
		first.vm.load(true)
		await flushPromises()
		expect(getsTo('/apps/quiet/api/settings')).toBe(2)
	})

	it('a failed shared read shows the load error in every joined section', async () => {
		let fail
		axios.get.mockImplementation(() => new Promise((resolve, reject) => {
			fail = () => reject(new Error('down'))
		}))
		const wrappers = [section('a', 'failing'), section('b', 'failing')]
		await flushPromises()
		expect(getsTo('/apps/failing/api/settings')).toBe(1)
		fail()
		await flushPromises()
		expect(wrappers.every((w) => w.vm.loadError !== '')).toBe(true)
	})
})
