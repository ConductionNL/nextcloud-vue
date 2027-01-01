/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnChatPage over app endpoints (chat-page-endpoint): threads and messages
 * read from the app, a new message POSTed there, and a read-only transcript.
 *
 * @spec openspec/changes/chat-page-endpoint/specs/chat-page/spec.md#requirement-a-chat-page-reads-its-threads-and-messages-from-an-app-endpoint
 */
const mockGet = jest.fn()
const mockPost = jest.fn()
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: (...a) => mockGet(...a), post: (...a) => mockPost(...a) } }))

import { flushPromises, mount } from '@vue/test-utils'
import { TextDecoder, TextEncoder } from 'util'
import CnChatPage from '@/components/CnChatPage/CnChatPage.vue'
import { applyStreamEvent, chatMessagesOf, chatThreadsOf, createSseParser, fillThreadToken } from '@/components/CnChatPage/chatEndpoint.js'

const ThreadStub = {
	name: 'CnConversationThread',
	props: ['title', 'messages', 'loading', 'allowReply', 'endpoint', 'emptyText'],
	template: '<div class="thread-stub" />',
}

const stubs = { CnPageHeader: true, CnConversationThread: ThreadStub }

function answer(url) {
	if (url.endsWith('/threads')) {
		return Promise.resolve({ data: { results: [{ id: 't1', title: 'Budget' }, { id: 't2', title: 'Leave' }] } })
	}
	return Promise.resolve({ data: [{ id: 'm1', role: 'user', content: 'Hi' }, { id: 'm2', role: 'assistant', content: 'Hello' }] })
}

beforeEach(() => {
	mockGet.mockReset()
	mockGet.mockImplementation(answer)
})

