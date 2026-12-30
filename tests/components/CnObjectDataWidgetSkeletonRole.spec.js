/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * CnObjectDataWidget — the pending-relation skeleton is a named image.
 *
 * A plain span may not carry `aria-label` (no role names it), so axe reported
 * aria-prohibited-attr (WCAG 4.1.2, serious) on every detail page that showed
 * a relation still loading. `role="img"` lets the label name it without
 * making each skeleton a live region.
 */

import { readFileSync } from 'fs'
import { join } from 'path'

const SFC = readFileSync(join(__dirname, '../../src/components/CnObjectDataWidget/CnObjectDataWidget.vue'), 'utf8')

describe('CnObjectDataWidget — relation skeleton', () => {
	it('gives the labelled skeleton a role, so its aria-label is permitted', () => {
		const tag = SFC.match(/<span[^>]*class="cn-object-data-widget__skeleton"[^>]*>/s)
		expect(tag).not.toBeNull()
		expect(tag[0]).toContain(':aria-label=')
		expect(tag[0]).toContain('role="img"')
	})
})
