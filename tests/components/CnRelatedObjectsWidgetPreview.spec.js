/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnRelatedObjectsWidget in a widget picker's miniature (shared-widget-gallery
 * task 1.3): content.sampleSections as handed-in sections, no request.
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnRelatedObjectsWidget from '../../src/components/CnRelatedObjectsWidget/CnRelatedObjectsWidget.vue'

const sampleSections = [
	{ key: 'cases', label: 'Cases', items: [{ id: 's1', title: 'Building permit, 4 Main Street' }, { id: 's2', title: 'Report about a street light' }] },
]

/** The widget the preview draws (findAllComponents leaves the mounted one out). */
function inner(wrapper) {
	const found = wrapper.findAllComponents({ name: 'CnRelatedObjectsWidget' })
	expect(found).toHaveLength(1)
	expect(found[0].vm).not.toBe(wrapper.vm)
	return found[0]
}

describe('CnRelatedObjectsWidget preview', () => {
	afterEach(() => jest.restoreAllMocks())

	it('draws the sample sections without reading the object\'s relations', async () => {
		const get = jest.spyOn(axios, 'get').mockResolvedValue({ data: {} })
		const wrapper = mount(CnRelatedObjectsWidget, {
			props: { preview: true, register: 'r', schema: 's', objectId: 'abc', content: { title: 'Linked', sampleSections } },
		})
		await flushPromises()
		expect(get).not.toHaveBeenCalled()
		const widget = inner(wrapper)
		expect(widget.attributes('data-testid')).toBe('cn-related-objects-widget-preview')
		expect(widget.props('extraSections')).toEqual(sampleSections)
		expect(widget.props('showObjects')).toBe(false)
		expect(widget.props('showFiles')).toBe(false)
		expect(widget.props('showIntegrations')).toBe(false)
		expect(widget.props('preview')).toBe(false)
		expect(wrapper.text()).toContain('Linked')
		expect(wrapper.text()).toContain('Building permit, 4 Main Street')
	})

	it('keeps the default title when the sample names none', async () => {
		const wrapper = mount(CnRelatedObjectsWidget, { props: { preview: true, content: { sampleSections: [] } } })
		await flushPromises()
		expect(inner(wrapper).props('title')).toBe('Related')
	})
})