describe('CnChatPage over app endpoints', () => {
	it('starts a thread linked to the chosen record and opens it', async () => {
		mockGet.mockImplementation((url) => (url.endsWith('/records')
			? Promise.resolve({ data: { results: [{ id: 'r1', title: 'Case 1' }, { id: 'r2', title: 'Case 2' }] } })
			: answer(url)))
		mockPost.mockReset()
		mockPost.mockResolvedValue({ data: { id: 't9', title: 'Case 2' } })
		const wrapper = mount(CnChatPage, {
			propsData: {
				threadsEndpoint: '/apps/portaliq/api/threads',
				messagesEndpoint: '/apps/portaliq/api/threads/{thread}/messages',
				recordsEndpoint: '/apps/portaliq/api/records',
			},
			stubs,
		})
		await flushPromises()
		const options = wrapper.findAll('[data-testid="cn-chat-page-record"] option')
		expect(options.map((o) => o.text()).slice(1)).toEqual(['Case 1', 'Case 2'])
		expect(wrapper.find('[data-testid="cn-chat-page-start-thread"]').attributes('disabled')).toBeDefined()
		await wrapper.find('[data-testid="cn-chat-page-record"]').setValue('r2')
		await wrapper.find('[data-testid="cn-chat-page-new-thread"]').trigger('submit')
		await flushPromises()
		expect(mockPost).toHaveBeenCalledWith(expect.stringContaining('/apps/portaliq/api/threads'), { record: 'r2' })
		expect(mockGet).toHaveBeenLastCalledWith(expect.stringContaining('/apps/portaliq/api/threads/t9/messages'))
		expect(wrapper.findComponent(ThreadStub).props('endpoint')).toBe('/apps/portaliq/api/threads/t9/messages')
	})

	it('starts a thread with the chosen agent', async () => {
		mockGet.mockImplementation((url) => (url.endsWith('/agents')
			? Promise.resolve({ data: [{ id: 'a1', title: 'Helper' }, { id: 'a2', title: 'Planner' }] })
			: answer(url)))
		mockPost.mockReset()
		mockPost.mockResolvedValue({ data: { id: 't3' } })
		const wrapper = mount(CnChatPage, {
			propsData: {
				threadsEndpoint: '/apps/hermiq/api/threads',
				messagesEndpoint: '/apps/hermiq/api/threads/{thread}/messages',
				agentsEndpoint: '/apps/hermiq/api/agents',
			},
			stubs,
		})
		await flushPromises()
		expect(wrapper.findAll('[data-testid="cn-chat-page-agent"] option').map((o) => o.text())).toEqual(['Helper', 'Planner'])
		await wrapper.find('[data-testid="cn-chat-page-agent"]').setValue('a2')
		await wrapper.find('[data-testid="cn-chat-page-new-thread"]').trigger('submit')
		await flushPromises()
		expect(mockPost).toHaveBeenCalledWith(expect.stringContaining('/apps/hermiq/api/threads'), { agent: 'a2' })
		expect(wrapper.findComponent(ThreadStub).props('endpoint')).toBe('/apps/hermiq/api/threads/t3/messages')
	})

	it('says no agent is available and offers no new thread when the agent list is empty', async () => {
		mockGet.mockImplementation((url) => (url.endsWith('/agents') ? Promise.resolve({ data: [] }) : answer(url)))
		const wrapper = mount(CnChatPage, {
			propsData: {
				threadsEndpoint: '/apps/hermiq/api/threads',
				messagesEndpoint: '/apps/hermiq/api/threads/{thread}/messages',
				agentsEndpoint: '/apps/hermiq/api/agents',
			},
			stubs,
		})
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-chat-page-no-agents"]').text()).toBe('No agent is available yet')
		expect(wrapper.find('[data-testid="cn-chat-page-agent"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-chat-page-new-thread"]').exists()).toBe(false)
	})

	it('draws no record chooser on a read-only transcript', async () => {
		const wrapper = mount(CnChatPage, {
			propsData: {
				threadsEndpoint: '/apps/portaliq/api/threads',
				messagesEndpoint: '/apps/portaliq/api/threads/{thread}/messages',
				recordsEndpoint: '/apps/portaliq/api/records',
				readOnly: true,
			},
			stubs,
		})
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-chat-page-new-thread"]').exists()).toBe(false)
		expect(mockGet).not.toHaveBeenCalledWith(expect.stringContaining('/records'))
	})

	it('lists the threads, opens the first and reads its messages', async () => {
		const wrapper = mount(CnChatPage, {
			propsData: { threadsEndpoint: '/apps/hermiq/api/threads', messagesEndpoint: '/apps/hermiq/api/threads/{thread}/messages' },
			stubs,
		})
		await flushPromises()
		expect(wrapper.find('iframe').exists()).toBe(false)
		expect(wrapper.findAll('[data-testid="cn-chat-page-thread"]').map((b) => b.text())).toEqual(['Budget', 'Leave'])
		const thread = wrapper.findComponent(ThreadStub)
		expect(thread.props('title')).toBe('Budget')
		expect(thread.props('endpoint')).toBe('/apps/hermiq/api/threads/t1/messages')
		expect(thread.props('allowReply')).toBe(true)
		expect(thread.props('messages').map((m) => [m.side, m.text])).toEqual([['us', 'Hi'], ['them', 'Hello']])
	})

	it('reads another thread when it is chosen', async () => {
		const wrapper = mount(CnChatPage, {
			propsData: { threadsEndpoint: '/apps/hermiq/api/threads', messagesEndpoint: '/apps/hermiq/api/threads/{thread}/messages' },
			stubs,
		})
		await flushPromises()
		await wrapper.findAll('[data-testid="cn-chat-page-thread"]').at(1).trigger('click')
		await flushPromises()
		expect(mockGet).toHaveBeenLastCalledWith(expect.stringContaining('/apps/hermiq/api/threads/t2/messages'))
		expect(wrapper.findComponent(ThreadStub).props('endpoint')).toBe('/apps/hermiq/api/threads/t2/messages')
	})

	it('shows a shared transcript without a composer', async () => {
		const wrapper = mount(CnChatPage, {
			propsData: { messagesEndpoint: '/apps/hermiq/api/shared/{thread}', thread: 'abc', readOnly: true },
			stubs,
		})
		await flushPromises()
		expect(wrapper.find('.cn-chat-page__threads').exists()).toBe(false)
		const thread = wrapper.findComponent(ThreadStub)
		expect(thread.props('allowReply')).toBe(false)
		expect(thread.props('endpoint')).toBe('')
		expect(thread.props('messages')).toHaveLength(2)
	})

	it('keeps the iframe when no messages endpoint is declared', () => {
		const wrapper = mount(CnChatPage, { propsData: { conversationSource: '/talk/abc' }, stubs })
		expect(wrapper.find('iframe').exists()).toBe(true)
		expect(mockGet).not.toHaveBeenCalled()
	})
})

