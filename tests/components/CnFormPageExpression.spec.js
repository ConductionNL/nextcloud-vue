/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `expressionDefault` and `visibleWhen.expression` take their answers from
 * the page's evaluator; a failed visibility hides the field.
 *
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-expressions-run-in-one-sandboxed-frame-per-page
 */
import { mount } from '@vue/test-utils'
import CnFormPage from '../../src/components/CnFormPage/CnFormPage.vue'
import { evaluateVisibleWhen, evaluateVisibleWhenLocal } from '../../src/utils/visibleWhen.js'
import { stubs } from '../support/formPageHarness.js'

jest.mock('@nextcloud/auth', () => ({ getCurrentUser: jest.fn(() => ({ uid: 'koper', displayName: 'Kim Koper' })) }))

const flush = async () => {
	for (let i = 0; i < 4; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
	}
}

const fields = [
	{ key: 'aantal', type: 'number', label: 'Aantal' },
	{ key: 'prijs', type: 'number', label: 'Prijs' },
	{ key: 'totaal', type: 'number', label: 'Totaal', expressionDefault: 'values.aantal * values.prijs' },
	{ key: 'reden', type: 'string', label: 'Reden', visibleWhen: { expression: 'values.aantal > 10' } },
]

/**
 * An evaluator stub that runs the two known expressions, or fails all.
 *
 * @param {boolean} [fail] Whether every answer is an error.
 * @return {object} The stub.
 */
function stubEvaluator(fail = false) {
	const run = {
		'values.aantal * values.prijs': (v) => v.aantal * v.prijs,
		'values.aantal > 10': (v) => v.aantal > 10,
	}
	return {
		evaluate: jest.fn((items) => Promise.resolve(Object.fromEntries(items.map((item) => [
			item.key,
			fail ? { error: 'timeout' } : { value: run[item.expression](item.scope.values) },
		])))),
	}
}

/**
 * Mount the form with an evaluator.
 *
 * @param {object|null} evaluator The evaluator, or null for none.
 * @param {object} [initialValue] The initial values.
 * @return {object} The wrapper.
 */
function mountForm(evaluator, initialValue = { aantal: 3, prijs: 12.5 }) {
	return mount(CnFormPage, {
		props: { fields, initialValue, submitHandler: 'noop', customComponents: { noop: () => {} } },
		global: { stubs, mocks: { $route: { params: { id: '7' } } }, provide: evaluator ? { cnExpressionEvaluator: evaluator } : {} },
	})
}

describe('CnFormPage expressions', () => {
	it('fills the default when the form opens, over values, user and route', async () => {
		const evaluator = stubEvaluator()
		const w = mountForm(evaluator)
		await flush()
		expect(w.vm.formData.totaal).toBe(37.5)
		const first = evaluator.evaluate.mock.calls[0][0]
		expect(first.map((i) => i.key)).toEqual(['default:totaal', 'visible:reden'])
		expect(first[0].scope).toMatchObject({ values: { aantal: 3 }, user: { uid: 'koper' }, route: { id: '7' } })
	})

	it('recomputes when an answer it reads changes, until the person types in the field', async () => {
		const w = mountForm(stubEvaluator())
		await flush()
		w.vm.updateField('aantal', 4)
		await flush()
		expect(w.vm.formData.totaal).toBe(50)
		w.vm.updateField('totaal', 99)
		w.vm.updateField('aantal', 5)
		await flush()
		expect(w.vm.formData.totaal).toBe(99)
	})

	it('shows a field when its visibleWhen.expression holds, and hides it otherwise', async () => {
		const w = mountForm(stubEvaluator())
		await flush()
		expect(w.vm.isFieldVisible('reden')).toBe(false)
		w.vm.updateField('aantal', 11)
		await flush()
		expect(w.vm.isFieldVisible('reden')).toBe(true)
	})

	it('a failed visibility hides the field and a failed default leaves the value alone', async () => {
		const w = mountForm(stubEvaluator(true), { aantal: 30, prijs: 1, totaal: 5 })
		await flush()
		expect(w.vm.isFieldVisible('reden')).toBe(false)
		expect(w.vm.formData.totaal).toBe(5)
	})

	it('without an evaluator an expression field stays hidden', async () => {
		const w = mountForm(null, { aantal: 30, prijs: 1 })
		await flush()
		expect(w.vm.isFieldVisible('reden')).toBe(false)
		expect(w.vm.isFieldVisible('aantal')).toBe(true)
	})

	it('the shared predicate never runs an expression: it hides', async () => {
		expect(evaluateVisibleWhenLocal({ expression: 'true' }, {})).toBe(false)
		expect(await evaluateVisibleWhen({ expression: 'true' }, {})).toBe(false)
	})
})
