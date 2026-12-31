/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A record-less tool page draws the shared header and actions above one
 * registered component, lets it bleed, and guards leaving while it is dirty.
 *
 * @spec openspec/changes/page-shell-custom-widget/specs/page-shell/spec.md#requirement-a-tool-page-draws-the-shared-chrome-without-a-record
 */
import { mount } from '@vue/test-utils'
import CnToolPage from '../../src/components/CnToolPage/CnToolPage.vue'

const Player = {
	name: 'Player',
	props: { lessonId: { type: String, default: '' }, routeParams: { type: Object, default: () => ({}) } },
	emits: ['dirty'],
	template: '<div class="player" :data-lesson="lessonId" :data-route="routeParams.id" />',
}

/**
 * @param {object} props Page props.
 * @param {object} [router] A router double.
 * @return {object} The wrapper.
 */
function mountPage(props = {}, router = null, route = null) {
	return mount(CnToolPage, {
		props: { title: 'Lesson player', component: 'Player', ...props },
		global: {
			provide: { cnCustomComponents: { Player }, cnTranslate: (key) => key },
			stubs: { CnPageHeader: { props: ['title', 'description', 'breadcrumb'], template: '<h1 class="header">{{ title }}</h1>' }, CnDialog: { template: '<div class="dialog" data-testid="cn-leave-dialog"><slot /><slot name="actions" /></div>' } },
			mocks: { ...(router ? { $router: router } : {}), ...(route ? { $route: route } : {}) },
		},
	})
}

describe('CnToolPage', () => {
	it('draws the header above the registered component and forwards its props and route params', () => {
		const w = mountPage({ componentProps: { lessonId: 'l1' }, routeParams: { id: '9' } })

		expect(w.find('.header').text()).toBe('Lesson player')
		const player = w.find('.player')
		expect(player.attributes('data-lesson')).toBe('l1')
		expect(player.attributes('data-route')).toBe('9')
	})

	it('reads the route params from the route when the renderer passes none', () => {
		const w = mountPage({}, null, { name: 'player', params: { id: '42' }, query: {} })

		expect(w.find('.player').attributes('data-route')).toBe('42')
	})

	it('draws each header action and emits its id on click', async () => {
		const w = mountPage({ headerActions: [{ id: 'publish', label: 'Publish', primary: true }] })

		await w.find('[data-testid="cn-tool-page-action-publish"]').trigger('click')

		expect(w.emitted('action')[0]).toEqual(['publish'])
	})

	it('lets a bleed page use the whole content area', () => {
		expect(mountPage({ bleed: true }).classes()).toContain('cn-tool-page--bleed')
		expect(mountPage().classes()).not.toContain('cn-tool-page--bleed')
	})

	it('says so when the registered component is missing', () => {
		const w = mountPage({ component: 'Nope' })

		expect(w.find('[data-testid="cn-tool-page-missing"]').exists()).toBe(true)
		expect(w.find('.player').exists()).toBe(false)
	})

	it('allows leaving at once while nothing is dirty', async () => {
		const w = mountPage()

		await expect(w.vm.askLeave()).resolves.toBe(true)
		expect(w.find('[data-testid="cn-leave-dialog"]').exists()).toBe(false)
	})

	it('asks before leaving a dirty component and stays when the user stays', async () => {
		const w = mountPage()
		w.findComponent(Player).vm.$emit('dirty', true)

		const answer = w.vm.askLeave()
		await w.vm.$nextTick()
		expect(w.find('[data-testid="cn-leave-dialog"]').exists()).toBe(true)

		await w.find('[data-testid="cn-leave-stay"]').trigger('click')

		await expect(answer).resolves.toBe(false)
		expect(w.vm.dirty).toBe(true)
		expect(w.find('[data-testid="cn-leave-dialog"]').exists()).toBe(false)
	})

	it('leaves, and forgets the unsaved state, when the user confirms', async () => {
		const w = mountPage()
		w.findComponent(Player).vm.$emit('dirty', true)

		const answer = w.vm.askLeave()
		await w.vm.$nextTick()
		await w.find('[data-testid="cn-leave-confirm"]').trigger('click')

		await expect(answer).resolves.toBe(true)
		expect(w.vm.dirty).toBe(false)
	})

	it('guards the router while dirty and lets the route go once clean, then unregisters', async () => {
		const unregister = jest.fn()
		let guard = null
		const router = { beforeEach: jest.fn((fn) => {
			guard = fn
			return unregister
		}) }
		const w = mountPage({}, router)
		const next = jest.fn()

		guard({}, {}, next)
		expect(next).toHaveBeenLastCalledWith()

		w.findComponent(Player).vm.$emit('dirty', true)
		guard({}, {}, next)
		await w.vm.$nextTick()
		await w.find('[data-testid="cn-leave-stay"]').trigger('click')
		await Promise.resolve()
		expect(next).toHaveBeenLastCalledWith(false)

		w.unmount()
		expect(unregister).toHaveBeenCalled()
	})
})