describe('chatEndpoint helpers', () => {
	it('reads threads bare or under results, skipping rows without an id', () => {
		expect(chatThreadsOf([{ id: 1, name: 'A' }, { title: 'x' }])).toEqual([{ id: 1, title: 'A' }])
		expect(chatThreadsOf({ results: [{ id: 'b' }] })).toEqual([{ id: 'b', title: 'b' }])
		expect(chatThreadsOf(null)).toEqual([])
	})

	it('maps roles to sides, with an explicit side winning', () => {
		const messages = chatMessagesOf({ results: [{ role: 'user', text: 'a' }, { role: 'agent', content: 'b' }, { role: 'user', side: 'them', text: 'c' }] })
		expect(messages.map((m) => [m.id, m.side, m.text])).toEqual([[0, 'us', 'a'], [1, 'them', 'b'], [2, 'them', 'c']])
	})

	it('fills the thread token, encoded, and waits while there is no thread', () => {
		expect(fillThreadToken('/x/{thread}/m', 'a b')).toBe('/x/a%20b/m')
		expect(fillThreadToken('/x/{thread}/m', null)).toBe('')
		expect(fillThreadToken('/x/m', null)).toBe('/x/m')
		expect(fillThreadToken('', 't')).toBe('')
	})
})

describe('streamed answers', () => {
	it('parses events split across chunks, JSON or plain', () => {
		const events = []
		const parser = createSseParser((e) => events.push(e))
		parser.push('event: token\ndata: {"text":"Hel')
		parser.push('lo"}\n\ndata: plain\n\n')
		parser.push('event: done\ndata: {}')
		parser.end()
		expect(events).toEqual([
			{ event: 'token', data: { text: 'Hello' } },
			{ event: 'message', data: 'plain' },
			{ event: 'done', data: {} },
		])
	})

	it('builds the answer text, tool steps and citations', () => {
		const answer = { text: '', steps: [], citations: [] }
		applyStreamEvent(answer, { event: 'token', data: { text: 'Look' } })
		applyStreamEvent(answer, { event: 'tool_call', data: { id: 'c1', name: 'search', input: { q: 'x' } } })
		applyStreamEvent(answer, { event: 'tool_result', data: { id: 'c1', output: '3 hits' } })
		applyStreamEvent(answer, { event: 'message', data: 'ing' })
		applyStreamEvent(answer, { event: 'citation', data: { title: 'Policy', url: '/f/1' } })
		applyStreamEvent(answer, { event: 'unknown', data: {} })
		expect(answer).toEqual({
			text: 'Looking',
			steps: [{ id: 'c1', name: 'search', input: { q: 'x' }, output: '3 hits' }],
			citations: [{ title: 'Policy', url: '/f/1' }],
		})
	})
})

describe('streamed citations', () => {
	it('keeps only citations whose url has a safe scheme', () => {
		const answer = { text: '', steps: [], citations: [] }
		applyStreamEvent(answer, { event: 'citation', data: { title: 'Bad', url: 'javascript:alert(1)' } })
		applyStreamEvent(answer, { event: 'citation', data: { title: 'Data', url: 'data:text/html,x' } })
		applyStreamEvent(answer, { event: 'citation', data: { title: 'Good', url: 'https://example.org/a' } })
		expect(answer.citations).toEqual([{ title: 'Good', url: 'https://example.org/a' }])
	})
})

