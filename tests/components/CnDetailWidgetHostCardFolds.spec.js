/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A detail card whose widget says `collapsible` folds to its header, and
 * `collapsed` draws it folded first (dossiq's case task list served folded
 * beside the tabs). A bare widget and a widget without the key stay open.
 *
 * @spec openspec/changes/detail-card-folds/specs/detail-page/spec.md#requirement-a-detail-card-can-fold-to-its-header
 */
import { mount } from '@vue/test-utils'
import CnDetailWidgetHost from '../../src/components/CnDetailWidgetHost/CnDetailWidgetHost.vue'

const Pane = { name: 'Pane', props: ['objectId'], template: '<div class="pane">Two tasks</div>' }

function mountHost(widget = {}, props = {}) {
	return mount(CnDetailWidgetHost, {
		props: {
			widget: { id: 'tasks', type: 'pane', title: 'Tasks', ...widget },
			chrome: 'card',
			objectId: 'case-1',
			object: { id: 'case-1' },
			cnRegistry: { pane: { component: Pane, chrome: 'card' } },
			...props,
		},
		global: { mocks: { t: (_a, s, vars) => (vars ? s.replace('{title}', vars.title) : s) } },
	})
}

const chevron = (w) => w.find('[data-testid="cn-widget-wrapper-collapse"]')
// v-show folds the card body; the rows stay mounted, so the body's display is what tells.
function bodyShown(w) {
	const body = w.find('.cn-widget-wrapper__content')
	return w.find('.pane').exists() && (!body.exists() || body.element.style.display !== 'none')
}

describe('CnDetailWidgetHost: a card that folds to its header', () => {
	it('draws a card served collapsed folded, and opens it on the chevron', async () => {
		const w = mountHost({ collapsible: true, collapsed: true })
		expect(chevron(w).exists()).toBe(true)
		expect(chevron(w).attributes('aria-expanded')).toBe('false')
		expect(chevron(w).attributes('aria-label')).toBe('Expand Tasks')
		expect(bodyShown(w)).toBe(false)

		await chevron(w).trigger('click')
		expect(chevron(w).attributes('aria-expanded')).toBe('true')
		expect(bodyShown(w)).toBe(true)

		await chevron(w).trigger('click')
		expect(bodyShown(w)).toBe(false)
	})

	it('draws a collapsible card open when it is not served collapsed', () => {
		const w = mountHost({ collapsible: true })
		expect(chevron(w).attributes('aria-expanded')).toBe('true')
		expect(bodyShown(w)).toBe(true)
	})

	it('follows a new definition that folds or opens the card', async () => {
		const w = mountHost({ collapsible: true, collapsed: false })
		await w.setProps({ widget: { id: 'tasks', type: 'pane', title: 'Tasks', collapsible: true, collapsed: true } })
		expect(bodyShown(w)).toBe(false)
	})

	it('draws no chevron without collapsible, so collapsed alone folds nothing', () => {
		const w = mountHost({ collapsed: true })
		expect(chevron(w).exists()).toBe(false)
		expect(bodyShown(w)).toBe(true)
	})

	it('ignores both keys on a bare widget, which has no card to fold', () => {
		const w = mountHost({ collapsible: true, collapsed: true }, { chrome: 'bare' })
		expect(chevron(w).exists()).toBe(false)
		expect(bodyShown(w)).toBe(true)
	})
})
