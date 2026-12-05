/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Maker code renders in a fixed sandbox: the frame attributes, the
 * placeholder when it may not run, the stop on a second load, and only the
 * declared inputs posted.
 *
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-a-code-page-or-code-widget-renders-in-a-fixed-sandbox
 */
import { mount } from '@vue/test-utils'
import CnCodeFrame from '../../src/components/CnCodeFrame/CnCodeFrame.vue'

let mockUser = { uid: 'jan' }
jest.mock('@nextcloud/auth', () => ({ getCurrentUser: () => mockUser, getRequestToken: () => 'token-xyz' }))

const resolver = jest.fn(({ pageId }) => `/apps/buildiq/code/${pageId}`)
function mountFrame(props = {}) {
	return mount(CnCodeFrame, {
		props: { pageId: 'plan', title: 'Floor plan', codeFrameUrl: resolver, inputs: ['object'], inputValues: { object: { id: 7 }, user: { uid: 'jan' }, requesttoken: 'token-xyz' }, ...props },
		attachTo: document.body,
	})
}

afterEach(() => {
	mockUser = { uid: 'jan' }
	document.body.innerHTML = ''
})

describe('CnCodeFrame', () => {
	it('renders the iframe with the fixed sandbox and a title', () => {
		const w = mountFrame()
		const frame = w.find('iframe')
		expect(frame.exists()).toBe(true)
		expect(frame.attributes('sandbox')).toBe('allow-scripts')
		expect(frame.attributes('allow')).toBeUndefined()
		expect(frame.attributes('referrerpolicy')).toBe('no-referrer')
		expect(frame.attributes('title')).toBe('Floor plan')
		expect(frame.attributes('src')).toBe('/apps/buildiq/code/plan')
		expect(resolver).toHaveBeenCalledWith({ appId: '', pageId: 'plan', widgetId: '', kind: 'component' })
	})

	it('renders the placeholder and no frame without a resolver, without a user, or for a cross-origin URL', () => {
		expect(mountFrame({ codeFrameUrl: null }).find('iframe').exists()).toBe(false)
		expect(mountFrame({ codeFrameUrl: () => 'https://evil.example/doc' }).find('iframe').exists()).toBe(false)
		expect(mountFrame({ codeFrameUrl: () => 'javascript:alert(1)' }).find('iframe').exists()).toBe(false)
		mockUser = null
		const w = mountFrame()
		expect(w.find('iframe').exists()).toBe(false)
		expect(w.text()).toContain('Code for this part cannot run here.')
	})

	it('posts connect and only the declared inputs as JSON copies, never a token', async () => {
		const w = mountFrame()
		const post = jest.spyOn(w.find('iframe').element.contentWindow, 'postMessage')
		await w.find('iframe').trigger('load')
		expect(post).toHaveBeenCalledTimes(2)
		expect(post.mock.calls[0][0]).toMatchObject({ type: 'connect', channel: w.vm.channel, protocol: 1 })
		expect(post.mock.calls[1][0]).toEqual({ type: 'inputs', channel: w.vm.channel, data: { object: { id: 7 } } })
		expect(post.mock.calls[1][1]).toBe('*')
		expect(JSON.stringify(post.mock.calls)).not.toContain('token-xyz')
	})

	it('stops on a second load: removes the frame, says why, posts nothing more', async () => {
		const w = mountFrame()
		const frame = w.find('iframe')
		const post = jest.spyOn(frame.element.contentWindow, 'postMessage')
		await frame.trigger('load')
		await frame.trigger('load')
		expect(post).toHaveBeenCalledTimes(2)
		expect(w.find('iframe').exists()).toBe(false)
		expect(w.text()).toContain('This part stopped because it tried to open another page.')
		expect(w.emitted('stopped')).toHaveLength(1)
	})

	it('emits a checked request and ignores one from another window', async () => {
		const w = mountFrame()
		const frameWindow = w.find('iframe').element.contentWindow
		// jsdom's MessageEvent takes `source` in its init dictionary.
		window.dispatchEvent(new MessageEvent('message', { data: { type: 'notice', channel: w.vm.channel, text: 'Saved' }, origin: 'null', source: frameWindow }))
		window.dispatchEvent(new MessageEvent('message', { data: { type: 'notice', channel: w.vm.channel, text: 'Other' }, origin: 'null', source: window }))
		expect(w.emitted('request')).toEqual([[{ type: 'notice', channel: w.vm.channel, text: 'Saved' }]])
	})

	it('removes the frame on a message from a named origin', async () => {
		const w = mountFrame()
		const frameWindow = w.find('iframe').element.contentWindow
		window.dispatchEvent(new MessageEvent('message', { data: { type: 'notice', channel: w.vm.channel }, origin: 'http://localhost', source: frameWindow }))
		await w.vm.$nextTick()
		expect(w.find('iframe').exists()).toBe(false)
		expect(w.emitted('request')).toBeUndefined()
	})
})