describe('CnChatPage streaming', () => {
	it('reads no events from a stream that answers with an error', async () => {
		const read = jest.fn()
		global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 500, body: { getReader: () => ({ read }) } })
		const error = jest.spyOn(console, 'error').mockImplementation(() => {})
		const wrapper = mount(CnChatPage, {
			propsData: { messagesEndpoint: '/apps/hermiq/api/threads/t1/messages', stream: true },
			stubs,
		})
		await flushPromises()
		wrapper.findComponent(ThreadStub).vm.$emit('send', 'Hi')
		await flushPromises()
		expect(read).not.toHaveBeenCalled()
		expect(error).toHaveBeenCalledWith('[CnChatPage] the streamed answer failed', expect.any(Error))
		expect(wrapper.findComponent(ThreadStub).props('messages').slice(-1)[0].text).toBe('')
		error.mockRestore()
		delete global.fetch
	})

	it('builds the answer from the stream and shows each tool call as a step', async () => {
		const chunks = ['event: token\ndata: {"text":"Found "}\n\n', 'event: tool_call\ndata: {"id":"c1","name":"search","input":{"q":"x"}}\n\n', 'event: tool_result\ndata: {"id":"c1","output":"3 hits"}\n\nevent: token\ndata: {"text":"three"}\n\n']
		const encoder = new TextEncoder()
		let i = 0
		global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, body: { getReader: () => ({ read: async () => (i < chunks.length ? { done: false, value: encoder.encode(chunks[i++]) } : { done: true }) }) } })
		global.TextDecoder = global.TextDecoder || TextDecoder
		const wrapper = mount(CnChatPage, {
			propsData: { messagesEndpoint: '/apps/hermiq/api/threads/t1/messages', stream: true },
			stubs,
		})
		await flushPromises()
		const thread = wrapper.findComponent(ThreadStub)
		expect(thread.props('endpoint')).toBe('')
		thread.vm.$emit('send', 'How many?')
		await flushPromises()
		expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/apps/hermiq/api/threads/t1/messages'), expect.objectContaining({ method: 'POST', body: JSON.stringify({ message: 'How many?' }) }))
		const messages = wrapper.findComponent(ThreadStub).props('messages')
		expect(messages.slice(-2).map((m) => [m.side, m.text])).toEqual([['us', 'How many?'], ['them', 'Found three']])
		await wrapper.vm.$nextTick()
		const steps = wrapper.findAll('[data-testid="cn-chat-page-step"]')
		expect(steps).toHaveLength(1)
		expect(steps[0].text()).toContain('search')
		expect(steps[0].text()).toContain('3 hits')
		delete global.fetch
	})

	it('drops the steps of an answer when another thread opens, and stops reading when the page is left', async () => {
		const chunks = ['event: tool_call\ndata: {"id":"c1","name":"search","input":null}\n\n']
		const encoder = new TextEncoder()
		let i = 0
		let signal = null
		global.fetch = jest.fn((url, options) => {
			signal = options.signal
			return Promise.resolve({ ok: true, status: 200, body: { getReader: () => ({ read: async () => (i < chunks.length ? { done: false, value: encoder.encode(chunks[i++]) } : { done: true }) }) } })
		})
		global.TextDecoder = global.TextDecoder || TextDecoder
		const wrapper = mount(CnChatPage, {
			propsData: { threadsEndpoint: '/apps/hermiq/api/threads', messagesEndpoint: '/apps/hermiq/api/threads/{thread}/messages', stream: true },
			stubs,
		})
		await flushPromises()
		wrapper.findComponent(ThreadStub).vm.$emit('send', 'Hi')
		await flushPromises()
		expect(wrapper.findAll('[data-testid="cn-chat-page-step"]')).toHaveLength(1)

		const buttons = wrapper.findAll('[data-testid="cn-chat-page-thread"]')
		await buttons[1].trigger('click')
		await flushPromises()
		expect(wrapper.findAll('[data-testid="cn-chat-page-step"]')).toHaveLength(0)

		expect(signal.aborted).toBe(false)
		wrapper.unmount()
		expect(signal.aborted).toBe(true)
		delete global.fetch
	})
})

describe('CnChatPage feedback', () => {
	it('offers a rating on every answer and posts it to the declared endpoint', async () => {
		mockPost.mockReset()
		mockPost.mockResolvedValue({ data: {} })
		const wrapper = mount(CnChatPage, {
			propsData: { messagesEndpoint: '/apps/hermiq/api/threads/t1/messages', feedbackEndpoint: '/apps/hermiq/api/threads/{thread}/feedback', thread: 't1' },
			stubs,
		})
		await flushPromises()
		const shown = wrapper.findComponent(ThreadStub).props('messages')
		expect(shown[0].actions).toBeUndefined()
		expect(shown[1].actions.map((a) => a.id)).toEqual(['rate-up', 'rate-down'])
		wrapper.findComponent(ThreadStub).vm.$emit('message-action', { action: 'rate-down', message: 'm2' })
		await flushPromises()
		expect(mockPost).toHaveBeenCalledWith(expect.stringContaining('/apps/hermiq/api/threads/t1/feedback'), { message: 'm2', rating: 'down' })
		const after = wrapper.findComponent(ThreadStub).props('messages')[1]
		expect(after.actions).toBeUndefined()
		expect(after.note).toBe('Thank you for your feedback')
	})
})

