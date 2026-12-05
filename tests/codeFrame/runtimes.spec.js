/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The frame-side runtimes: the evaluator answers expressions in strict mode
 * as JSON or an error; both runtimes answer only their parent and channel.
 *
 * @spec openspec/changes/sandboxed-code-frame/specs/code-frame/spec.md#requirement-expressions-run-in-one-sandboxed-frame-per-page
 */
import { answerEvaluate, evaluateExpression, installEvaluatorRuntime } from '../../src/codeFrame/evaluatorRuntime.js'
import { applyCodeFrameTheme, installFrameRuntime } from '../../src/codeFrame/frameRuntime.js'

/**
 * A fake frame window whose parent records what it receives.
 *
 * @return {object} The fake window.
 */
function fakeWindow() {
	const handlers = []
	const parent = {
		sent: [],
		postMessage(message, target) {
			this.sent.push({ message, target })
		},
	}
	return {
		parent,
		document,
		addEventListener: (type, fn) => handlers.push(fn),
		removeEventListener: (type, fn) => handlers.splice(handlers.indexOf(fn), 1),
		dispatch: (event) => handlers.slice().forEach((fn) => fn(event)),
		handlers,
	}
}

describe('evaluateExpression', () => {
	it('computes a column total over row (3 at 12.50 is 37.5)', () => {
		expect(evaluateExpression('row.aantal * row.prijs', { row: { aantal: 3, prijs: 12.5 } })).toEqual({ value: 37.5 })
	})

	it('reads values, user and route', () => {
		expect(evaluateExpression('values.a + "-" + user.uid + "-" + route.id', { values: { a: 'x' }, user: { uid: 'u1' }, route: { id: '7' } })).toEqual({ value: 'x-u1-7' })
	})

	it('answers an error for a throw, a syntax error, an empty text and a value that is not JSON', () => {
		expect(evaluateExpression('row.missing.deep', { row: {} })).toEqual({ error: 'thrown' })
		expect(evaluateExpression('row.(', {})).toEqual({ error: 'syntax' })
		expect(evaluateExpression('  ', {})).toEqual({ error: 'empty' })
		expect(evaluateExpression('undefined', {})).toEqual({ error: 'not-json' })
		expect(evaluateExpression('(() => { const a = {}; a.a = a; return a })()', {})).toEqual({ error: 'not-json' })
	})

	it('runs in strict mode', () => {
		expect(evaluateExpression('(function () { return this })()', {})).toEqual({ error: 'not-json' })
		expect(evaluateExpression('(() => { undeclared = 1; return 1 })()', {})).toEqual({ error: 'thrown' })
	})

	it('cannot close the function body early to run code beside it', () => {
		expect(evaluateExpression('1); globalThis.__escaped = true; (1', {})).toEqual({ value: 1 })
		// Whatever the text does, it ran inside the frame's own function; here the frame is jsdom.
		delete globalThis.__escaped
	})
})

describe('installEvaluatorRuntime', () => {
	it('answers evaluate on the channel from connect, and only its parent', () => {
		const win = fakeWindow()
		installEvaluatorRuntime(win)
		const A = 'a'.repeat(32)
		win.dispatch({ source: win.parent, data: { type: 'connect', channel: A } })
		win.dispatch({ source: win.parent, data: { type: 'evaluate', channel: A, batch: 1, items: [{ key: 'r1', expression: '2 * 3', scope: {} }] } })
		expect(win.parent.sent).toEqual([{ message: { type: 'values', channel: A, batch: 1, values: [{ key: 'r1', value: 6 }] }, target: '*' }])

		win.dispatch({ source: { other: true }, data: { type: 'evaluate', channel: A, batch: 2, items: [{ key: 'r', expression: '1' }] } })
		win.dispatch({ source: win.parent, data: { type: 'evaluate', channel: 'b'.repeat(32), batch: 3, items: [{ key: 'r', expression: '1' }] } })
		win.dispatch({ source: win.parent, data: { type: 'connect', channel: 'c'.repeat(32) } })
		win.dispatch({ source: win.parent, data: { type: 'evaluate', channel: 'c'.repeat(32), batch: 4, items: [{ key: 'r', expression: '1' }] } })
		expect(win.parent.sent).toHaveLength(1)
	})

	it('answers nothing before connect', () => {
		const win = fakeWindow()
		installEvaluatorRuntime(win)
		win.dispatch({ source: win.parent, data: { type: 'evaluate', channel: 'a'.repeat(32), batch: 1, items: [] } })
		expect(win.parent.sent).toEqual([])
	})

	it('keeps keys and errors per item', () => {
		expect(answerEvaluate({ channel: 'x', batch: 9, items: [{ key: 'a', expression: '1' }, { key: 'b', expression: 'nope.x' }] }))
			.toEqual({ type: 'values', channel: 'x', batch: 9, values: [{ key: 'a', value: 1 }, { key: 'b', error: 'thrown' }] })
	})
})

describe('installFrameRuntime', () => {
	it('exposes cn, sends requests on the channel from connect, and hands inputs to listeners', () => {
		const win = fakeWindow()
		const cn = installFrameRuntime(win)
		expect(win.cn).toBe(cn)
		cn.notice('before connect')
		expect(win.parent.sent).toEqual([])

		const A = 'a'.repeat(32)
		win.dispatch({ source: win.parent, data: { type: 'connect', channel: A, theme: { '--color-primary-element': '#00679e', 'not-a-var': 'x' } } })
		expect(document.documentElement.style.getPropertyValue('--color-primary-element')).toBe('#00679e')

		const seen = []
		cn.onInputs((inputs) => seen.push(inputs))
		win.dispatch({ source: win.parent, data: { type: 'inputs', channel: A, data: { object: { id: '1' } } } })
		win.dispatch({ source: { other: true }, data: { type: 'inputs', channel: A, data: { object: { id: 'evil' } } } })
		win.dispatch({ source: win.parent, data: { type: 'inputs', channel: 'b'.repeat(32), data: { object: { id: 'evil' } } } })
		expect(seen).toEqual([{ object: { id: '1' } }])
		expect(cn.inputs).toEqual({ object: { id: '1' } })

		cn.navigate('DqCase', { id: '1' })
		cn.notice('Saved')
		cn.setField('status', 'klaar')
		expect(win.parent.sent.map((s) => s.message)).toEqual([
			{ type: 'navigate', page: 'DqCase', params: { id: '1' }, channel: A },
			{ type: 'notice', text: 'Saved', channel: A },
			{ type: 'setField', field: 'status', value: 'klaar', channel: A },
		])
		expect(win.parent.sent.every((s) => s.target === '*')).toBe(true)
	})

	it('a listener that throws does not stop the others', () => {
		const win = fakeWindow()
		const cn = installFrameRuntime(win)
		const A = 'a'.repeat(32)
		win.dispatch({ source: win.parent, data: { type: 'connect', channel: A } })
		const seen = []
		cn.onInputs(() => {
			throw new Error('maker bug')
		})
		cn.onInputs((i) => seen.push(i))
		win.dispatch({ source: win.parent, data: { type: 'inputs', channel: A, data: { route: { id: '2' } } } })
		expect(seen).toEqual([{ route: { id: '2' } }])
	})

	it('applyCodeFrameTheme sets only custom properties', () => {
		applyCodeFrameTheme(document, { '--color-border': '#ccc', color: 'red', '--x': { evil: true } })
		expect(document.documentElement.style.getPropertyValue('--color-border')).toBe('#ccc')
		expect(document.documentElement.style.color).toBe('')
	})
})
