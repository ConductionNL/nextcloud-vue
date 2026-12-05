/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Accessibility coverage for CnCodeFrame (sandboxed-code-frame task 3): the
 * frame carries a title, and the placeholder and the stopped note read as text.
 */

const CnCodeFrame = require('../../src/components/CnCodeFrame/CnCodeFrame.vue').default
const { expectAccessible } = require('../../src/testing/a11y.js')
const { mountAttached } = require('./support/mountAttached.js')

let mockUser = { uid: 'jan' }
jest.mock('@nextcloud/auth', () => ({ getCurrentUser: () => mockUser }))

describe('CnCodeFrame: accessibility', () => {
	let wrapper

	afterEach(() => {
		wrapper?.unmount()
		mockUser = { uid: 'jan' }
	})

	it('has no WCAG 2.1 AA violations with the frame mounted', async () => {
		wrapper = mountAttached(CnCodeFrame, { propsData: { pageId: 'plan', title: 'Floor plan', codeFrameUrl: () => '/apps/buildiq/code/plan' } })
		expect(wrapper.find('iframe').attributes('title')).toBe('Floor plan')
		await expectAccessible(wrapper)
	})

	it('has no WCAG 2.1 AA violations on the placeholder and on the stopped note', async () => {
		mockUser = null
		wrapper = mountAttached(CnCodeFrame, { propsData: { pageId: 'plan' } })
		expect(wrapper.find('iframe').exists()).toBe(false)
		await expectAccessible(wrapper)
		wrapper.unmount()
		mockUser = { uid: 'jan' }
		wrapper = mountAttached(CnCodeFrame, { propsData: { pageId: 'plan', codeFrameUrl: () => '/apps/buildiq/code/plan' } })
		await wrapper.find('iframe').trigger('load')
		await wrapper.find('iframe').trigger('load')
		expect(wrapper.text()).toContain('This part stopped')
		await expectAccessible(wrapper)
	})
})
