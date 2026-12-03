// SPDX-License-Identifier: EUPL-1.2
// SPDX-FileCopyrightText: 2026 Conduction B.V.

import { flushPromises } from '@vue/test-utils'
import { openActionForm } from '../../src/utils/openActionForm.js'

const mockSeen = { actions: null, opened: null, provided: null, instance: null }

jest.mock('../../src/components/CnActionButtons/CnActionButtons.vue', () => ({
	__esModule: true,
	default: {
		name: 'CnActionButtons',
		props: ['actions'],
		emits: ['created'],
		data: () => ({ formEntry: null }),
		inject: { manifest: { from: 'cnManifest', default: null } },
		mounted() {
			mockSeen.actions = this.actions
			mockSeen.provided = this.manifest
			mockSeen.instance = this
		},
		methods: {
			async openForm(action) {
				mockSeen.opened = action
				if (action.fail) {
					throw new Error('schema unreadable')
				}
				this.formEntry = action
			},
		},
		template: '<div class="cn-action-buttons"><button>{{ actions[0].id }}</button></div>',
	},
}))

afterEach(() => {
	Object.assign(mockSeen, { actions: null, opened: null, provided: null, instance: null })
	document.body.innerHTML = ''
})

const ACTION = { id: 'new-ticket-from-mail', type: 'open-form', register: 'pipelinq', schema: 'ticket', props: { channel: 'email' } }

describe('openActionForm', () => {
	it('opens the action\'s form without showing its button and resolves with what it saved', async () => {
		const saved = openActionForm(ACTION, { setup: (app) => app.provide('cnManifest', { pages: [] }) })
		await flushPromises()

		expect(mockSeen.opened).toBe(ACTION)
		expect(mockSeen.actions).toEqual([ACTION])
		expect(mockSeen.provided).toEqual({ pages: [] })
		expect(document.body.firstElementChild.style.display).toBe('none')

		mockSeen.instance.$emit('created', { id: 'u-1', title: 'Vraag' })
		mockSeen.instance.formEntry = null
		await expect(saved).resolves.toEqual({ id: 'u-1', title: 'Vraag' })
		expect(document.body.children.length).toBe(0)
	})

	it('resolves with null when the dialog closes without saving', async () => {
		const saved = openActionForm(ACTION)
		await flushPromises()
		mockSeen.instance.formEntry = null
		await expect(saved).resolves.toBeNull()
		expect(document.body.children.length).toBe(0)
	})

	it('resolves with null when the form cannot open', async () => {
		await expect(openActionForm({ ...ACTION, fail: true })).resolves.toBeNull()
		expect(document.body.children.length).toBe(0)
	})
})
