/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnPartyPicker: one search field over people, organisations and contacts
 * (dossiq's InitiatorPicker, board DqNieuweZaak "Aanvrager"; pipelinq and
 * shillinq reuse it for clients).
 *
 * @spec openspec/changes/party-picker/specs/party-picker/spec.md#requirement-one-search-field-over-several-kinds-of-party
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnPartyPicker from '../../src/components/CnPartyPicker/CnPartyPicker.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (p) => `/nc${p}` }))

const SOURCES = [
	{ id: 'person', register: 'dossiq', schema: 'brpPerson', label: 'Resident', title: '{firstName} {lastName}', secondary: '{residence.street} {residence.houseNumber}' },
	{ id: 'company', register: 'dossiq', schema: 'kvkCompany', label: 'Organisation', title: '{tradeName}', secondary: 'KvK {sourceId}' },
	{ id: 'contact', type: 'contacts', label: 'Contact' },
]

const SearchSelect = {
	name: 'CnSearchSelect',
	props: ['inputId', 'modelValue', 'options', 'inputLabel', 'placeholder', 'loading', 'filterable', 'clearable'],
	emits: ['update:modelValue', 'search'],
	template: '<div class="ss" />',
}

/**
 * Mount the picker.
 *
 * @param {object} props Props.
 * @return {import('@vue/test-utils').VueWrapper} The picker.
 */
function mountPicker(props = {}) {
	return mount(CnPartyPicker, {
		props: { sources: SOURCES, inputLabel: 'Requester', placeholder: 'Name, BSN, trade name or KvK number', ...props },
		global: { stubs: { CnSearchSelect: SearchSelect }, provide: { cnTranslate: (k) => ({ Resident: 'Inwoner', Organisation: 'Organisatie' })[k] ?? k } },
	})
}

beforeEach(() => {
	jest.useFakeTimers()
	axios.get.mockReset()
	axios.post.mockReset()
	axios.get.mockImplementation((url) => {
		if (url.endsWith('/brpPerson')) {
			return Promise.resolve({ data: { results: [{ id: 'p1', firstName: 'Henk', lastName: 'Visser', residence: { street: 'Beukenlaan', houseNumber: '3' } }] } })
		}
		if (url.endsWith('/kvkCompany')) {
			return Promise.resolve({ data: { results: [{ id: 'c1', tradeName: 'Visser Bouw B.V.', sourceId: '24157431' }] } })
		}
		if (url.endsWith('/brpPerson/p9')) {
			return Promise.resolve({ data: { id: 'p9', firstName: 'Sanne', lastName: 'de Vries' } })
		}
		return Promise.reject(new Error('404'))
	})
	axios.post.mockResolvedValue({ data: { contacts: [{ id: 'k1', fullName: 'Anouk Visser', emailAddresses: ['anouk@example.org'] }] } })
})

afterEach(() => {
	jest.useRealTimers()
})

