/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnPageRenderer names the page, and the record a detail page reports, in
 * the tab title (WCAG 2.4.2 Page titled, pipelinq#4429).
 *
 * @spec openspec/changes/page-titles-name-the-page/specs/page-titles/spec.md
 */

jest.mock('../../src/store/index.js', () => ({
	__esModule: true,
	useObjectStore: () => ({ registerObjectType: jest.fn() }),
	createObjectStore: () => () => ({ registerObjectType: jest.fn() }),
}))

const { mount, flushPromises } = require('@vue/test-utils')
const { reactive } = require('vue')

const CnPageRenderer = require('../../src/components/CnPageRenderer/CnPageRenderer.vue').default

// Stands in for a detail page: it reports a record through the provide,
// the name it has loaded so far.
const loaded = reactive({ name: '' })
const RecordStub = {
	name: 'RecordStub',
	inject: { cnDocumentTitle: { default: null } },
	computed: {
		recordName() {
			return loaded.name
		},
	},
	watch: {
		recordName: {
			immediate: true,
			handler(name) {
				this.cnDocumentTitle?.setRecord(name)
			},
		},
	},
	template: '<div class="record-stub" />',
}

const PlainStub = { name: 'PlainStub', template: '<div class="plain-stub" />' }

const manifest = {
	version: '1.0.0',
	menu: [],
	pages: [
		{ id: 'Clients', route: '/clients', type: 'custom', title: 'Residents and businesses', component: 'Plain' },
		{ id: 'ClientDetail', route: '/clients/:id', type: 'custom', title: 'Client', component: 'Record' },
		{ id: 'Untitled', route: '/untitled', type: 'custom', component: 'Plain' },
	],
}

function mountOn(route, translate = (key) => key) {
	return mount(CnPageRenderer, {
		provide: {
			cnManifest: manifest,
			cnCustomComponents: { Plain: PlainStub, Record: RecordStub },
			cnTranslate: translate,
		},
		mocks: { $route: route },
	})
}

describe('CnPageRenderer tab title', () => {
	beforeEach(() => {
		document.title = 'Pipelinq - Nextcloud'
		loaded.name = ''
	})

	it('names the page in front of the Nextcloud title (REQ-PGT-001)', async () => {
		mountOn(reactive({ name: 'Clients', params: {} }))
		await flushPromises()
		expect(document.title).toBe('Residents and businesses - Pipelinq - Nextcloud')
	})

	it('translates the page title', async () => {
		mountOn(reactive({ name: 'Clients', params: {} }), (key) => (key === 'Residents and businesses' ? 'Inwoners en bedrijven' : key))
		await flushPromises()
		expect(document.title).toBe('Inwoners en bedrijven - Pipelinq - Nextcloud')
	})

	it('names the record a detail page reports, and drops it on another page (REQ-PGT-002)', async () => {
		const route = reactive({ name: 'ClientDetail', params: { id: 'c1' } })
		mountOn(route)
		await flushPromises()
		expect(document.title).toBe('Client - Pipelinq - Nextcloud')

		loaded.name = 'Slagerij Van der Berg'
		await flushPromises()
		expect(document.title).toBe('Slagerij Van der Berg - Client - Pipelinq - Nextcloud')

		route.name = 'Clients'
		route.params = {}
		await flushPromises()
		expect(document.title).toBe('Residents and businesses - Pipelinq - Nextcloud')
	})

	it('leaves the title alone on a page without a title', async () => {
		mountOn(reactive({ name: 'Untitled', params: {} }))
		await flushPromises()
		expect(document.title).toBe('Pipelinq - Nextcloud')
	})

	it('keeps the environment prefix and puts back the title it found when it unmounts (REQ-PGT-003)', async () => {
		document.title = '[ACC] Pipelinq - Nextcloud'
		const wrapper = mountOn(reactive({ name: 'Clients', params: {} }))
		await flushPromises()
		expect(document.title).toBe('[ACC] Residents and businesses - Pipelinq - Nextcloud')

		wrapper.unmount()
		expect(document.title).toBe('[ACC] Pipelinq - Nextcloud')
	})
})
