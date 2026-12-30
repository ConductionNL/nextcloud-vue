import axios from '@nextcloud/axios'
/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnFilePair: the redacted copy and the original of a record, one shown at a
 * time, and the findings of the redacted copy with kept and rejected counts
 * (OpenCatalogi's redaction page, opencatalogi#4124).
 */
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnFilePair from '../../src/components/CnFilePair/CnFilePair.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path, vars = {}) => '/index.php' + path.replace(/\{(\w+)\}/g, (_, k) => vars[k]) }))

const CONTENT = {
	load: { url: '/apps/openregister/api/objects/woo/assessment/a-1' },
	files: [
		{ key: 'redacted', label: 'Redacted version', path: 'anonymizedDocument' },
		{ key: 'original', label: 'Original', path: 'document' },
	],
	findings: {
		url: '/apps/openregister/api/entity-relations',
		file: 'redacted',
		labelField: 'entityName',
		statusField: 'status',
		keptValues: ['confirmed'],
		rejectedValues: ['rejected'],
		link: '/apps/openregister/entities/{entityId}',
	},
}

/** Let the requests settle. */
async function flush() {
	for (let i = 0; i < 6; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
		await nextTick()
	}
}

beforeEach(() => {
	axios.get.mockReset()
	axios.get.mockImplementation((url) => Promise.resolve({
		data: url.includes('entity-relations')
			? { results: [
					{ id: 1, entityName: 'J. Jansen', status: 'confirmed', entityId: 9 },
					{ id: 2, entityName: 'Kerkstraat 1', status: 'rejected', entityId: 10 },
					{ id: 3, entityName: 'BSN', status: 'confirmed' },
				] }
			: { id: 'a-1', anonymizedDocument: 42, document: '41' },
	}))
})

describe('CnFilePair', () => {
	it('shows the first file and switches to the other', async () => {
		const wrapper = mount(CnFilePair, { props: { content: CONTENT } })
		await flush()
		expect(wrapper.find('img').attributes('src')).toContain('fileId=42')
		await wrapper.find('[data-testid="cn-file-pair-switch-original"]').trigger('click')
		expect(wrapper.find('img').attributes('src')).toContain('fileId=41')
		expect(wrapper.find('a').attributes('href')).toBe('/index.php/f/41')
	})

	it('reads the findings of the redacted file and counts kept and rejected', async () => {
		const wrapper = mount(CnFilePair, { props: { content: CONTENT } })
		await flush()
		expect(axios.get).toHaveBeenCalledWith('/index.php/apps/openregister/api/entity-relations', { params: { fileId: '42' } })
		expect(wrapper.findAll('.cn-file-pair__row')).toHaveLength(3)
		expect(wrapper.find('[data-testid="cn-file-pair-counts"]').text()).toBe('2 kept · 1 rejected')
	})

	it('links a finding only when its path has a value', async () => {
		const wrapper = mount(CnFilePair, { props: { content: CONTENT } })
		await flush()
		const rows = wrapper.findAll('.cn-file-pair__row')
		expect(rows[0].find('a').attributes('href')).toBe('/index.php/apps/openregister/entities/9')
		expect(rows[2].find('a').exists()).toBe(false)
	})

	it('says there is no file when the record has none for a version', async () => {
		axios.get.mockImplementation(() => Promise.resolve({ data: { id: 'a-2', document: 41 } }))
		const wrapper = mount(CnFilePair, { props: { content: CONTENT } })
		await flush()
		expect(wrapper.find('[data-testid="cn-file-pair-none"]').exists()).toBe(true)
		expect(axios.get).toHaveBeenCalledTimes(1)
	})

	it('takes a record passed in without loading it', async () => {
		const wrapper = mount(CnFilePair, { props: { content: { files: CONTENT.files, record: { anonymizedDocument: 5 } } } })
		await flush()
		expect(axios.get).not.toHaveBeenCalled()
		expect(wrapper.find('img').attributes('src')).toContain('fileId=5')
	})

	it('says so when the record cannot be loaded', async () => {
		axios.get.mockImplementation(() => Promise.reject(new Error('boom')))
		const wrapper = mount(CnFilePair, { props: { content: CONTENT } })
		await flush()
		expect(wrapper.text()).toContain('The files could not be loaded.')
	})

	it('uses the object a detail page loaded when content names no record or load', async () => {
		const content = { files: CONTENT.files, findings: CONTENT.findings }
		const wrapper = mount(CnFilePair, { props: { content, objectData: { anonymizedDocument: 42, document: 41 } } })
		await flush()
		expect(wrapper.find('img').attributes('src')).toContain('fileId=42')
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(axios.get).toHaveBeenCalledWith('/index.php/apps/openregister/api/entity-relations', { params: { fileId: '42' } })
	})

	it('shows the file once the detail page object arrives', async () => {
		const wrapper = mount(CnFilePair, { props: { content: { files: CONTENT.files }, objectData: null } })
		await flush()
		expect(wrapper.find('[data-testid="cn-file-pair-none"]').exists()).toBe(true)
		await wrapper.setProps({ objectData: { anonymizedDocument: 7 } })
		await flush()
		expect(wrapper.find('img').attributes('src')).toContain('fileId=7')
	})
})
