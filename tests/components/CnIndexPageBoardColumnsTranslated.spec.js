/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A board over a plain status property names its columns in the reader's
 * language: the schema's enum labels and state labels go through cnTranslate.
 */

const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default

const nl = { Open: 'Open (nl)', Done: 'Klaar', Waiting: 'Wachtend' }
const cnTranslate = (key) => nl[key] || key

function fieldSchemaFor(property) {
	const ctx = {
		boardStages: null,
		board: {},
		boardActiveColumnField: null,
		boardColumnField: 'status',
		effectiveSchema: { properties: { status: property } },
		cnTranslate,
	}
	ctx.translatedStatusProperty = CnIndexPage.methods.translatedStatusProperty.bind(ctx)
	return CnIndexPage.computed.boardFieldSchema.call(ctx)
}

describe('CnIndexPage board columns from a schema property', () => {
	it('translates enumLabels and x-enum-labels, keeping the raw values', () => {
		const field = fieldSchemaFor({ type: 'string', enum: ['open', 'done'], enumLabels: { open: 'Open', done: 'Done' }, 'x-enum-labels': { open: 'Open', done: 'Done' } })
		expect(field.enum).toEqual(['open', 'done'])
		expect(field.enumLabels).toEqual({ open: 'Open (nl)', done: 'Klaar' })
		expect(field['x-enum-labels']).toEqual({ open: 'Open (nl)', done: 'Klaar' })
	})

	it('translates lifecycle state labels', () => {
		const field = fieldSchemaFor({ type: 'string', states: [{ key: 'waiting', label: 'Waiting' }, 'done'] })
		expect(field.states).toEqual([{ key: 'waiting', label: 'Wachtend' }, 'done'])
	})

	it('does not change the schema it reads', () => {
		const property = { type: 'string', enum: ['done'], enumLabels: { done: 'Done' } }
		fieldSchemaFor(property)
		expect(property.enumLabels).toEqual({ done: 'Done' })
	})

	it('answers null when the schema has no such property', () => {
		const ctx = { boardStages: null, board: {}, boardActiveColumnField: null, boardColumnField: 'status', effectiveSchema: { properties: {} }, cnTranslate }
		ctx.translatedStatusProperty = CnIndexPage.methods.translatedStatusProperty.bind(ctx)
		expect(CnIndexPage.computed.boardFieldSchema.call(ctx)).toBeNull()
	})
})
