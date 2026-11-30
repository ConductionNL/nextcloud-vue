/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnTimeCapture: Start, Pause and Stop run one timer; Stop books the time on
 * the object once through the offline queue; a running timer survives a
 * reload (pipelinq time-entry-mobile-offline 2.1, board PqMobiel).
 *
 * @spec openspec/changes/time-capture-widget/specs/time-capture-widget/spec.md
 */
import { mount } from '@vue/test-utils'
import fs from 'fs'
import path from 'path'
import { ref } from 'vue'
import CnTimeCapture, { clockOf, minutesOf } from '../../src/components/CnTimeCapture/CnTimeCapture.vue'

const mockPending = ref(0)
const mockEnqueue = jest.fn()
jest.mock('../../src/composables/useOfflineQueue.js', () => ({
	useOfflineQueue: jest.fn(() => ({ pendingCount: mockPending, enqueue: mockEnqueue })),
}))
const { useOfflineQueue } = require('../../src/composables/useOfflineQueue.js')

const T0 = Date.parse('2026-11-30T09:00:00.000Z')
const MIN = 60000

/**
 * Mount the widget on client Bakker.
 *
 * @param {object} props Extra props.
 * @return {import('@vue/test-utils').VueWrapper}
 */
function mountOn(props = {}) {
	return mount(CnTimeCapture, { props: { register: 'pipelinq', schema: 'client', objectId: 'c-bakker', queue: 'pipelinq-time', ...props } })
}

const at = (ms) => jest.setSystemTime(T0 + ms)
const click = (w, id) => w.find(`[data-testid="cn-time-capture-${id}"]`).trigger('click')
const text = (w, id) => w.find(`[data-testid="cn-time-capture-${id}"]`).text()

beforeEach(() => {
	jest.useFakeTimers()
	at(0)
	window.localStorage.clear()
	mockPending.value = 0
	mockEnqueue.mockReset()
	mockEnqueue.mockImplementation(async () => {
		mockPending.value += 1
		return 'key-1'
	})
	useOfflineQueue.mockClear()
})

afterEach(() => {
	jest.useRealTimers()
})

describe('CnTimeCapture', () => {
	it('uses the offline queue of its name', () => {
		mountOn()
		expect(useOfflineQueue).toHaveBeenCalledWith('pipelinq-time')
	})

	it('does not count the time it was paused', async () => {
		const w = mountOn()
		expect(text(w, 'clock')).toBe('0:00:00')
		await click(w, 'start')
		at(20 * MIN)
		await click(w, 'pause')
		expect(text(w, 'state')).toBe('Paused')
		at(30 * MIN)
		expect(w.find('[data-testid="cn-time-capture-start"]').text()).toBe('Resume')
		await click(w, 'start')
		at(40 * MIN)
		jest.advanceTimersByTime(1000)
		await w.vm.$nextTick()
		expect(text(w, 'clock')).toBe('0:30:01')
	})

	it('books the time on the object once through the queue, and says it waits', async () => {
		const w = mountOn({ note: ' Intake call ' })
		await click(w, 'start')
		at(25 * MIN + 10000)
		await click(w, 'stop')
		await Promise.resolve()
		await w.vm.$nextTick()
		expect(mockEnqueue).toHaveBeenCalledTimes(1)
		expect(mockEnqueue).toHaveBeenCalledWith({
			method: 'POST',
			url: '/apps/openregister/api/objects/pipelinq/client/c-bakker/time-tracker/time',
			body: { start: '2026-11-30T09:00:00.000Z', durationMinutes: 25, note: 'Intake call' },
		})
		expect(w.emitted('captured')[0][0]).toEqual({ key: 'key-1', start: '2026-11-30T09:00:00.000Z', durationMinutes: 25, objectId: 'c-bakker' })
		expect(text(w, 'pending')).toBe('1 entry waiting to be sent')
		expect(text(w, 'clock')).toBe('0:00:00')
		expect(text(w, 'state')).toBe('Not running')
		mockPending.value = 3
		await w.vm.$nextTick()
		expect(text(w, 'pending')).toBe('3 entries waiting to be sent')
		mockPending.value = 0
		await w.vm.$nextTick()
		expect(w.find('[data-testid="cn-time-capture-pending"]').exists()).toBe(false)
	})

	it('waits with Stop until an object is named', async () => {
		const w = mountOn({ objectId: '' })
		await click(w, 'start')
		expect(w.find('[data-testid="cn-time-capture-stop"]').attributes('disabled')).toBeDefined()
		expect(w.find('[data-testid="cn-time-capture-no-target"]').exists()).toBe(true)
		await w.vm.stopTimer()
		expect(mockEnqueue).not.toHaveBeenCalled()
		await w.setProps({ objectId: 'lead-7' })
		at(5 * MIN)
		await click(w, 'stop')
		expect(mockEnqueue.mock.calls[0][0].url).toBe('/apps/openregister/api/objects/pipelinq/client/lead-7/time-tracker/time')
	})

	it('keeps a timer paused when the capture cannot be kept, and says so', async () => {
		mockEnqueue.mockRejectedValueOnce(new Error('quota'))
		const w = mountOn()
		await click(w, 'start')
		at(3 * MIN)
		await click(w, 'stop')
		await Promise.resolve()
		await w.vm.$nextTick()
		expect(w.find('[data-testid="cn-time-capture-error"]').exists()).toBe(true)
		expect(text(w, 'state')).toBe('Paused')
		expect(text(w, 'clock')).toBe('0:03:00')
	})

	it('picks a running timer up after a reload', async () => {
		const first = mountOn()
		await click(first, 'start')
		first.unmount()
		at(10 * MIN)
		const again = mountOn()
		await again.vm.$nextTick()
		expect(text(again, 'state')).toBe('Running')
		expect(text(again, 'clock')).toBe('0:10:00')
		at(12 * MIN)
		await click(again, 'stop')
		expect(mockEnqueue.mock.calls[0][0].body).toEqual({ start: '2026-11-30T09:00:00.000Z', durationMinutes: 12 })
		expect(window.localStorage.getItem('cn-time-capture:pipelinq-time')).toBeNull()
	})

	it('runs on when storage refuses', async () => {
		const spy = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('refused')
		})
		const w = mountOn()
		await click(w, 'start')
		at(MIN)
		jest.advanceTimersByTime(1000)
		await w.vm.$nextTick()
		expect(text(w, 'state')).toBe('Running')
		spy.mockRestore()
	})

	it('books whole minutes, at least one and at most a day', () => {
		expect(minutesOf(10000)).toBe(1)
		expect(minutesOf(25 * MIN + 29000)).toBe(25)
		expect(minutesOf(25 * MIN + 31000)).toBe(26)
		expect(minutesOf(2000 * MIN)).toBe(1440)
		expect(clockOf(3723000)).toBe('1:02:03')
	})

	it('keeps the 48 px touch target above NcButton\'s own .button-vue rule', () => {
		const sfc = fs.readFileSync(path.join(__dirname, '../../src/components/CnTimeCapture/CnTimeCapture.vue'), 'utf8')
		const style = sfc.slice(sfc.indexOf('<style')).replace(/\/\*[\s\S]*?\*\//g, '')
		const match = style.match(/\n(\S[^{\n]*\.cn-time-capture__button)\s*\{([^}]*)\}/)
		expect(match).not.toBeNull()
		// Two classes outrank `.button-vue` whatever order the sheets load in.
		expect(match[1].trim()).toBe('.cn-time-capture .cn-time-capture__button')
		expect(match[2]).toContain('min-height: 48px')
		expect(match[2]).toContain('min-width: 96px')
	})
})
