/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnMenuWidget, launchpad's menu-widget REQ-MENU-006: LpMenuWidget tints only
 * the active item; its ancestors in the current path keep the plain row look.
 * jsdom has no layout, so the stylesheet is read as text.
 */
const fs = require('fs')
const path = require('path')

const sfc = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'components', 'CnMenuWidget', 'CnMenuWidget.vue'), 'utf8')
const css = sfc.slice(sfc.indexOf('<style'), sfc.lastIndexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g, '')

describe('CnMenuWidget highlight: only the active item is tinted', () => {
	it('has no highlight rule for an ancestor in the current path', () => {
		expect(css).not.toMatch(/item--in-path/)
	})

	it.each(['underline', 'background', 'left-bar'])('keeps the %s highlight on the active item', (variant) => {
		expect(css).toContain(`.cn-menu-widget--highlight-${variant} :deep(.cn-menu-widget__item--active)`)
	})
})