describe('CnPartyPicker', () => {
	it('searches every source at once and lists the rows with a kind and a second line', async () => {
		const w = mountPicker()
		w.findComponent(SearchSelect).vm.$emit('search', 'Visser')
		jest.advanceTimersByTime(300)
		await flushPromises()
		const [personUrl, { params }] = axios.get.mock.calls.find(([url]) => url.endsWith('/brpPerson'))
		expect(personUrl).toBe('/nc/apps/openregister/api/objects/dossiq/brpPerson')
		expect(params).toEqual({ _search: 'Visser', _limit: 8 })
		expect(axios.post).toHaveBeenCalledWith('/nc/contactsmenu/contacts', { filter: 'Visser' })
		const options = w.findComponent(SearchSelect).props('options')
		expect(options.map((o) => [o.id, o.label, o.secondary])).toEqual([
			['p1', 'Henk Visser', 'Inwoner · Beukenlaan 3'],
			['c1', 'Visser Bouw B.V.', 'Organisatie · KvK 24157431'],
			['k1', 'Anouk Visser', 'Contact · anouk@example.org'],
		])
		expect(w.findComponent(SearchSelect).props('placeholder')).toBe('Name, BSN, trade name or KvK number')
	})

	it('puts the second line template through the host translate before filling it', async () => {
		const w = mount(CnPartyPicker, {
			props: { sources: [{ id: 'company', register: 'dossiq', schema: 'kvkCompany', label: 'Organisation', title: '{tradeName}', secondary: 'CoC {sourceId}' }], inputLabel: 'Requester' },
			global: { stubs: { CnSearchSelect: SearchSelect }, provide: { cnTranslate: (k) => ({ Organisation: 'Organisatie', 'CoC {sourceId}': 'KvK {sourceId}' })[k] ?? k } },
		})
		w.findComponent(SearchSelect).vm.$emit('search', 'Visser')
		jest.advanceTimersByTime(300)
		await flushPromises()
		expect(w.findComponent(SearchSelect).props('options').map((o) => o.secondary)).toEqual(['Organisatie · KvK 24157431'])
	})

	it('does not search below the minimum length', async () => {
		const w = mountPicker()
		w.findComponent(SearchSelect).vm.$emit('search', 'V')
		jest.advanceTimersByTime(300)
		await flushPromises()
		expect(axios.get).not.toHaveBeenCalled()
	})

	it('emits the id and the whole choice', async () => {
		const w = mountPicker()
		w.findComponent(SearchSelect).vm.$emit('search', 'Visser')
		jest.advanceTimersByTime(300)
		await flushPromises()
		w.findComponent(SearchSelect).vm.$emit('update:modelValue', 'c1')
		expect(w.emitted('update:modelValue')[0]).toEqual(['c1'])
		expect(w.emitted('select')[0][0]).toMatchObject({ source: 'company', id: 'c1', label: 'Visser Bouw B.V.' })
		w.findComponent(SearchSelect).vm.$emit('update:modelValue', null)
		expect(w.emitted('select')[1][0]).toBeNull()
	})

	it('names a value it does not list by looking it up in the sources', async () => {
		const w = mountPicker({ modelValue: 'p9' })
		await flushPromises()
		expect(w.findComponent(SearchSelect).props('modelValue')).toMatchObject({ id: 'p9', label: 'Sanne de Vries' })
	})

	it('takes a given name without a lookup', async () => {
		const w = mountPicker({ modelValue: 'p9', selectedLabel: 'S. de Vries' })
		await flushPromises()
		expect(axios.get).not.toHaveBeenCalled()
		expect(w.findComponent(SearchSelect).props('modelValue')).toMatchObject({ label: 'S. de Vries' })
	})

	it('says a refused term under the field instead of showing nothing', async () => {
		axios.get.mockImplementation((url) => (url.endsWith('/brpPerson')
			? Promise.reject({ response: { status: 400, data: { error: 'Unclosed bracket at position 7.' } } })
			: Promise.resolve({ data: { results: [] } })))
		const w = mountPicker()
		w.findComponent(SearchSelect).vm.$emit('search', 'Visser (')
		jest.advanceTimersByTime(300)
		await flushPromises()
		expect(w.find('[data-testid="cn-party-picker-refusal"]').text()).toBe('This search could not be read. Unclosed bracket at position 7.')

		axios.get.mockResolvedValue({ data: { results: [] } })
		w.findComponent(SearchSelect).vm.$emit('search', 'Visser')
		jest.advanceTimersByTime(300)
		await flushPromises()
		expect(w.find('[data-testid="cn-party-picker-refusal"]').exists()).toBe(false)
	})

	it('names a source that could not be searched', async () => {
		axios.post.mockRejectedValue({ response: { status: 404, data: '<html>' } })
		axios.get.mockResolvedValue({ data: { results: [] } })
		const w = mountPicker()
		w.findComponent(SearchSelect).vm.$emit('search', 'zzz')
		jest.advanceTimersByTime(300)
		await flushPromises()
		const notes = w.findAll('[data-testid="cn-party-picker-unavailable"]')
		expect(notes).toHaveLength(1)
		expect(notes[0].text()).toBe('Contact could not be searched, so this list may be incomplete.')
	})

	it('sends a term the source looks up exactly to its lookup as a POST, not as free text', async () => {
		const sources = [{ ...SOURCES[0], lookup: { url: '/apps/dossiq/api/people/lookup', when: '^[0-9]{9}$' } }]
		axios.post.mockResolvedValue({ data: { results: [{ id: 'p9', firstName: 'Sanne', lastName: 'de Vries', residence: { street: 'Lindelaan', houseNumber: '14' } }] } })
		const w = mountPicker({ sources })
		w.findComponent(SearchSelect).vm.$emit('search', '999990627')
		jest.advanceTimersByTime(300)
		await flushPromises()
		expect(axios.post).toHaveBeenCalledWith('/nc/apps/dossiq/api/people/lookup', { term: '999990627' })
		expect(axios.get.mock.calls.find(([url]) => url.endsWith('/brpPerson'))).toBeUndefined()
		expect(w.findComponent(SearchSelect).props('options').map((o) => o.label)).toEqual(['Sanne de Vries'])
	})

	it('shows the notice an exact lookup answers under the field, such as no registry connected', async () => {
		const sources = [{ ...SOURCES[0], lookup: { url: '/apps/dossiq/api/companies/lookup', when: '^[0-9]{8}$' } }]
		axios.post.mockResolvedValue({ data: { results: [], notice: 'No company registry is connected.' } })
		const w = mountPicker({ sources })
		w.findComponent(SearchSelect).vm.$emit('search', '12345678')
		jest.advanceTimersByTime(300)
		await flushPromises()
		const notes = w.findAll('[data-testid="cn-party-picker-notice"]')
		expect(notes).toHaveLength(1)
		expect(notes.at(0).text()).toBe('No company registry is connected.')
		axios.post.mockResolvedValue({ data: { results: [] } })
		w.findComponent(SearchSelect).vm.$emit('search', '87654321')
		jest.advanceTimersByTime(300)
		await flushPromises()
		expect(w.findAll('[data-testid="cn-party-picker-notice"]')).toHaveLength(0)
	})

	it('searches a term the lookup does not match as free text', async () => {
		const sources = [{ ...SOURCES[0], lookup: { url: '/apps/dossiq/api/people/lookup', when: '^[0-9]{9}$' } }]
		const w = mountPicker({ sources })
		w.findComponent(SearchSelect).vm.$emit('search', 'Visser')
		jest.advanceTimersByTime(300)
		await flushPromises()
		expect(axios.post).not.toHaveBeenCalled()
		expect(axios.get.mock.calls.find(([url]) => url.endsWith('/brpPerson'))).toBeDefined()
	})

	it('hands its input id to the search, so a form label names it', () => {
		expect(mountPicker({ inputId: 'cn-form-requester' }).findComponent({ name: 'CnSearchSelect' }).props('inputId')).toBe('cn-form-requester')
	})
})
