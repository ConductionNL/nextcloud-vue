/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A note copied from another system can have an author without an account here
 * (`isExternal: true`). It shows the stored name, never counts as the current
 * user's own note and opens no profile menu, even when its source id equals the
 * current user's id.
 *
 * @spec openspec/specs/notes-tab-authored-rows/spec.md#requirement-the-notes-tab-can-draw-a-note-as-an-authored-row
 */
const fs = require('fs')
const path = require('path')
import CnNotesCard from '../../src/components/CnNotesCard/CnNotesCard.vue'
import CnNotesTab from '../../src/components/CnObjectSidebar/CnNotesTab.vue'

const EXTERNAL = { id: 1, actorType: 'external', actorId: 'admin', actorDisplayName: 'Jane Doe (tracker)', isExternal: true, isCurrentUser: false }
const OWN = { id: 2, actorType: 'users', actorId: 'admin', actorDisplayName: 'Admin' }

describe('notes by an author without an account', () => {
	beforeEach(() => {
		global.OC = { currentUser: 'admin' }
	})

	afterEach(() => {
		delete global.OC
	})

	it('never counts as the current user\'s note on the card', () => {
		const card = { getNoteAuthorId: CnNotesCard.methods.getNoteAuthorId }
		expect(CnNotesCard.methods.isCurrentUser.call(card, EXTERNAL)).toBe(false)
		expect(CnNotesCard.methods.isCurrentUser.call(card, OWN)).toBe(true)
	})

	it('cannot be deleted from the tab by an account with the same id', () => {
		expect(CnNotesTab.methods.canDelete(EXTERNAL)).toBe(false)
		expect(CnNotesTab.methods.canDelete(OWN)).toBe(true)
	})

	it('shows the stored name without a profile menu on the card', () => {
		const source = fs.readFileSync(path.join(__dirname, '../../src/components/CnNotesCard/CnNotesCard.vue'), 'utf8')
		const external = source.indexOf('v-if="row.note.isExternal === true"')
		expect(external).toBeGreaterThan(-1)
		expect(source.indexOf('<CnUserActionMenu', external)).toBeGreaterThan(external)
		expect(source.slice(external, source.indexOf('<CnUserActionMenu', external))).toContain('getNoteAuthorName(row.note)')
		expect(CnNotesCard.methods.getNoteAuthorName(EXTERNAL)).toBe('Jane Doe (tracker)')
	})
})
