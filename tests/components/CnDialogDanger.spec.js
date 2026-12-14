/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * The danger variant (dialog-shell task 1.4, REQ-DG-026): `variant` on
 * CnDialog and CnConfirmDialog, `error` read as `danger`, the danger fill on
 * the primary and the focus on Cancel when the dialog opens.
 *
 * @spec openspec/changes/archive/2026-12-12-dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-026-the-danger-variant-for-destructive-confirms
 */

import { mount } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import CnDialog from '../../src/components/CnDialog/CnDialog.vue'
import CnConfirmDialog from '../../src/dialogs/CnConfirmDialog.vue'

/** An NcDialog as @nextcloud/vue 9 draws it, with its actions slot in the footer. */
const NcDialogLike = {
	name: 'NcDialog',
	inheritAttrs: false,
	props: { name: { type: String, default: '' } },
	setup(props, { slots, attrs }) {
		return () => h('div', { ...attrs, role: 'dialog', 'aria-labelledby': 'nc-heading' }, [
			h('h2', { id: 'nc-heading', class: 'dialog__name' }, props.name),
			h('div', { class: 'dialog__content' }, slots.default ? slots.default() : []),
			h('div', { class: 'dialog__actions' }, slots.actions ? slots.actions() : []),
		])
	},
}

/** An NcButton that renders a real, focusable button. */
const NcButtonLike = {
	name: 'NcButton',
	inheritAttrs: false,
	props: { variant: { type: String, default: '' }, disabled: { type: Boolean, default: false } },
	emits: ['click'],
	setup(props, { slots, attrs, emit }) {
		return () => h('button', { ...attrs, 'data-variant': props.variant, disabled: props.disabled, onClick: () => emit('click') }, [
			slots.icon ? slots.icon() : null,
			slots.default ? slots.default() : null,
		])
	},
}

const stubs = { NcDialog: NcDialogLike, NcButton: NcButtonLike }

/**
 * Mount in the document.
 *
 * @param {object} Component The component.
 * @param {object} props Its props.
 * @return {object} the wrapper.
 */
function mountInDocument(Component, props) {
	return mount(Component, {
		props,
		slots: Component === CnDialog ? { default: () => h('p', 'Body') } : {},
		attachTo: document.body,
		global: { stubs },
	})
}

/** Let the shell's nextTick work run. */
async function settle() {
	await nextTick()
	await nextTick()
}

afterEach(() => {
	document.body.innerHTML = ''
	jest.useRealTimers()
})

describe('CnDialog variant (REQ-DG-026)', () => {
	it('defaults to default: no danger class, the primary keeps primaryVariant', () => {
		const w = mount(CnDialog, { props: { name: 'Save', primaryLabel: 'Save' } })
		expect(w.findComponent({ name: 'NcDialog' }).classes()).not.toContain('cn-dialog--danger')
		expect(w.find('[data-testid="cn-dialog-primary"]').attributes('variant')).toBe('primary')
	})

	it('danger fills the primary with the error variant and marks the frame', () => {
		const w = mount(CnDialog, { props: { name: 'Delete dashboard', primaryLabel: 'Delete dashboard', variant: 'danger' } })
		expect(w.findComponent({ name: 'NcDialog' }).classes()).toContain('cn-dialog--danger')
		expect(w.find('[data-testid="cn-dialog-primary"]').attributes('variant')).toBe('error')
	})

	it('reads error as danger', () => {
		const w = mount(CnDialog, { props: { name: 'T', primaryLabel: 'Remove', variant: 'error' } })
		expect(w.vm.isDanger).toBe(true)
		expect(w.find('[data-testid="cn-dialog-primary"]').attributes('variant')).toBe('error')
	})

	it('rejects an unknown variant', () => {
		const { validator } = CnDialog.props.variant
		expect(validator('danger')).toBe(true)
		expect(validator('error')).toBe(true)
		expect(validator('default')).toBe(true)
		expect(validator('loud')).toBe(false)
	})
})

