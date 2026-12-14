/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The walkthrough settings section says where an unfinished tour stands:
 * "You're at step 2 of 3: Open a case" (dossiq#5345).
 */
import CnAppRoot from '../../src/components/CnAppRoot/CnAppRoot.vue'

const line = CnAppRoot.computed.walkthroughStepLine

const MANIFEST = {
	walkthrough: {
		tours: [{ id: 'intro', steps: [{ id: 'a', title: 'Start' }, { id: 'b', title: 'Open a case' }, { id: 'c' }] }],
	},
}

/**
 * @param {object|null} progress The saved progress.
 * @return {string} The line.
 */
function lineFor(progress) {
	return line.call({ manifest: MANIFEST, walkthroughProgressValue: progress, translate: (key) => key })
}

describe('CnAppRoot walkthroughStepLine', () => {
	it('names the step and its title', () => {
		expect(lineFor({ tourId: 'intro', stepId: 'b' })).toBe('You\'re at step 2 of 3: Open a case')
	})

	it('leaves the title out when the step has none', () => {
		expect(lineFor({ tourId: 'intro', stepId: 'c' })).toBe('You\'re at step 3 of 3')
	})

	it('is empty without progress or for a step the manifest no longer has', () => {
		expect(lineFor(null)).toBe('')
		expect(lineFor({ tourId: 'intro', stepId: 'gone' })).toBe('')
		expect(lineFor({ tourId: 'other', stepId: 'a' })).toBe('')
	})
})
