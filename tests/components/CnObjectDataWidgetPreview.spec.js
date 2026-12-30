/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnObjectDataWidget in a widget picker's miniature (shared-widget-gallery
 * task 1.3): content.sampleObject through content.sampleSchema, no read.
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnObjectDataWidget from '../../src/components/CnObjectDataWidget/CnObjectDataWidget.vue'

const sampleSchema = { title: 'Case', properties: { title: { type: 'string', title: 'Title' }, owner: { type: 'string', title: 'Owner' } } }
const sampleObject = { title: 'Building permit, 4 Main Street', owner: 'Jan de Vries' }

/** The widget the preview draws (findAllComponents leaves the mounted one out). */
function inner(wrapper) {
	const found = wrapper.findAllComponents({ name: 'CnObjectDataWidget' })
	expect(found).toHaveLength(1)
	expect(found[0].vm).not.toBe(wrapper.vm)
	return found[0]
}

describe('CnObjectDataWidget preview', () => {
	afterEach(() => jest.restoreAllMocks())

	it('shows the sample object read-only without reading anything', async () => {
		const get = jest.spyOn(axios, 'get').mockResolvedValue({ data: {} })
		const wrapper = mount(CnObjectDataWidget, {
			props: { preview: true, content: { title: 'Details', columns: 2, sampleSchema, sampleObject } },
		})
		await flushPromises()
		expect(get).not.toHaveBeenCalled()
		const widget = inner(wrapper)
		expect(widget.attributes('data-testid')).toBe('cn-object-data-widget-preview')
		expect(widget.props('editable')).toBe(false)
		expect(widget.props('showActions')).toBe(false)
		expect(widget.props('columns')).toBe(2)
		expect(widget.props('preview')).toBe(false)
		expect(wrapper.text()).toContain('Details')
		expect(wrapper.text()).toContain('Building permit, 4 Main Street')
		expect(wrapper.text()).toContain('Jan de Vries')
	})

	it('keeps the default title and columns when the sample names none', async () => {
		const wrapper = mount(CnObjectDataWidget, { props: { preview: true, content: {} } })
		await flushPromises()
		expect(inner(wrapper).props('title')).toBe('Data')
		expect(inner(wrapper).props('columns')).toBe(3)
	})
})
