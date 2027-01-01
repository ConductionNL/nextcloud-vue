/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A store section shows a note that the answer of its route asks for, such as
 * a rate-limit hint, above its cards.
 *
 * @spec openspec/changes/store-section-notes/specs/store-page/spec.md#requirement-a-store-section-shows-the-notes-its-answer-asks-for
 */

import { mount } from '@vue/test-utils'
import CnStoreSection from '../../src/components/CnStorePage/CnStoreSection.vue'

const section = {
	id: 'github',
	title: 'Apps on GitHub',
	url: '/apps/buildiq/api/shop/github/search',
	notes: [
		{ when: 'rateLimited', text: 'GitHub is rate-limiting anonymous browsing right now.', type: 'warning' },
		{ when: 'rateLimited', unless: 'credentialUsed', text: 'Add a GitHub credential to raise the rate limit.' },
		{ when: 'outcome', equals: 'unreachable', text: 'GitHub could not be reached right now.', type: 'warning' },
	],
}

async function flush() {
	await new Promise((resolve) => setTimeout(resolve, 0))
	await new Promise((resolve) => setTimeout(resolve, 0))
}

function answer(body) {
	global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => body })
}

async function factory(props = {}) {
	const wrapper = mount(CnStoreSection, { props: { section, canAct: true, ...props } })
	await flush()
	return wrapper
}

describe('CnStoreSection notes', () => {
	it('shows every note whose condition the answer meets, above the cards', async () => {
		answer({ rateLimited: true, credentialUsed: false, results: [{ id: 'a', title: 'App A' }] })
		const wrapper = await factory()
		const notes = wrapper.findAll('[data-testid="store-section-github-note"]')
		expect(notes).toHaveLength(2)
		expect(notes[0].text()).toBe('GitHub is rate-limiting anonymous browsing right now.')
		expect(notes[1].text()).toBe('Add a GitHub credential to raise the rate limit.')
		expect(wrapper.findAll('[data-testid="store-section-card"]')).toHaveLength(1)
		const html = wrapper.html()
		expect(html.indexOf('store-section-github-note')).toBeLessThan(html.indexOf('store-section-card'))
	})

	it('leaves out a note whose unless path is truthy', async () => {
		answer({ rateLimited: true, credentialUsed: true, results: [] })
		const wrapper = await factory()
		const notes = wrapper.findAll('[data-testid="store-section-github-note"]')
		expect(notes).toHaveLength(1)
		expect(notes[0].text()).toContain('rate-limiting')
	})

	it('shows no note when the answer does not ask for one', async () => {
		answer({ rateLimited: false, results: [{ id: 'a', title: 'App A' }] })
		const wrapper = await factory()
		expect(wrapper.find('[data-testid="store-section-github-note"]').exists()).toBe(false)
	})

	it('shows no note after a failed read or for a bare list answer', async () => {
		global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 500, json: async () => ({ rateLimited: true }) })
		const failed = await factory()
		expect(failed.find('[data-testid="store-section-github-note"]').exists()).toBe(false)

		answer([{ id: 'a', title: 'App A' }])
		const bare = await factory()
		expect(bare.find('[data-testid="store-section-github-note"]').exists()).toBe(false)
		expect(bare.findAll('[data-testid="store-section-card"]')).toHaveLength(1)
	})

	it('shows a note with equals only when the path holds that value', async () => {
		answer({ outcome: 'unreachable', rateLimited: false, cards: [] })
		const wrapper = await factory()
		const notes = wrapper.findAll('[data-testid="store-section-github-note"]')
		expect(notes).toHaveLength(1)
		expect(notes[0].text()).toBe('GitHub could not be reached right now.')

		answer({ outcome: 'ok', rateLimited: false, cards: [] })
		const ok = await factory()
		expect(ok.find('[data-testid="store-section-github-note"]').exists()).toBe(false)
	})

	it('translates the note text with the app function and falls back to the info type', async () => {
		answer({ rateLimited: true, credentialUsed: false, results: [] })
		const tr = jest.fn((key) => `nl:${key}`)
		const wrapper = await factory({ tr })
		const notes = wrapper.findAll('[data-testid="store-section-github-note"]')
		expect(notes[1].text()).toBe('nl:Add a GitHub credential to raise the rate limit.')
		expect(tr).toHaveBeenCalledWith('Add a GitHub credential to raise the rate limit.')
		expect(wrapper.vm.shownNotes[1].type).toBe('info')
		expect(wrapper.vm.shownNotes[0].type).toBe('warning')
	})
})
