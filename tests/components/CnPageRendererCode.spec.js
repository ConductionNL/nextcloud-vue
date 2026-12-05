/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A custom page with `config.code` and a `code-frame` widget mount the frame
 * with the declared inputs.
 *
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-a-code-page-or-code-widget-renders-in-a-fixed-sandbox
 */
import { mount } from '@vue/test-utils'
import CnCodeFrame from '../../src/components/CnCodeFrame/CnCodeFrame.vue'
import CnCodeFrameWidget from '../../src/components/CnCodeFrameWidget/CnCodeFrameWidget.vue'
import CnPageRenderer from '../../src/components/CnPageRenderer/CnPageRenderer.vue'
import { BUILT_IN_WIDGETS } from '../../src/components/CnWidgetGrid/builtInWidgets.js'
import { loadLazyComponent } from '../../src/utils/lazyComponent.js'
import { LIBRARY_WIDGET_KEYS } from '../../src/utils/libraryWidgetKeys.js'

jest.mock('@nextcloud/auth', () => ({ getCurrentUser: () => ({ uid: 'jan', displayName: 'Jan de Vries' }) }))

const CODE = { html: '<div></div>', js: '', inputs: ['object', 'route', 'user', 'rows'] }

describe('code pages', () => {
	const ctx = (page) => ({ currentPage: page, tr: (k) => k, $route: { params: {} } })

	it('dispatches a custom page with config.code to the frame, with the code block and page id only', () => {
		const page = { id: 'plan', type: 'custom', title: 'Floor plan', config: { code: CODE, register: 'r' } }
		expect(CnPageRenderer.computed.resolvedComponent.call(ctx(page))).toBe(CnCodeFrameWidget)
		expect(CnPageRenderer.computed.resolvedProps.call(ctx(page))).toEqual({ code: CODE, pageId: 'plan', title: 'Floor plan' })
	})

	it('leaves a custom page with a component alone', () => {
		const page = { id: 'plan', type: 'custom', component: 'PlanView', config: {} }
		const resolved = CnPageRenderer.computed.resolvedComponent.call({ ...ctx(page), resolveCustomComponent: () => 'PlanViewComponent' })
		expect(resolved).toBe('PlanViewComponent')
	})
})

describe('the code-frame widget', () => {
	it('is a built-in widget and a library widget key', async () => {
		expect(LIBRARY_WIDGET_KEYS).toContain('code-frame')
		expect(await loadLazyComponent(BUILT_IN_WIDGETS['code-frame'])).toBe(CnCodeFrameWidget)
	})

	it('mounts CnCodeFrame with the declared inputs, never rows', () => {
		const w = mount(CnCodeFrameWidget, {
			props: { code: CODE, widgetId: 'plattegrond', objectData: { id: 7 } },
			global: { mocks: { $route: { params: { id: '7' } } }, stubs: { CnCodeFrame: true } },
		})
		const frame = w.findComponent(CnCodeFrame)
		expect(frame.props('inputs')).toEqual(['object', 'route', 'user'])
		expect(frame.props('widgetId')).toBe('plattegrond')
		expect(frame.props('inputValues')).toEqual({ object: { id: 7 }, route: { id: '7' }, user: { uid: 'jan', displayName: 'Jan de Vries' } })
		expect(frame.props('saveObject')).toBeNull()
	})
})
