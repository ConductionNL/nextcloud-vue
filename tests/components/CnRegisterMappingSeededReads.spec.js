/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A page that already has the registers and the mapped register's schemas
 * (dossiq's admin form answers them in its own request) seeds them, and the
 * mapping then sends neither GET at load (dossiq admin-settings-tabs 2.3:
 * `registers` and `registers/{id}/schemas` were left in #system's first burst).
 *
 * @spec openspec/changes/register-mapping-reads-seeded/specs/register-mapping/spec.md
 */
jest.mock('@nextcloud/l10n', () => ({
	translate: (app, text, params) => String(text).replace(/\{(\w+)\}/g, (_, k) => String((params || {})[k] ?? `{${k}}`)),
	translatePlural: (app, one, many, count) => (count === 1 ? one : many).replace('%n', String(count)),
}))

const { mount } = require('@vue/test-utils')
const CnRegisterMapping = require('../../src/components/CnRegisterMapping/CnRegisterMapping.vue').default
const { seedSettingsReads } = require('../../src/utils/sharedSettingsRead.js')

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const GROUPS = [{ name: 'Configuration', registerConfigKey: 'register', types: [{ slug: 'case', label: 'Case schema' }] }]

function answering() {
	return jest.fn((url) => {
		if (url.includes('/registers/23/schemas')) {
			return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ results: [{ id: 172, title: 'Zaak (server)' }] }) })
		}
		return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ results: [{ id: 23, title: 'dossiq (server)' }] }) })
	})
}

function mountMapping() {
	return mount(CnRegisterMapping, {
		props: { groups: GROUPS, configuration: { register: '23', case_schema: '172' }, look: 'board', boardLayout: 'selects' },
		global: { stubs: { NcNoteCard: { template: '<div class="note"><slot /></div>' } } },
	})
}

async function settle() {
	for (let i = 0; i < 4; i++) {
		await flush()
	}
}

describe('CnRegisterMapping with seeded reads', () => {
	afterEach(() => {
		delete global.fetch
	})

	it('sends no GET for a seeded register list and seeded schemas', async () => {
		seedSettingsReads({
			'/apps/openregister/api/registers': { results: [{ id: 23, title: 'dossiq' }] },
			'/apps/openregister/api/registers/23/schemas': { results: [{ id: 172, title: 'Zaak' }] },
		})
		global.fetch = answering()
		const wrapper = mountMapping()
		await settle()

		expect(global.fetch).not.toHaveBeenCalled()
		expect(wrapper.vm.registers).toEqual([{ id: 23, title: 'dossiq' }])
		expect(wrapper.vm.schemaSelectOptions(0)).toEqual([{ label: 'Zaak', value: '172' }])
		expect(wrapper.vm.registersError).toBeNull()
	})

	it('reads from the server once the seed was used', async () => {
		global.fetch = answering()
		const wrapper = mountMapping()
		await settle()

		const urls = global.fetch.mock.calls.map(([url]) => url)
		expect(urls.some((url) => url.endsWith('/apps/openregister/api/registers'))).toBe(true)
		expect(urls.some((url) => url.includes('/registers/23/schemas'))).toBe(true)
		expect(wrapper.vm.schemaSelectOptions(0)).toEqual([{ label: 'Zaak (server)', value: '172' }])
	})

	it('reports a refused register read as before', async () => {
		global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: 403, statusText: 'Forbidden', json: () => Promise.resolve({}) }))
		const wrapper = mountMapping()
		await settle()

		expect(wrapper.vm.registersError).toBe('The registers could not be loaded: Forbidden')
	})

	it('falls back to the expanded register when the schemas route is missing', async () => {
		global.fetch = jest.fn((url) => {
			if (url.includes('/registers/23/schemas')) {
				return Promise.resolve({ ok: false, status: 404, statusText: 'Not Found', json: () => Promise.resolve({}) })
			}
			if (url.includes('/registers/23?')) {
				return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ schemas: [{ id: 172, title: 'Zaak' }] }) })
			}
			return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ results: [{ id: 23, title: 'dossiq' }] }) })
		})
		const wrapper = mountMapping()
		await settle()

		expect(wrapper.vm.schemaSelectOptions(0)).toEqual([{ label: 'Zaak', value: '172' }])
	})
})
