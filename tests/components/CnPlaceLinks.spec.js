import axios from '@nextcloud/axios'
/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnPlaceLinks shows an object's links to places in the same Nextcloud:
 * a reference preview when a provider knows the target, else a plain link;
 * an "Open in new tab" action on every link; "No access" when the viewer may
 * not open it; and, when editable, adds (picker or paste), relabels and removes.
 *
 * @spec openspec/changes/agenda-item-links/specs/agenda-item-links/spec.md
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnPlaceLinks from '../../src/components/CnPlaceLinks/CnPlaceLinks.vue'
import { pickPlaceLink } from '../../src/components/CnPlaceLinks/linkPicker.js'

jest.mock('../../src/components/CnPlaceLinks/linkPicker.js', () => ({ pickPlaceLink: jest.fn() }))
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({
	getRootUrl: () => '/nextcloud',
	generateOcsUrl: (path) => '/nextcloud/ocs/v2.php' + path,
}))

const link = (over = {}) => ({ label: 'Incidents dashboard', path: '/apps/dashboard/', newTab: false, ...over })

/**
 * Answer the reference resolve call with a reference for the link's address.
 *
 * @param {object|null} reference The reference to answer, or null for none.
 */
function resolvesTo(reference) {
	axios.get.mockImplementation((url, { params }) => Promise.resolve({
		data: { ocs: { data: { references: { [params.reference]: reference } } } },
	}))
}

