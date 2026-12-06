/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnChecklistRunWidget asks before a finish the user asked for (WCAG 2.1
 * SC 3.3.4, error prevention): a test is not handed in by one click, and a
 * finish because the time ran out is never asked.
 *
 * @spec openspec/specs/checklist-run-deadline/spec.md
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { post: jest.fn(), patch: jest.fn(), put: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: (path) => path }))
jest.mock('../../src/utils/boardReferenceColumns.js', () => ({ __esModule: true, fetchReferenceObjects: jest.fn() }))
jest.mock('../../src/composables/useHeldFileUpload.js', () => ({ __esModule: true, uploadHeldFiles: jest.fn() }))

import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnChecklistRunWidget from '../../src/components/CnChecklistRunWidget/CnChecklistRunWidget.vue'

const NOW = new Date(2026, 9, 8, 10, 0, 0).getTime()
const inSeconds = (seconds) => new Date(NOW + seconds * 1000).toISOString()

const question = (n, required = false) => ({ id: `q${n}`, order: n, text: `Question ${n}`, type: 'text', required })

const CONTENT = {
	questionsPath: 'questions',
	fields: { id: 'id', text: 'text', type: 'type', required: 'required' },
	answersPath: 'answers',
	answerKey: 'question',
	answerFields: { value: 'value' },
	allowNote: false,
	allowPhotos: false,
	deadlineField: 'deadlineAt',
}

/**
 * @param {object} [content] Content on top of the base.
 * @param {object} [record] Fields on top of the record.
 * @return {object} The mounted run.
 */
function mountRun(content = {}, record = {}) {
	return mount(CnChecklistRunWidget, {
		props: {
			content: { ...CONTENT, ...content },
			objectId: 'run-1',
			register: 'app',
			schema: 'run',
			objectData: {
				id: 'run-1',
				questions: [question(1), question(2, true), question(3)],
				answers: [],
				deadlineAt: inSeconds(1122),
				...record,
			},
		},
		global: { stubs: { NcLoadingIcon: true, NcButton: { props: ['disabled', 'type'], emits: ['click'], template: '<button :type="type || \'button\'" :disabled="disabled" @click="$emit(\'click\')"><slot /></button>' } } },
		attachTo: document.body,
	})
}

const timeLeft = (w) => w.find('[data-testid="cn-checklist-run-time-left"]')
const saved = (w) => w.find('[data-testid="cn-checklist-run-saved"]')
const position = (w) => w.find('[data-testid="cn-checklist-run-position"]').text()
const nextButton = (w) => w.find('[data-testid="cn-checklist-run-next"]')
const submitButton = (w) => w.find('[data-testid="cn-checklist-run-submit"]')
const live = (w) => w.find('.cn-checklist-run__live').text()

/**
 * Move the clock and let the timer and its saves run.
 *
 * @param {number} ms The milliseconds.
 * @return {Promise<void>}
 */
async function advance(ms) {
	jest.advanceTimersByTime(ms)
	await flushPromises()
	await nextTick()
}
const confirmPanel = (w) => w.find('[data-testid="cn-checklist-run-confirm"]')
const confirmText = (w) => w.find('[data-testid="cn-checklist-run-confirm-text"]')

describe('CnChecklistRunWidget confirmFinishText', () => {
	const answered = [{ question: 'q2', value: 'yes' }]
	const ASK = {
		submitLabel: 'Toets inleveren',
		confirmFinishText: 'You answered {answered} of {total} questions. Hand in your answers? You cannot change them after.',
		confirmFinishLabel: 'Hand in',
	}

	beforeEach(() => {
		jest.useFakeTimers()
		jest.setSystemTime(NOW)
		axios.patch.mockReset()
		axios.put.mockReset()
		axios.post.mockReset()
		const ok = { data: { answers: [] } }
		axios.patch.mockResolvedValue(ok)
		axios.put.mockResolvedValue(ok)
	})

	afterEach(() => {
		jest.useRealTimers()
	})

	it('asks before handing in, with the counts, and moves focus to the question', async () => {
		const w = mountRun(ASK, { answers: answered })
		await flushPromises()
		await submitButton(w).trigger('click')
		await flushPromises()
		await nextTick()
		expect(w.emitted('finished')).toBeUndefined()
		expect(confirmText(w).text()).toBe('You answered 1 of 3 questions. Hand in your answers? You cannot change them after.')
		expect(document.activeElement).toBe(confirmText(w).element)
		expect(live(w)).toBe(confirmText(w).text())
		expect(submitButton(w).exists()).toBe(false)
		w.unmount()
	})

	it('hands in once confirmed', async () => {
		const w = mountRun(ASK, { answers: answered })
		await flushPromises()
		await submitButton(w).trigger('click')
		await flushPromises()
		const hand = w.find('[data-testid="cn-checklist-run-confirm-finish"]')
		expect(hand.text()).toBe('Hand in')
		await hand.trigger('click')
		await flushPromises()
		expect(w.emitted('finished')).toHaveLength(1)
		expect(w.emitted('finished')[0][0]).toMatchObject({ reason: 'user' })
		w.unmount()
	})

	it('goes back to the questions without handing in', async () => {
		const w = mountRun(ASK, { answers: answered })
		await flushPromises()
		await submitButton(w).trigger('click')
		await flushPromises()
		const back = w.find('[data-testid="cn-checklist-run-confirm-cancel"]')
		expect(back.text()).toBe('Back to the questions')
		await back.trigger('click')
		await flushPromises()
		await nextTick()
		expect(confirmPanel(w).exists()).toBe(false)
		expect(submitButton(w).exists()).toBe(true)
		expect(position(w)).toBe('Question 1 of 3')
		expect(w.emitted('finished')).toBeUndefined()
		w.unmount()
	})

	it('asks for Finish on the last page too', async () => {
		const w = mountRun({ deadlineField: undefined, confirmFinishText: 'Send the checklist?' }, { questions: [question(1)] })
		await flushPromises()
		await w.find('form').trigger('submit')
		await flushPromises()
		await nextTick()
		expect(w.emitted('finished')).toBeUndefined()
		expect(confirmText(w).text()).toBe('Send the checklist?')
		expect(w.find('[data-testid="cn-checklist-run-confirm-finish"]').text()).toBe('Finish')
		w.unmount()
	})

	it('never asks when the time runs out', async () => {
		const w = mountRun(ASK, { answers: answered, deadlineAt: inSeconds(2) })
		await flushPromises()
		await advance(3000)
		expect(confirmPanel(w).exists()).toBe(false)
		expect(w.emitted('finished')[0][0]).toMatchObject({ reason: 'deadline' })
		w.unmount()
	})

	it('finishes at once without it', async () => {
		const w = mountRun({ submitLabel: 'Toets inleveren' }, { answers: answered })
		await flushPromises()
		await submitButton(w).trigger('click')
		await flushPromises()
		expect(confirmPanel(w).exists()).toBe(false)
		expect(w.emitted('finished')).toHaveLength(1)
		w.unmount()
	})
})
