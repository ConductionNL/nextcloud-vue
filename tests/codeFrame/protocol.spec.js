/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The page checks every message from a frame: source, origin, shape, size,
 * channel and type, each on its own.
 *
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-the-page-checks-every-message-from-a-frame
 */
import {
	checkCodeFrameMessage,
	CODE_FRAME_MAX_MESSAGE_BYTES,
	CODE_FRAME_PROTOCOL,
	codeFrameConnectMessage,
	codeFrameInputsMessage,
	createCodeFrameChannel,
} from '../../src/codeFrame/protocol.js'

const frameA = { name: 'frame A window' }
const frameB = { name: 'frame B window' }
const A = 'a'.repeat(32)
const B = 'b'.repeat(32)
const event = (over = {}) => ({ source: frameA, origin: 'null', data: { type: 'notice', channel: A, text: 'Saved' }, ...over })
const check = (ev, expected = {}) => checkCodeFrameMessage(ev, { frameWindow: frameA, channel: A, ...expected })

describe('checkCodeFrameMessage', () => {
	it('accepts a well-formed request from its own frame', () => {
		expect(check(event())).toEqual({ ok: true, message: { type: 'notice', channel: A, text: 'Saved' } })
	})

	it('drops a message from another frame, even with the right channel', () => {
		expect(check(event({ source: frameB }))).toEqual({ ok: false, reason: 'source', removeFrame: false })
		expect(check(event({ source: null }))).toMatchObject({ ok: false, reason: 'source' })
	})

	it('ignores a notice carrying the other widget\'s channel (two code widgets on one dashboard)', () => {
		const second = { frameWindow: frameB, channel: B }
		// Frame A posts with B's channel: B's listener sees frame A as the source.
		expect(checkCodeFrameMessage(event({ data: { type: 'notice', channel: B, text: 'x' } }), second)).toMatchObject({ ok: false, reason: 'source' })
		// A's own listener refuses B's channel.
		expect(check(event({ data: { type: 'notice', channel: B, text: 'x' } }))).toMatchObject({ ok: false, reason: 'channel' })
	})

	it('removes the frame on an origin other than "null"', () => {
		expect(check(event({ origin: 'https://cloud.example.org' }))).toEqual({ ok: false, reason: 'origin', removeFrame: true })
		expect(check(event({ origin: '' }))).toMatchObject({ reason: 'origin', removeFrame: true })
	})

	it('drops data that is not a plain object', () => {
		for (const data of ['notice', null, [{ type: 'notice', channel: A }], new Date(), 3]) {
			expect(check(event({ data }))).toMatchObject({ ok: false, reason: 'shape', removeFrame: false })
		}
	})

	it('drops a message over 64 KB as JSON', () => {
		const text = 'x'.repeat(CODE_FRAME_MAX_MESSAGE_BYTES)
		expect(check(event({ data: { type: 'notice', channel: A, text } }))).toMatchObject({ ok: false, reason: 'size' })
		const fits = 'x'.repeat(CODE_FRAME_MAX_MESSAGE_BYTES - 200)
		expect(check(event({ data: { type: 'notice', channel: A, text: fits } }))).toMatchObject({ ok: true })
	})

	it('drops a wrong or missing channel', () => {
		expect(check(event({ data: { type: 'notice', text: 'x' } }))).toMatchObject({ reason: 'channel' })
		expect(check(event(), { channel: '' })).toMatchObject({ reason: 'channel' })
	})

	it('drops an unknown type, and a type of the other frame kind', () => {
		expect(check(event({ data: { type: 'fetch', channel: A } }))).toMatchObject({ reason: 'type' })
		expect(check(event({ data: { type: 'values', channel: A } }))).toMatchObject({ reason: 'type' })
		expect(check(event({ data: { type: 'values', channel: A } }), { kind: 'evaluator' })).toMatchObject({ ok: true })
		expect(check(event({ data: { type: 'notice', channel: A } }), { kind: 'evaluator' })).toMatchObject({ reason: 'type' })
	})
})

describe('page-to-frame messages', () => {
	it('makes a fresh 32-hex channel per mount', () => {
		const one = createCodeFrameChannel()
		expect(one).toMatch(/^[0-9a-f]{32}$/)
		expect(createCodeFrameChannel()).not.toBe(one)
	})

	it('announces the protocol on connect', () => {
		expect(codeFrameConnectMessage(A, { primary: '#00679e' })).toEqual({ type: 'connect', channel: A, protocol: CODE_FRAME_PROTOCOL, theme: { primary: '#00679e' } })
	})

	it('posts only the declared inputs, as JSON copies, and never a token', () => {
		const object = { id: 7, title: 'Plattegrond', when: new Date('2026-12-05T10:00:00Z') }
		const message = codeFrameInputsMessage(A, ['object'], { object, requesttoken: 'secret', user: { uid: 'u' } })
		expect(message).toEqual({ type: 'inputs', channel: A, data: { object: { id: 7, title: 'Plattegrond', when: '2026-12-05T10:00:00.000Z' } } })
		expect(message.data.object).not.toBe(object)
		expect(JSON.stringify(message)).not.toContain('secret')
	})
})

describe('size counts bytes, not characters', () => {
	it('counts a multi-byte character as more than one byte', () => {
		const euro = '€'.repeat(Math.ceil(CODE_FRAME_MAX_MESSAGE_BYTES / 3))
		expect(checkCodeFrameMessage({ source: frameA, origin: 'null', data: { type: 'notice', channel: A, text: euro } }, { frameWindow: frameA, channel: A })).toMatchObject({ reason: 'size' })
	})
})
