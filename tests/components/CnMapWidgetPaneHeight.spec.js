/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The Leaflet pane fills the widget. CnIndexPage's map view hands the widget
 * height="100%" inside a parent without a definite height, so a percentage
 * height on the pane resolved to 0px and the map view drew no map (dossiq
 * /cases in map view: a 200px widget holding a 0px pane).
 */
const fs = require('fs')
const path = require('path')

describe('CnMapWidget pane height', () => {
	const sfc = fs.readFileSync(path.join(__dirname, '../../src/components/CnMapWidget/CnMapWidget.vue'), 'utf8')
	const style = sfc.slice(sfc.indexOf('<style')).replace(/\/\*[\s\S]*?\*\//g, '')

	it('lays the widget out as a column', () => {
		expect(style).toMatch(/\.cn-map-widget\s*\{[^}]*display: flex;[^}]*flex-direction: column;/)
	})

	it('lets the pane grow to the widget and never collapse to nothing', () => {
		expect(style).toMatch(/\.cn-map-widget__leaflet\s*\{[^}]*flex: 1 1 auto;/)
		expect(style).toMatch(/\.cn-map-widget__leaflet\s*\{[^}]*min-height: 200px;/)
	})
})
