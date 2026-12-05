/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * An embed imports the local predicate from the package root.
 *
 * @spec openspec/changes/form-conditions-from-schema/specs/dialog-system/spec.md#requirement-the-local-predicate-is-exported-from-the-package-root
 */
const root = require('../../src/index.js')
const visibleWhen = require('../../src/utils/visibleWhen.js')

describe('the local predicate from the package root', () => {
	it('exports evaluateVisibleWhenLocal and isLocallyDecidableVisibleWhen', () => {
		expect(root.evaluateVisibleWhenLocal).toBe(visibleWhen.evaluateVisibleWhenLocal)
		expect(root.isLocallyDecidableVisibleWhen).toBe(visibleWhen.isLocallyDecidableVisibleWhen)
		expect(root.evaluateVisibleWhenLocal({ field: 'requestType', op: 'eq', value: 'Klacht' }, { requestType: 'Klacht' })).toBe(true)
		expect(root.isLocallyDecidableVisibleWhen({ endpoint: '/x', field: 'y' })).toBe(false)
	})
})
