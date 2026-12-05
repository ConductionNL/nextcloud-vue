/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * OpenRegister's rule refusal lands under the fields it names; a refusal
 * naming no property is the form-level message.
 *
 * @spec openspec/changes/form-conditions-from-schema/specs/dialog-system/spec.md#requirement-a-rule-refusal-lands-under-the-fields-it-names
 */
import { parseResponseError, ruleRefusals } from '../../src/utils/errors.js'

const respond = (status, body) => ({ status, statusText: '', json: async () => body })
const COST_CENTRE = 'Elke inkoopfactuur wordt op een kostenplaats verantwoord'

describe('rule refusals', () => {
	it('puts the message under every named property', async () => {
		const error = await parseResponseError(respond(422, {
			message: 'Validation failed',
			validationErrors: [
				{ severity: 'refuse', properties: ['costCenterCode'], message: COST_CENTRE },
				{ severity: 'refuse', properties: ['amount', 'vat'], message: 'Bedrag en btw horen bij elkaar' },
			],
		}), 'invoice')
		expect(error.isValidation).toBe(true)
		expect(error.fields).toEqual({
			costCenterCode: COST_CENTRE,
			amount: 'Bedrag en btw horen bij elkaar',
			vat: 'Bedrag en btw horen bij elkaar',
		})
	})

	it('keeps a refusal without properties as the form-level message', async () => {
		const error = await parseResponseError(respond(400, {
			errors: [
				{ properties: [], message: 'Deze factuur is al geboekt' },
				{ properties: ['costCenterCode'], message: COST_CENTRE },
			],
		}), 'invoice')
		expect(error.message).toBe('Deze factuur is al geboekt')
		expect(error.fields).toEqual({ costCenterCode: COST_CENTRE })
	})

	it('joins two messages for one property and leaves a keyed map alone', async () => {
		expect(ruleRefusals([{ properties: ['a'], message: 'One.' }, { properties: ['a'], message: 'Two.' }]).fields).toEqual({ a: 'One. Two.' })
		expect(ruleRefusals({ a: 'already keyed' })).toBeNull()
		const error = await parseResponseError(respond(422, { validationErrors: { name: 'Required' } }), 'thing')
		expect(error.fields).toEqual({ name: 'Required' })
	})
})