describe('CnChatPage thread search', () => {
	it('narrows the thread list by title', async () => {
		const wrapper = mount(CnChatPage, {
			propsData: { threadsEndpoint: '/apps/hermiq/api/threads', messagesEndpoint: '/apps/hermiq/api/threads/{thread}/messages', threadSearch: true },
			stubs,
		})
		await flushPromises()
		await wrapper.find('[data-testid="cn-chat-page-thread-search"]').setValue('lea')
		expect(wrapper.findAll('[data-testid="cn-chat-page-thread"]').map((b) => b.text())).toEqual(['Leave'])
	})

	it('draws no search box unless asked', async () => {
		const wrapper = mount(CnChatPage, {
			propsData: { threadsEndpoint: '/apps/hermiq/api/threads', messagesEndpoint: '/apps/hermiq/api/threads/{thread}/messages' },
			stubs,
		})
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-chat-page-thread-search"]').exists()).toBe(false)
	})
})

describe('CnChatPage thread filters, unread counts and Mark all as read', () => {
	const props = {
		threadsEndpoint: '/apps/portaliq/api/threads',
		messagesEndpoint: '/apps/portaliq/api/threads/{thread}/messages',
		threadFilters: [{ id: 'unread', label: 'Unread' }, { id: 'waiting', label: 'Waiting' }],
		markAllReadEndpoint: '/apps/portaliq/api/threads/read',
	}

	it('reads an unread count off a thread row and leaves it out when absent', () => {
		expect(chatThreadsOf([{ id: 1, title: 'A', unread: '3' }, { id: 2, title: 'B' }, { id: 3, title: 'C', unread: -2 }]))
			.toEqual([{ id: 1, title: 'A', unread: 3 }, { id: 2, title: 'B' }, { id: 3, title: 'C', unread: 0 }])
	})

	it('draws the unread count only on a row that has unread messages', async () => {
		mockGet.mockImplementation((url) => (url.endsWith('/threads')
			? Promise.resolve({ data: [{ id: 't1', title: 'Budget', unread: 2 }, { id: 't2', title: 'Leave', unread: 0 }] })
			: answer(url)))
		const wrapper = mount(CnChatPage, { propsData: props, stubs })
		await flushPromises()

		const counts = wrapper.findAll('[data-testid="cn-chat-page-unread"]')
		expect(counts).toHaveLength(1)
		expect(counts.at(0).text()).toBe('2')
	})

	it('reads the threads again with the chosen filter, and clears it when chosen twice', async () => {
		const wrapper = mount(CnChatPage, { propsData: props, stubs })
		await flushPromises()
		mockGet.mockClear()

		await wrapper.findAll('[data-testid="cn-chat-page-filter"]').at(1).trigger('click')
		await flushPromises()
		expect(mockGet).toHaveBeenCalledWith('/apps/portaliq/api/threads', { params: { filter: 'waiting' } })

		mockGet.mockClear()
		await wrapper.findAll('[data-testid="cn-chat-page-filter"]').at(1).trigger('click')
		await flushPromises()
		expect(mockGet.mock.calls[0]).toEqual(['/apps/portaliq/api/threads'])
	})

	it('POSTs Mark all as read and reads the thread list again', async () => {
		mockPost.mockReset()
		mockPost.mockResolvedValue({ data: {} })
		const wrapper = mount(CnChatPage, { propsData: props, stubs })
		await flushPromises()
		mockGet.mockClear()

		await wrapper.find('[data-testid="cn-chat-page-mark-all-read"]').trigger('click')
		await flushPromises()

		expect(mockPost).toHaveBeenCalledWith('/apps/portaliq/api/threads/read', {})
		expect(mockGet).toHaveBeenCalledWith('/apps/portaliq/api/threads')
	})

	it('draws neither the filters nor the action without the keys', async () => {
		const wrapper = mount(CnChatPage, { propsData: { threadsEndpoint: props.threadsEndpoint, messagesEndpoint: props.messagesEndpoint }, stubs })
		await flushPromises()

		expect(wrapper.find('[data-testid="cn-chat-page-filter"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="cn-chat-page-mark-all-read"]').exists()).toBe(false)
	})
})
