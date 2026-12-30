/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The incoming-webhook trigger's panel on the full canvas: address and copy,
 * the key shown once, "Make a new key", the check a caller passes, the run
 * input and the account every run acts as.
 *
 * @spec openspec/changes/flow-full-canvas/specs/flow-board/spec.md
 */
jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => `/index.php${url}` }))

const { mount } = require('@vue/test-utils')
const CnFlowWebhookPanel = require('../../src/components/CnFlowDetail/CnFlowWebhookPanel.vue').default

const TOKEN = '0123456789abcdef0123456789abcdef'

/**
 * @param {object} config The node's config.
 * @param {object} props  Extra props.
 * @return {object} The wrapper.
 */
function mountPanel(config = {}, props = {}) {
	return mount(CnFlowWebhookPanel, { props: { node: { id: 'hook', type: 'openregister.trigger-webhook', config }, ...props } })
}

const text = (w, id) => w.find(`[data-testid="${id}"]`).text()

describe('CnFlowWebhookPanel', () => {
	it('shows the full address from the token and copies it', async () => {
		const writeText = jest.fn(() => Promise.resolve())
		Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
		const w = mountPanel({ token: TOKEN, runAs: 'svc' })

		const address = `${window.location.origin}/index.php/apps/openregister/api/v1/flows/hooks/${TOKEN}`
		expect(text(w, 'flow-webhook-address')).toBe(address)

		await w.find('[data-testid="flow-webhook-copy"]').trigger('click')
		await w.vm.$nextTick()
		expect(writeText).toHaveBeenCalledWith(address)
		expect(w.text()).toContain('Address copied')
	})

	it('says the address comes with the first save', () => {
		const w = mountPanel()

		expect(w.find('[data-testid="flow-webhook-address"]').exists()).toBe(false)
		expect(w.find('[data-testid="flow-webhook-no-address"]').exists()).toBe(true)
		expect(w.find('[data-testid="flow-webhook-new-key"]').attributes('disabled')).toBeDefined()
	})

	it('shows an issued key once and emits dismiss on close', async () => {
		const w = mountPanel({ token: TOKEN }, { issued: { address: '/index.php/apps/openregister/api/v1/flows/hooks/x', secret: 's3cr3t' } })

		expect(text(w, 'flow-board-webhook-secret')).toBe('s3cr3t')
		expect(text(w, 'flow-webhook-address')).toBe(`${window.location.origin}/index.php/apps/openregister/api/v1/flows/hooks/x`)
		await w.find('[data-testid="flow-board-webhook-secrets-close"]').trigger('click')
		expect(w.emitted('dismiss')).toHaveLength(1)
	})

	it('emits rotate with the node id, and not while locked', async () => {
		const w = mountPanel({ token: TOKEN })
		await w.find('[data-testid="flow-webhook-new-key"]').trigger('click')
		expect(w.emitted('rotate')).toEqual([['hook']])

		const locked = mountPanel({ token: TOKEN }, { locked: true })
		expect(locked.find('[data-testid="flow-webhook-new-key"]').attributes('disabled')).toBeDefined()
	})

	it('explains the signature check and the 404 without a run by default', () => {
		const w = mountPanel({ token: TOKEN })

		expect(text(w, 'flow-webhook-check')).toContain('X-OpenRegister-Signature: HMAC-SHA256')
		expect(text(w, 'flow-webhook-check')).toContain('X-Delivery-Id:')
		expect(text(w, 'flow-webhook-refusal')).toContain('404')
		expect(text(w, 'flow-webhook-refusal')).toContain('no run')
	})

	it('names a declared delivery header', () => {
		const w = mountPanel({ token: TOKEN, deliveryId: { header: 'X-Request-Id' } })

		expect(text(w, 'flow-webhook-check')).toContain('X-Request-Id:')
	})

	it('explains the shared-secret check with its 401', () => {
		const w = mountPanel({ token: TOKEN, authentication: 'secret' })

		expect(text(w, 'flow-webhook-check')).toContain('X-OpenRegister-Secret')
		expect(text(w, 'flow-webhook-refusal')).toContain('401')
	})

	it('offers no key for an unchecked or profile trigger', () => {
		const none = mountPanel({ token: TOKEN, authentication: 'none' })
		expect(none.find('[data-testid="flow-webhook-new-key"]').exists()).toBe(false)
		expect(text(none, 'flow-webhook-check')).toContain('anyone')

		const profile = mountPanel({ token: TOKEN, authentication: { profile: 'p1' } })
		expect(profile.find('[data-testid="flow-webhook-new-key"]').exists()).toBe(false)
		expect(text(profile, 'flow-webhook-check')).toContain('connection profile')
	})

	it('names the account every run acts as', () => {
		expect(text(mountPanel({ runAs: ' svc-payments ' }), 'flow-webhook-run-as')).toBe('svc-payments')
		expect(text(mountPanel(), 'flow-webhook-run-as')).toBe('No account chosen')
	})
})