describe('CnPlaceLinks', () => {
	beforeEach(() => {
		axios.get.mockReset()
		pickPlaceLink.mockReset()
	})

	it('shows a link no provider knows as its label, in the same tab', async () => {
		resolvesTo(null)
		const w = mount(CnPlaceLinks, { props: { modelValue: [link()] } })
		await flushPromises()
		const a = w.find('a.cn-place-links__link')
		expect(a.text()).toBe('Incidents dashboard')
		expect(a.attributes('href')).toBe('/nextcloud/apps/dashboard/')
		expect(a.attributes('target')).toBeUndefined()
	})

	it('shows the provider preview when a reference resolves', async () => {
		resolvesTo({ richObjectType: 'deck-board', richObject: {}, accessible: true })
		const w = mount(CnPlaceLinks, { props: { modelValue: [link()] } })
		await flushPromises()
		expect(w.findComponent({ name: 'NcReferenceWidget' }).exists()).toBe(true)
		expect(w.find('a.cn-place-links__link').exists()).toBe(false)
	})

	it('marks a link the viewer may not open and keeps it as a plain link', async () => {
		resolvesTo({ accessible: false })
		const w = mount(CnPlaceLinks, { props: { modelValue: [link()] } })
		await flushPromises()
		expect(w.find('[data-testid="cn-place-links-no-access"]').text()).toBe('No access')
		expect(w.find('a.cn-place-links__link').exists()).toBe(true)
	})

	it('opens in a new tab when the link asks for it, and always offers Open in new tab', async () => {
		resolvesTo(null)
		const w = mount(CnPlaceLinks, { props: { modelValue: [link({ newTab: true })] } })
		await flushPromises()
		expect(w.find('a.cn-place-links__link').attributes('target')).toBe('_blank')
		const more = w.find('a.cn-place-links__new-tab')
		expect(more.text()).toBe('Open in new tab')
		expect(more.attributes('target')).toBe('_blank')
	})

	it('does not ask the server to resolve when resolving is off', async () => {
		mount(CnPlaceLinks, { props: { modelValue: [link()], resolveReferences: false } })
		await flushPromises()
		expect(axios.get).not.toHaveBeenCalled()
	})

	it('offers no editing controls to a reader', () => {
		resolvesTo(null)
		const w = mount(CnPlaceLinks, { props: { modelValue: [link()] } })
		expect(w.find('[data-testid="cn-place-links-pick"]').exists()).toBe(false)
		expect(w.find('[data-testid="cn-place-links-remove"]').exists()).toBe(false)
	})

	it('adds a picked link as a path relative to the web root', async () => {
		resolvesTo(null)
		pickPlaceLink.mockResolvedValue(window.location.origin + '/nextcloud/apps/deck/board/3')
		const w = mount(CnPlaceLinks, { props: { modelValue: [], editable: true } })
		await w.vm.pickLink()
		expect(w.emitted('update:modelValue')[0][0]).toEqual([{ label: '', path: '/apps/deck/board/3', newTab: false }])
	})

	it('stores the title Nextcloud resolves as the label of a picked link', async () => {
		resolvesTo({ openGraphObject: { name: 'Board 3' } })
		pickPlaceLink.mockResolvedValue(window.location.origin + '/nextcloud/apps/deck/board/3')
		const w = mount(CnPlaceLinks, { props: { modelValue: [], editable: true } })
		await w.vm.pickLink()
		expect(w.emitted('update:modelValue')[0][0]).toEqual([{ label: 'Board 3', path: '/apps/deck/board/3', newTab: false }])
	})

	it('does not add a path the list already holds', () => {
		resolvesTo(null)
		const w = mount(CnPlaceLinks, { props: { modelValue: [link()], editable: true } })
		w.vm.addLink(window.location.origin + '/nextcloud/apps/dashboard/')
		expect(w.emitted('update:modelValue')).toBeUndefined()
	})

	it('names the paste button apart from the picker button', () => {
		resolvesTo(null)
		const w = mount(CnPlaceLinks, { props: { modelValue: [], editable: true } })
		expect(w.find('[data-testid="cn-place-links-add-pasted"]').attributes('aria-label')).toBe('Add pasted link')
	})

	it('adds nothing when the picker is closed', async () => {
		pickPlaceLink.mockRejectedValue(new Error('closed'))
		const w = mount(CnPlaceLinks, { props: { modelValue: [], editable: true } })
		await w.vm.pickLink()
		expect(w.emitted('update:modelValue')).toBeUndefined()
	})

	it('adds a pasted address of another site unchanged, so the server can refuse it', () => {
		const w = mount(CnPlaceLinks, { props: { modelValue: [], editable: true } })
		w.vm.pasted = 'https://example.org/x'
		w.vm.addPasted()
		expect(w.emitted('update:modelValue')[0][0][0].path).toBe('https://example.org/x')
		expect(w.vm.pasted).toBe('')
	})

	it('changes the label and the new-tab option of one link, and removes a link', () => {
		resolvesTo(null)
		const two = [link(), link({ label: 'Other', path: '/apps/files/' })]
		const w = mount(CnPlaceLinks, { props: { modelValue: two, editable: true } })
		w.vm.changeLink(1, { label: 'Files', newTab: true })
		expect(w.emitted('update:modelValue')[0][0][1]).toEqual({ label: 'Files', path: '/apps/files/', newTab: true })
		expect(w.emitted('update:modelValue')[0][0][0]).toEqual(two[0])
		w.vm.removeLink(0)
		expect(w.emitted('update:modelValue')[1][0]).toEqual([two[1]])
	})

	it('gives a stored path that is not on this instance no address and does not resolve it', async () => {
		resolvesTo(null)
		const stored = [
			link({ path: 'javascript:alert(1)' }),
			link({ path: '//evil.example/x' }),
			link({ path: '/\\evil.example/x' }),
			link({ path: 'https://example.org/x' }),
		]
		const w = mount(CnPlaceLinks, { props: { modelValue: stored } })
		await flushPromises()
		const anchors = w.findAll('a.cn-place-links__link')
		expect(anchors).toHaveLength(4)
		anchors.forEach((a) => expect(a.attributes('href')).toBeUndefined())
		expect(w.find('a.cn-place-links__new-tab').exists()).toBe(false)
		expect(axios.get).not.toHaveBeenCalled()
	})

	it('shows the title Nextcloud resolves when a link has no label of its own', async () => {
		resolvesTo({ openGraphObject: { name: 'Sales dashboard' } })
		const w = mount(CnPlaceLinks, { props: { modelValue: [link({ label: '' })] } })
		await flushPromises()
		expect(w.find('a.cn-place-links__link').text()).toBe('Sales dashboard')
	})

	it('refuses to add past the limit and says so', () => {
		resolvesTo(null)
		const w = mount(CnPlaceLinks, { props: { modelValue: [link(), link({ path: '/b' })], editable: true, max: 2 } })
		w.vm.addLink('/apps/files/')
		expect(w.emitted('update:modelValue')).toBeUndefined()
		expect(w.find('[data-testid="cn-place-links-limit"]').text()).toBe('At most 2 links can be added')
	})
})
