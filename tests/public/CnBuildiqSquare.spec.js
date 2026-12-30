/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnBuildiqSquare (shared-widget-gallery REQ-SWG-015, REQ-SWG-016).
 */

import { mount } from '@vue/test-utils'
import CnBuildiqSquare from '../../src/public/components/CnBuildiqSquare.vue'

const actions = [
	{ key: 'edit', label: 'Pagina bewerken' },
	{ key: 'add', label: 'Widget toevoegen…', disabled: true },
	{ key: 'menu', label: 'Menu…' },
	{ key: 'pages', label: 'Alle pagina\'s', href: '/paginas' },
]

/**
 * @param {object} props Props.
 * @return {object} The wrapper.
 */
function mountSquare(props = {}) {
	return mount(CnBuildiqSquare, { props: { available: true, label: 'Bouwen', actions, ...props }, attachTo: document.body })
}

describe('CnBuildiqSquare', () => {
	afterEach(() => {
		document.body.innerHTML = ''
	})

	it('renders nothing unless available', () => {
		const wrapper = mountSquare({ available: false })
		expect(wrapper.html()).toBe('<!--v-if-->')
		expect(document.querySelector('[data-testid="cn-buildiq-square"]')).toBeNull()
	})

	it('an action reaches the host and the menu closes; a link action is a link', async () => {
		const wrapper = mountSquare()
		await wrapper.find('[data-testid="cn-buildiq-square"]').trigger('click')
		expect(wrapper.find('[data-testid="cn-buildiq-square"]').attributes('aria-expanded')).toBe('true')
		expect(wrapper.find('[data-testid="cn-buildiq-square-action-pages"]').attributes('href')).toBe('/paginas')
		await wrapper.find('[data-testid="cn-buildiq-square-action-edit"]').trigger('click')
		expect(wrapper.emitted('action')).toEqual([['edit']])
		expect(wrapper.find('[data-testid="cn-buildiq-square"]').attributes('aria-expanded')).toBe('false')
	})

	it('Down opens on the first item, a disabled item is skipped, Escape returns focus', async () => {
		const wrapper = mountSquare()
		const square = wrapper.find('[data-testid="cn-buildiq-square"]')
		await square.trigger('keydown', { key: 'ArrowDown' })
		await wrapper.vm.$nextTick()
		expect(document.activeElement.dataset.testid).toBe('cn-buildiq-square-action-edit')
		await wrapper.find('[data-testid="cn-buildiq-square-menu"]').trigger('keydown', { key: 'ArrowDown' })
		expect(document.activeElement.dataset.testid).toBe('cn-buildiq-square-action-menu')
		expect(wrapper.find('[data-testid="cn-buildiq-square-action-add"]').attributes('aria-disabled')).toBe('true')
		await wrapper.find('[data-testid="cn-buildiq-square-menu"]').trigger('keydown', { key: 'End' })
		expect(document.activeElement.dataset.testid).toBe('cn-buildiq-square-action-pages')
		await wrapper.find('[data-testid="cn-buildiq-square-menu"]').trigger('keydown', { key: 'Escape' })
		expect(document.activeElement).toBe(square.element)
		expect(square.attributes('aria-expanded')).toBe('false')
	})

	it('Up opens on the last item, and editing shows pressed', async () => {
		const wrapper = mountSquare({ editing: true })
		const square = wrapper.find('[data-testid="cn-buildiq-square"]')
		expect(square.attributes('aria-pressed')).toBe('true')
		await square.trigger('keydown', { key: 'ArrowUp' })
		await wrapper.vm.$nextTick()
		expect(document.activeElement.dataset.testid).toBe('cn-buildiq-square-action-pages')
	})
})
