/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * layout-phone-width task 5: at phone width the form dialog asks for its full size.
 *
 * @spec openspec/changes/layout-phone-width/specs/phone-width-layout/spec.md#requirement-forms-are-full-screen-at-phone-width
 */
import { mount } from '@vue/test-utils'
import CnFormDialog from '@/components/CnFormDialog/CnFormDialog.vue'

const CnDialogStub = { name: 'CnDialog', props: ['size'], template: '<div class="dialog-stub"><slot /><slot name="actions" /></div>' }

/**
 * @param {boolean} matches whether the phone media query matches
 * @return {{ query: object, fire: Function }} the fake query and a change trigger
 */
function fakeMatchMedia(matches) {
	const listeners = []
	const query = {
		matches,
		addEventListener: jest.fn((type, fn) => listeners.push(fn)),
		removeEventListener: jest.fn(),
	}
	window.matchMedia = jest.fn(() => query)
	return { query, fire: (m) => listeners.forEach((fn) => fn({ matches: m })) }
}

/**
 * @param {object} props extra props
 * @return {object} wrapper
 */
function mountDialog(props = {}) {
	return mount(CnFormDialog, {
		propsData: { schema: { title: 'Leave', properties: { reason: { type: 'string', title: 'Reason' } } }, ...props },
		stubs: { CnDialog: CnDialogStub },
	})
}

describe('CnFormDialog at phone width', () => {
	const original = window.matchMedia
	afterEach(() => {
		window.matchMedia = original
	})

	it('asks for the full size on a phone', () => {
		fakeMatchMedia(true)
		expect(mountDialog().findComponent({ name: 'CnDialog' }).props('size')).toBe('full')
	})

	it('keeps its own size on a wide window', () => {
		fakeMatchMedia(false)
		expect(mountDialog({ size: 'large' }).findComponent({ name: 'CnDialog' }).props('size')).toBe('large')
	})

	it('follows the window when it crosses the breakpoint and stops listening on unmount', async () => {
		const { query, fire } = fakeMatchMedia(false)
		const wrapper = mountDialog()
		fire(true)
		await wrapper.vm.$nextTick()
		expect(wrapper.findComponent({ name: 'CnDialog' }).props('size')).toBe('full')
		wrapper.unmount()
		expect(query.removeEventListener).toHaveBeenCalledWith('change', expect.any(Function))
	})

	it('keeps its size where matchMedia does not exist', () => {
		window.matchMedia = undefined
		expect(mountDialog().findComponent({ name: 'CnDialog' }).props('size')).toBe('normal')
	})
})
