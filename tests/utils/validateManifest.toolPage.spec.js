/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A page of `type: "tool"` is accepted by the v2 manifest schema.
 *
 * @spec openspec/changes/page-shell-custom-widget/specs/page-shell/spec.md#requirement-a-tool-page-draws-the-shared-chrome-without-a-record
 */

import { validateManifest } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * @param {object} page The page, merged over a tool page.
 * @return {object} A v2 manifest with that page.
 */
function manifestWith(page) {
	return {
		$schema: V2_SCHEMA_URL,
		version: '2.7.0',
		menu: [{ id: 'Player', label: 'Player', route: 'Player', order: 10 }],
		pages: [{ id: 'Player', route: '/player', type: 'tool', title: 'Player', ...page }],
	}
}

describe('type:"tool" pages', () => {
	it('accepts a tool page with a registered component and bleed', () => {
		const result = validateManifest(manifestWith({ config: { component: 'LessonPlayer', bleed: true } }))

		expect(result.valid).toBe(true)
	})

	it('still refuses an unknown page type', () => {
		const result = validateManifest(manifestWith({ type: 'toolbox' }))

		expect(result.valid).toBe(false)
	})
})
