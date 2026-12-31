/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A dashboard's description line can be chosen by the reader's role
 * (`config.descriptionByRole`), read against `manifest.runtime.user.primaryRole`.
 */
import { mount } from '@vue/test-utils'
import CnDashboardPage from '@/components/CnDashboardPage/CnDashboardPage.vue'
jest.mock('gridstack', () => ({ GridStack: { init: jest.fn() } }), { virtual: true })
jest.mock('gridstack/dist/gridstack.min.css', () => ({}), { virtual: true })

const stubs = {
	CnDashboardGrid: { template: '<div />', props: ['layout'] },
	CnWidgetWrapper: { template: '<div />' },
	NcButton: { template: '<button><slot /></button>' },
	NcEmptyContent: { template: '<div />' },
	NcLoadingIcon: { template: '<div />' },
}

/**
 * Mount a page for a reader whose primary role is `role`.
 *
 * @param {string|undefined} role The reader's primary role.
 * @param {object} props Extra props.
 * @return {object} The wrapper.
 */
function mountFor(role, props) {
	return mount(CnDashboardPage, {
		propsData: { title: 'Today', widgets: [], layout: [], ...props },
		provide: { cnManifest: { runtime: { user: { primaryRole: role } } } },
		stubs,
	})
}

const byRole = { hr: 'HR employee · school-wide', 'team-lead': 'team lead · school-wide' }

describe('CnDashboardPage: a description by role', () => {
	it('shows the line of the reader\'s role', () => {
		const wrapper = mountFor('hr', { description: 'Your day', descriptionByRole: byRole })
		expect(wrapper.vm.subtitleText).toBe('HR employee · school-wide')
	})

	it('keeps the plain description for a role without a line', () => {
		const wrapper = mountFor('instructor', { description: 'Your day', descriptionByRole: byRole })
		expect(wrapper.vm.subtitleText).toBe('Your day')
	})

	it('keeps the plain description when no role is known', () => {
		const wrapper = mountFor(undefined, { description: 'Your day', descriptionByRole: byRole })
		expect(wrapper.vm.subtitleText).toBe('Your day')
	})

	it('behaves as before without descriptionByRole', () => {
		const wrapper = mountFor('hr', { description: 'Your day' })
		expect(wrapper.vm.subtitleText).toBe('Your day')
	})

	it('shows the role line with no plain description at all', () => {
		const wrapper = mountFor('team-lead', { descriptionByRole: byRole })
		expect(wrapper.vm.subtitleText).toBe('team lead · school-wide')
	})
})
