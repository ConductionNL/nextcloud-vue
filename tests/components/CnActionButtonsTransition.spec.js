/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A `transition` header action moves the record through OpenRegister's
 * lifecycle, the path a stage click takes: it is offered only while
 * `/available-actions` offers its move, disabled with the guard's sentence
 * while that move is blocked, and asks for a reason (and the move's own
 * inputs) before it moves.
 *
 * @spec openspec/changes/transition-header-action/specs/transition-header-action/spec.md
 */
import { showError } from '@nextcloud/dialogs'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import CnActionButtons from '../../src/components/CnActionButtons/CnActionButtons.vue'
import { performTransition, readAvailableActions } from '../../src/composables/useLifecycleTransitions.js'

jest.mock('../../src/composables/useLifecycleTransitions.js', () => {
	const actual = jest.requireActual('../../src/composables/useLifecycleTransitions.js')
	return { ...actual, readAvailableActions: jest.fn(), performTransition: jest.fn() }
})

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const REFUSE = { id: 'refuse', type: 'transition', label: 'Weigeren', to: 'refused', reason: { label: 'Waarom?', required: true } }
const ASK = { id: 'ask-more', type: 'transition', label: 'Aanvulling vragen', to: 'waiting' }
const CONFIRM = { id: 'confirm', type: 'transition', label: 'Inschrijving bevestigen', transition: 'register' }

/**
 * Mount the bar on a case whose allowed moves the test sets.
 *
 * @param {Array<object>} moves What `/available-actions` answers.
 * @param {Array<object>} [actions] The header actions.
 * @return {Promise<object>} The mounted bar.
 */
async function mountWith(moves, actions = [REFUSE, ASK, CONFIRM]) {
	readAvailableActions.mockResolvedValue({ actions: moves, failed: false })
	const ctx = ref({ objectId: 'c-1', object: { id: 'c-1', '@self': { id: 'c-1' } }, register: 'dossiq', schema: 'case' })
	const wrapper = mount(CnActionButtons, {
		propsData: { actions },
		provide: { cnObjectContext: ctx },
		mocks: { $router: { push: jest.fn() } },
	})
	await flush()
	await flush()
	return wrapper
}

describe('CnActionButtons: transition actions', () => {
	beforeEach(() => {
		readAvailableActions.mockReset()
		performTransition.mockReset()
	})

	it('offers only the actions whose move the record offers, read once', async () => {
		const wrapper = await mountWith([
			{ action: 't-refuse', to: 'refused' },
			{ action: 'register', to: 'registered' },
		])

		expect(wrapper.vm.visibleActions.map((action) => action.id)).toEqual(['refuse', 'confirm'])
		expect(readAvailableActions).toHaveBeenCalledTimes(1)
	})

	it('draws a blocked move disabled, with the guard\'s sentence', async () => {
		const wrapper = await mountWith([{ action: 'register', to: 'registered', blocked: true, description: 'Het identiteitsbewijs ontbreekt.' }], [CONFIRM])

		expect(wrapper.vm.isDisabled(CONFIRM)).toBe(true)
		expect(wrapper.vm.disabledReason(CONFIRM)).toBe('Het identiteitsbewijs ontbreekt.')
		await wrapper.vm.runAction(CONFIRM)
		expect(performTransition).not.toHaveBeenCalled()
	})

	it('🔴 a press on a blocked move says why instead of doing nothing', async () => {
		showError.mockClear?.()
		const wrapper = await mountWith([{ action: 'register', to: 'registered', blocked: true, description: 'Het identiteitsbewijs ontbreekt.' }], [CONFIRM])

		const result = await wrapper.vm.startTransition(CONFIRM)

		expect(result).toEqual({ ok: false })
		expect(showError).toHaveBeenCalledWith('Het identiteitsbewijs ontbreekt.')
		expect(performTransition).not.toHaveBeenCalled()
	})

	it('moves at once through the transition endpoint when nothing is asked', async () => {
		performTransition.mockResolvedValue({})
		const wrapper = await mountWith([{ action: 't-ask', to: 'waiting' }], [ASK])

		const result = await wrapper.vm.runAction(ASK)

		expect(result).toEqual({ ok: true })
		expect(performTransition).toHaveBeenCalledWith('c-1', 't-ask', undefined)
	})

	it('asks for the reason and the move\'s own inputs first, then sends them', async () => {
		performTransition.mockResolvedValue({})
		const wrapper = await mountWith([{ action: 't-refuse', to: 'refused', inputs: [{ field: 'resultTypeId', required: true }] }], [REFUSE])

		await wrapper.vm.runAction(REFUSE)
		expect(performTransition).not.toHaveBeenCalled()
		expect(wrapper.vm.transitionEntry.inputs.map((input) => [input.field, input.required])).toEqual([['resultTypeId', true], ['comment', true]])
		expect(wrapper.vm.transitionEntry.inputs[1].label).toBe('Waarom?')

		await wrapper.vm.onTransitionConfirm({ resultTypeId: 'r-1', comment: 'Geen bevoegdheid' })

		expect(performTransition).toHaveBeenCalledWith('c-1', 't-refuse', { resultTypeId: 'r-1', comment: 'Geen bevoegdheid' })
		expect(wrapper.vm.transitionEntry).toBeNull()
	})

	it('keeps the dialog open with the refusal when the server refuses', async () => {
		performTransition.mockRejectedValue({ response: { status: 422, data: { error: 'Claim de zaak eerst.' } } })
		const wrapper = await mountWith([{ action: 't-refuse', to: 'refused' }], [REFUSE])

		await wrapper.vm.runAction(REFUSE)
		await wrapper.vm.onTransitionConfirm({ comment: 'x' })

		expect(wrapper.vm.transitionEntry).not.toBeNull()
		expect(wrapper.vm.transitionInputError).toBe('Claim de zaak eerst.')
	})
})