describe('CnDialog danger: the focus goes to Cancel', () => {
	it('focuses Cancel on open', async () => {
		const w = mountInDocument(CnDialog, { name: 'Delete dashboard', variant: 'danger', showClose: true, primaryLabel: 'Delete dashboard' })
		await settle()
		const cancel = document.querySelector('.dialog__actions [data-cn-dialog-cancel]')
		expect(cancel).not.toBeNull()
		expect(document.activeElement).toBe(cancel)
		w.unmount()
	})

	it('sends the focus trap\'s first move inside the dialog back to Cancel, once', async () => {
		const w = mountInDocument(CnDialog, { name: 'Delete dashboard', variant: 'danger', showClose: true, primaryLabel: 'Delete dashboard' })
		await settle()
		const cancel = document.querySelector('.dialog__actions [data-cn-dialog-cancel]')
		const headerClose = document.querySelector('.cn-dialog-header__close')
		// The focus trap activates after the open transition and focuses the first tabbable.
		headerClose.focus()
		expect(document.activeElement).toBe(cancel)
		// After that the person moves the focus freely.
		headerClose.focus()
		expect(document.activeElement).toBe(headerClose)
		w.unmount()
	})

	it('stops redirecting a second after opening', async () => {
		jest.useFakeTimers()
		const w = mountInDocument(CnDialog, { name: 'Delete dashboard', variant: 'danger', showClose: true, primaryLabel: 'Delete dashboard' })
		await settle()
		jest.advanceTimersByTime(1000)
		const headerClose = document.querySelector('.cn-dialog-header__close')
		headerClose.focus()
		expect(document.activeElement).toBe(headerClose)
		w.unmount()
	})

	it('leaves the focus alone in a default dialog', async () => {
		const w = mountInDocument(CnDialog, { name: 'Save view', showClose: true, primaryLabel: 'Save' })
		await settle()
		const cancel = document.querySelector('.dialog__actions [data-cn-dialog-cancel]')
		expect(document.activeElement).not.toBe(cancel)
		w.unmount()
	})

	it('does nothing when the dialog has no Cancel', async () => {
		const w = mountInDocument(CnDialog, { name: 'Delete', variant: 'danger', primaryLabel: 'Delete' })
		await settle()
		expect(w.vm.cancelFocusArmed).toBe(false)
		w.unmount()
	})

	it('removes its listener on unmount', async () => {
		const remove = jest.spyOn(document, 'removeEventListener')
		const w = mountInDocument(CnDialog, { name: 'Delete', variant: 'danger', showClose: true, primaryLabel: 'Delete' })
		await settle()
		w.unmount()
		expect(remove).toHaveBeenCalledWith('focusin', expect.any(Function), true)
		remove.mockRestore()
	})
})

describe('CnConfirmDialog danger', () => {
	it.each(['danger', 'error'])('variant %s: danger shell, error-filled confirm, Cancel marked and focused', async (variant) => {
		const w = mountInDocument(CnConfirmDialog, { dialogTitle: 'Delete dashboard', confirmLabel: 'Delete dashboard', variant, kicker: 'Permits team' })
		await settle()
		expect(w.findComponent(CnDialog).props('variant')).toBe('danger')
		expect(w.findComponent(CnDialog).props('kicker')).toBe('Permits team')
		expect(document.querySelector('[data-testid="cn-confirm-dialog-confirm"]').getAttribute('data-variant')).toBe('error')
		const cancel = document.querySelector('[data-testid="cn-confirm-dialog-cancel"]')
		expect(cancel.hasAttribute('data-cn-dialog-cancel')).toBe(true)
		expect(document.activeElement).toBe(cancel)
		w.unmount()
	})

	it('a primary confirm is not a danger and keeps the focus where the trap puts it', async () => {
		const w = mountInDocument(CnConfirmDialog, { dialogTitle: 'Restore version', confirmLabel: 'Restore version' })
		await settle()
		expect(w.findComponent(CnDialog).props('variant')).toBe('default')
		expect(document.querySelector('[data-testid="cn-confirm-dialog-confirm"]').getAttribute('data-variant')).toBe('primary')
		expect(document.activeElement).not.toBe(document.querySelector('[data-testid="cn-confirm-dialog-cancel"]'))
		w.unmount()
	})
})

describe('CnDialog danger: the focus returns to the trigger', () => {
	/**
	 * Focus a trigger button in the document, as the click that opens the dialog does.
	 *
	 * @return {HTMLButtonElement} The trigger.
	 */
	function focusedTrigger() {
		const trigger = document.createElement('button')
		trigger.textContent = 'Delete dashboard'
		document.body.appendChild(trigger)
		trigger.focus()
		return trigger
	}

	it('gives the focus back to the button that opened it when it closes', async () => {
		jest.useFakeTimers()
		const trigger = focusedTrigger()
		const w = mountInDocument(CnDialog, { name: 'Delete dashboard', variant: 'danger', showClose: true, primaryLabel: 'Delete dashboard' })
		await settle()
		expect(document.activeElement).toBe(document.querySelector('[data-cn-dialog-cancel]'))
		w.unmount()
		jest.runAllTimers()
		expect(document.activeElement).toBe(trigger)
	})

	it('leaves the focus where something else already put it', async () => {
		jest.useFakeTimers()
		focusedTrigger()
		const other = document.createElement('input')
		document.body.appendChild(other)
		const w = mountInDocument(CnDialog, { name: 'Delete dashboard', variant: 'danger', showClose: true, primaryLabel: 'Delete dashboard' })
		await settle()
		w.unmount()
		other.focus()
		jest.runAllTimers()
		expect(document.activeElement).toBe(other)
	})

	it('does not move the focus for a trigger that is gone', async () => {
		jest.useFakeTimers()
		const trigger = focusedTrigger()
		const w = mountInDocument(CnDialog, { name: 'Delete dashboard', variant: 'danger', showClose: true, primaryLabel: 'Delete dashboard' })
		await settle()
		trigger.remove()
		w.unmount()
		jest.runAllTimers()
		expect(document.activeElement).toBe(document.body)
	})
})
