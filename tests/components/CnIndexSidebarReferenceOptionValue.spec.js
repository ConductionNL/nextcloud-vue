/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * A reference filter's options carry the referenced object's uuid.
 *
 * The default value path was `@self.uuid`, which OpenRegister rows no longer
 * carry: the uuid is the row's `id` (and `@self.id`). Every option of a source
 * that declared no `valueField` was dropped, so dossiq's Tasks › Case picker
 * always said "No results" (measured live, 30 Nov 2026).
 */

const CnIndexSidebar = require('../../src/components/CnIndexSidebar/CnIndexSidebar.vue').default

const ctx = { readPath: CnIndexSidebar.methods.readPath }
const valueOf = (row, source) => CnIndexSidebar.methods.referenceOptionValue.call(ctx, row, source)

describe('CnIndexSidebar.referenceOptionValue', () => {
	it('reads the row id when the source declares no valueField', () => {
		const row = { id: 'case-uuid', title: 'A case', '@self': { id: 'case-uuid', name: 'A case' } }
		expect(valueOf(row, { register: 'dossiq', schema: 'case' })).toBe('case-uuid')
	})

	it('falls back to @self.id, then @self.uuid', () => {
		expect(valueOf({ '@self': { id: 'self-id' } }, {})).toBe('self-id')
		expect(valueOf({ '@self': { uuid: 'old-uuid' } }, {})).toBe('old-uuid')
	})

	it('honours a declared valueField', () => {
		const row = { id: 'case-uuid', identifier: 'ZAAK-1' }
		expect(valueOf(row, { valueField: 'identifier' })).toBe('ZAAK-1')
	})

	it('answers undefined for a row that names no id', () => {
		expect(valueOf({ title: 'nameless' }, {})).toBeUndefined()
	})
})
