const barrel = require('../../src/components/index.js')
/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Every component behind a built-in widget type is part of the package root,
 * like the rest of the widget catalogue, so an app can mount one directly.
 */
const root = require('../../src/index.js')
const CnExportsWidgetSfc = require('../../src/components/CnExportsWidget/CnExportsWidget.vue').default
const CnSavedViewAlertWidgetSfc = require('../../src/components/CnSavedViewAlertWidget/CnSavedViewAlertWidget.vue').default

describe('built-in widget components are exported', () => {
	for (const [name, sfc] of [['CnExportsWidget', CnExportsWidgetSfc], ['CnSavedViewAlertWidget', CnSavedViewAlertWidgetSfc]]) {
		for (const [label, mod] of [['package root', root], ['components barrel', barrel]]) {
			it(`${label} exports ${name}`, () => {
				expect(mod[name]).toBe(sfc)
			})
		}
	}
})
