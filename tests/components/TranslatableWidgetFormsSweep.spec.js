/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Every built-in form edits each translatable path of its type through
 * CnTranslatableTextField, inside a two-language widget window
 * (translatable-widget-text-fields REQ-TWT-006, task 5).
 *
 * @spec openspec/changes/translatable-widget-text-fields/specs/translatable-widget-text-fields/spec.md#requirement-the-built-in-widgets-and-the-fields-that-are-translatable-req-twt-006
 */
import { flushPromises, shallowMount } from '@vue/test-utils'
import { computed } from 'vue'
import CnTranslatableTextField from '../../src/components/CnTranslatableTextField/CnTranslatableTextField.vue'
import { getTranslatableContentPaths, WIDGET_TEXT_LANGUAGE } from '../../src/utils/widgetText.js'

import '../../src/components/CnWidgetGrid/registerDashboardWidgets.js'

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(() => Promise.resolve({ data: {} })), post: jest.fn(() => Promise.resolve({ data: {} })) },
}))

const FORMS = {
	header: [require('../../src/components/CnHeaderWidgetForm/CnHeaderWidgetForm.vue').default, { cta: {} }],
	text: [require('../../src/components/CnTextWidgetForm/CnTextWidgetForm.vue').default, {}],
	markdown: [require('../../src/components/CnMarkdownWidgetForm/CnMarkdownWidgetForm.vue').default, {}],
	label: [require('../../src/components/CnLabelWidgetForm/CnLabelWidgetForm.vue').default, {}],
	link: [require('../../src/components/CnLinkButtonWidgetForm/CnLinkButtonWidgetForm.vue').default, [{ displayMode: 'list' }, { displayMode: 'button' }]],
	links: [require('../../src/components/CnLinksWidgetForm/CnLinksWidgetForm.vue').default, { showLinkDescriptions: true }],
	quicklinks: [require('../../src/components/CnQuicklinksWidgetForm/CnQuicklinksWidgetForm.vue').default, {}],
	menu: [require('../../src/components/CnMenuWidgetForm/CnMenuWidgetForm.vue').default, {}],
	banner: [require('../../src/components/CnBannerWidgetForm/CnBannerWidgetForm.vue').default, { layout: 'attention' }],
	divider: [require('../../src/components/CnDividerWidgetForm/CnDividerWidgetForm.vue').default, { style: 'heading-break' }],
	container: [require('../../src/components/CnContainerWidgetForm/CnContainerWidgetForm.vue').default, {}],
	tabs: [require('../../src/components/CnTabsWidgetForm/CnTabsWidgetForm.vue').default, {}],
	image: [require('../../src/components/CnImageWidgetForm/CnImageWidgetForm.vue').default, {}],
	notepad: [require('../../src/components/CnNotepadWidgetForm/CnNotepadWidgetForm.vue').default, {}],
	stat: [require('../../src/components/CnStatWidgetForm/CnStatWidgetForm.vue').default, {}],
	gauge: [require('../../src/components/CnGaugeWidgetForm/CnGaugeWidgetForm.vue').default, {}],
	delta: [require('../../src/components/CnDeltaWidgetForm/CnDeltaWidgetForm.vue').default, {}],
	countdown: [require('../../src/components/CnCountdownWidgetForm/CnCountdownWidgetForm.vue').default, {}],
	tasks: [require('../../src/components/CnTasksWidgetForm/CnTasksWidgetForm.vue').default, {}],
	tile: [require('../../src/components/CnDashTileWidgetForm/CnDashTileWidgetForm.vue').default, {}],
}

/**
 * Write a marked language map at a path, creating one array item per `[]`.
 *
 * @param {object} content The content to write into.
 * @param {string} path The dot path.
 * @param {object} value The leaf value.
 * @return {void}
 */
function writePath(content, path, value) {
	const parts = path.split('.')
	let node = content
	parts.forEach((part, index) => {
		const last = index === parts.length - 1
		if (part.endsWith('[]')) {
			const key = part.slice(0, -2)
			if (!Array.isArray(node[key]) || node[key].length === 0) {
				node[key] = [{ id: `${key}-1`, widgetId: `${key}-1`, url: '/x' }]
			}
			node = node[key][0]
			return
		}
		if (last) {
			node[part] = value
			return
		}
		node[part] = node[part] && typeof node[part] === 'object' ? node[part] : {}
		node = node[part]
	})
}

describe('every built-in form edits its translatable texts with the shared field', () => {
	it.each(Object.keys(FORMS))('%s', async (type) => {
		const [Form, extras] = FORMS[type]
		const paths = getTranslatableContentPaths(type)
		expect(paths.length).toBeGreaterThan(0)
		const edited = []
		for (const extra of Array.isArray(extras) ? extras : [extras]) {
			edited.push(...await editedTexts(Form, type, paths, extra))
		}
		const missing = paths.filter((path, index) => !edited.includes(JSON.stringify({ nl: `NL-${index}`, en: `EN-${index}` })))
		expect(missing).toEqual([])
	})
})

/**
 * The values the shared fields of a form edit, mounted with every path filled.
 *
 * @param {object} Form The form component.
 * @param {string} type The widget type.
 * @param {string[]} paths The translatable paths.
 * @param {object} extra Content that makes every field show.
 * @return {Promise<string[]>} The edited values, as JSON.
 */
async function editedTexts(Form, type, paths, extra) {
	const content = JSON.parse(JSON.stringify(extra))
	paths.forEach((path, index) => writePath(content, path, { nl: `NL-${index}`, en: `EN-${index}` }))

	const wrapper = shallowMount(Form, {
		props: { editingWidget: { type, content }, value: content, content },
		global: {
			provide: {
				[WIDGET_TEXT_LANGUAGE]: computed(() => ({ active: 'en', primary: 'nl', available: ['nl', 'en'] })),
				cnDashboardWidgets: [{ id: 'tabs-1', title: 'Tab widget' }],
			},
		},
	})
	await flushPromises()

	return wrapper.findAllComponents(CnTranslatableTextField).map((field) => JSON.stringify(field.props('modelValue')))
}
