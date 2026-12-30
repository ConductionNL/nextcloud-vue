/**
 * Tests for the `calendar` dashboard widget renderer (cn-widget-library).
 *
 * Covers the empty-agenda state when no calendar source is wired, and the
 * self-registering registry entry being present after importing the index.
 */

import { mount } from '@vue/test-utils'
import CnCalendarWidget from '@/components/CnCalendarWidget/CnCalendarWidget.vue'

describe('CnCalendarWidget renderer', () => {
	it('shows the empty state when no data source is available', () => {
		const wrapper = mount(CnCalendarWidget, { propsData: { content: {} } })
		const state = wrapper.find('.cn-calendar-widget__state')
		expect(state.exists()).toBe(true)
		expect(state.text()).toContain('No calendar available')
	})

	it('shows the no-events empty state when the source returns no events', async () => {
		const dataSource = { fetchEvents: jest.fn().mockResolvedValue({ events: [], failures: [] }) }
		const wrapper = mount(CnCalendarWidget, { propsData: { content: {}, dataSource } })
		await wrapper.vm.$nextTick()
		await Promise.resolve()
		await wrapper.vm.$nextTick()
		expect(dataSource.fetchEvents).toHaveBeenCalled()
		expect(wrapper.find('.cn-calendar-widget__state').text()).toContain('No events')
	})

	it('says no calendar is chosen, rather than claiming the diary is empty', async () => {
		// The host skips the fetch entirely when both source lists are empty
		// (LaunchPad's CalendarWidgetService guards each branch with `!== []`),
		// so an unconfigured widget returns zero events AND zero failures. That
		// is indistinguishable from a genuinely empty week, and the registry's
		// own defaultContent for this type is `internalCalendars: []`, so every
		// freshly added Calendar widget starts here.
		const dataSource = { fetchEvents: jest.fn().mockResolvedValue({ events: [], failures: [] }) }
		const wrapper = mount(CnCalendarWidget, {
			propsData: { content: { internalCalendars: [], externalIcsUrls: [] }, dataSource },
		})
		await wrapper.vm.$nextTick()
		await Promise.resolve()
		await wrapper.vm.$nextTick()

		const text = wrapper.find('.cn-calendar-widget__state').text()
		expect(text).toContain('No calendar is selected yet')
		// The false statement it replaces must be gone, not merely joined.
		expect(text).not.toContain('No events')
	})

	it('goes back to the no-events message once a calendar is chosen', async () => {
		const dataSource = { fetchEvents: jest.fn().mockResolvedValue({ events: [], failures: [] }) }
		const wrapper = mount(CnCalendarWidget, {
			propsData: { content: { internalCalendars: ['1'], externalIcsUrls: [] }, dataSource },
		})
		await wrapper.vm.$nextTick()
		await Promise.resolve()
		await wrapper.vm.$nextTick()

		const text = wrapper.find('.cn-calendar-widget__state').text()
		expect(text).toContain('No events')
		expect(text).not.toContain('No calendar is selected yet')
	})

	it('leaves a widget driven by dataSource alone on the ordinary empty message', async () => {
		// A host that passes no content blob has not "chosen no calendar" — it
		// is not using the content-driven configuration at all, and hijacking
		// its empty state would be a regression for every such consumer.
		const dataSource = { fetchEvents: jest.fn().mockResolvedValue({ events: [], failures: [] }) }
		const wrapper = mount(CnCalendarWidget, { propsData: { content: {}, dataSource } })
		await wrapper.vm.$nextTick()
		await Promise.resolve()
		await wrapper.vm.$nextTick()

		expect(wrapper.find('.cn-calendar-widget__state').text()).toContain('No events')
	})

	it('renders an agenda row from a supplied dataSource', async () => {
		const dataSource = {
			fetchEvents: jest.fn().mockResolvedValue({
				events: [{ uid: 'e1', title: 'Standup', start: new Date().toISOString() }],
				failures: [],
			}),
		}
		const wrapper = mount(CnCalendarWidget, { propsData: { content: {}, dataSource } })
		await wrapper.vm.$nextTick()
		await Promise.resolve()
		await wrapper.vm.$nextTick()
		expect(wrapper.text()).toContain('Standup')
	})
})

describe('CnCalendarWidget mode toggle', () => {
	it('pairs the light primary background of the active mode with its own text colour', () => {
		const source = require('fs').readFileSync(require('path').join(__dirname, '../../src/components/CnCalendarWidget/CnCalendarWidget.vue'), 'utf8')
		const start = source.indexOf('.cn-calendar-widget__mode-btn.is-active {')
		const rule = source.slice(start, source.indexOf('}', start))
		expect(rule).toContain('background: var(--color-primary-element-light,')
		expect(rule).toContain('color: var(--color-primary-element-light-text,')
	})
})

describe('calendar registry registration', () => {
	it('registers the calendar type after importing the renderer index', () => {
		let mod
		jest.isolateModules(() => {
			require('@/components/CnCalendarWidget/index.js')
			mod = require('@/components/CnWidgetGrid/dashboardWidgetRegistry.js')
		})
		const entry = mod.getWidgetTypeEntry('calendar')
		expect(entry).not.toBeNull()
		expect(entry.renderer).toBeTruthy()
		expect(entry.defaultContent).toMatchObject({ viewMode: 'agenda' })
	})
})

describe('CnCalendarWidget agenda times, failed sources and slow loads', () => {
	/**
	 * Mount with a source answering `payload` and let the fetch settle.
	 *
	 * @param {object} payload The source's answer.
	 * @param {object} content The widget content.
	 * @return {Promise<object>} The wrapper.
	 */
	async function mountWith(payload, content = {}) {
		const dataSource = { fetchEvents: jest.fn().mockResolvedValue(payload) }
		const wrapper = mount(CnCalendarWidget, { propsData: { content, dataSource } })
		await Promise.resolve()
		await wrapper.vm.$nextTick()
		await wrapper.vm.$nextTick()
		return wrapper
	}

	it('shows an agenda row\'s start and end time', async () => {
		const start = new Date()
		start.setHours(9, 0, 0, 0)
		const end = new Date(start)
		end.setHours(10, 30)
		const wrapper = await mountWith({ events: [{ uid: 'a', title: 'Sync', start: start.toISOString(), end: end.toISOString() }], failures: [] })
		expect(wrapper.find('.cn-calendar-widget__agenda-time').text()).toBe('09:00 – 10:30')
	})

	it('stacks time over title and place in the stacked layout', async () => {
		const start = new Date()
		start.setHours(11, 0, 0, 0)
		const wrapper = await mountWith(
			{ events: [{ uid: 'a', title: 'Havenpark meeting', location: 'Talk', start: start.toISOString() }], failures: [] },
			{ agendaLayout: 'stacked' },
		)
		expect(wrapper.find('[data-testid="cn-calendar-widget-list"]').classes()).toContain('cn-calendar-widget__list--stacked')
		expect(wrapper.find('.cn-calendar-widget__list-title').text()).toBe('Havenpark meeting')
	})

	it('draws the start-time list as the start beside a bold title and its place', async () => {
		const start = new Date()
		start.setHours(7, 30, 0, 0)
		const end = new Date(start)
		end.setHours(8, 0)
		const wrapper = await mountWith(
			{ events: [{ uid: 'a', title: 'Overdracht nachtdienst', location: 'Teamkamer', start: start.toISOString(), end: end.toISOString() }], failures: [] },
			{ agendaLayout: 'start' },
		)
		expect(wrapper.find('[data-testid="cn-calendar-widget-list"]').classes()).toContain('cn-calendar-widget__list--start')
		expect(wrapper.find('.cn-calendar-widget__list-time').text()).toBe('07:30')
		expect(wrapper.find('.cn-calendar-widget__list-place').text()).toBe('Teamkamer')
	})

	it('draws a week in the start-time list without day headings, a later day as its weekday and start', async () => {
		const today = new Date()
		today.setHours(9, 0, 0, 0)
		const later = new Date(today)
		later.setDate(later.getDate() + 2)
		later.setHours(10, 0)
		const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][later.getDay()]
		const wrapper = await mountWith(
			{ events: [{ uid: 'a', title: 'Lecture', start: today.toISOString() }, { uid: 'b', title: 'Faculty board', start: later.toISOString() }], failures: [] },
			{ agendaLayout: 'start', daysAhead: 6 },
		)
		expect(wrapper.find('.cn-calendar-widget__agenda-header').exists()).toBe(false)
		expect(wrapper.findAll('.cn-calendar-widget__list-time').map((e) => e.text())).toEqual(['09:00', `${weekday} 10:00`])
	})

	it('draws the marked list as start time and title in one line, place below, a bar in the event colour', async () => {
		const today = new Date()
		today.setHours(9, 30, 0, 0)
		const later = new Date(today)
		later.setDate(later.getDate() + 1)
		later.setHours(11, 0)
		const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][later.getDay()]
		const wrapper = await mountWith(
			{
				events: [
					{ uid: 'a', title: 'Week start', location: 'Room 3.08', start: today.toISOString(), color: '#00526e' },
					{ uid: 'b', title: 'Counter visit', start: later.toISOString() },
				],
				failures: [],
			},
			{ agendaLayout: 'marked', daysAhead: 2 },
		)
		expect(wrapper.find('[data-testid="cn-calendar-widget-list"]').classes()).toContain('cn-calendar-widget__list--marked')
		expect(wrapper.find('.cn-calendar-widget__agenda-header').exists()).toBe(false)
		expect(wrapper.find('.cn-calendar-widget__list-time').exists()).toBe(false)
		expect(wrapper.findAll('.cn-calendar-widget__list-title').map((e) => e.text())).toEqual(['09:30 Week start', `${weekday} 11:00 Counter visit`])
		expect(wrapper.find('.cn-calendar-widget__list-place').text()).toBe('Room 3.08')
		const marks = wrapper.findAll('.cn-calendar-widget__list-mark')
		expect(marks).toHaveLength(2)
		expect(marks[0].attributes('style')).toContain('background-color')
		expect(marks[1].attributes('style')).toBeUndefined()
	})

	it('colours a marked row by the first markVariantWhen rule it matches', async () => {
		const at = (h) => {
			const d = new Date()
			d.setHours(h, 0, 0, 0)
			return d.toISOString()
		}
		const wrapper = await mountWith(
			{
				events: [
					{ uid: 'a', title: 'Week start', location: 'Room 3.08', start: at(9), color: '#00526e' },
					{ uid: 'b', title: 'Visit', location: 'Balie 2', start: at(11), color: '#00526e' },
					{ uid: 'c', title: 'Call back', location: 'telefonisch', start: at(14) },
				],
				failures: [],
			},
			{
				agendaLayout: 'marked',
				markVariantWhen: [
					{ field: 'location', contains: 'balie', variant: 'counter' },
					{ field: 'location', contains: 'Telefonisch', variant: 'phone' },
					{ field: 'location', contains: 'room', variant: 'Bad Name;' },
				],
			},
		)
		const marks = wrapper.findAll('.cn-calendar-widget__list-mark').map((m) => m.attributes('style') || '')
		expect(marks[0]).not.toContain('--cn-calendar-mark-')
		expect(marks[1]).toContain('var(--cn-calendar-mark-counter')
		expect(marks[2]).toContain('var(--cn-calendar-mark-phone')
	})

	it('reads daysAhead 0 as today alone', async () => {
		const wrapper = await mountWith({ events: [], failures: [] }, { daysAhead: 0 })
		expect(wrapper.vm.daysAhead).toBe(0)
		expect(wrapper.vm.emptyMessage).toBe('No events today')
	})

	it('draws the list layout as time beside title and place, without a day heading for one day', async () => {
		const start = new Date()
		start.setHours(9, 30, 0, 0)
		const end = new Date(start)
		end.setHours(10, 0)
		const wrapper = await mountWith(
			{ events: [{ uid: 'a', title: 'Week start', location: 'City office, room 2.14', start: start.toISOString(), end: end.toISOString(), calendarName: 'Personal' }], failures: [] },
			{ agendaLayout: 'list', showTitle: false, showViewModes: false },
		)
		expect(wrapper.find('[data-testid="cn-calendar-widget-list"]').exists()).toBe(true)
		expect(wrapper.find('.cn-calendar-widget__list-time').text()).toBe('09:30 - 10:00')
		expect(wrapper.find('.cn-calendar-widget__list-title').text()).toBe('Week start')
		expect(wrapper.find('.cn-calendar-widget__list-place').text()).toBe('City office, room 2.14')
		expect(wrapper.find('.cn-calendar-widget__agenda-header').exists()).toBe(false)
		expect(wrapper.text()).not.toContain('Personal')
	})

	it('ends an online meeting\'s row with Join to its address, and no other row', async () => {
		const at = (h) => {
			const d = new Date()
			d.setHours(h, 0, 0, 0)
			return d.toISOString()
		}
		const events = [
			{ uid: 'a', title: 'Havenpark meeting', location: 'Talk, online', url: 'https://cloud.example.nl/call/abc', start: at(9) },
			{ uid: 'b', title: 'Front desk', location: 'Desk 3', url: null, start: at(10) },
			{ uid: 'c', title: 'Odd link', url: 'javascript:alert(1)', start: at(11) },
		]
		for (const agendaLayout of ['start', 'list']) {
			const wrapper = await mountWith({ events, failures: [] }, { agendaLayout })
			const rows = wrapper.findAll('.cn-calendar-widget__list-row')
			const join = rows.at(0).find('a.cn-calendar-widget__list-join')
			expect(join.text()).toBe('Join')
			expect(join.attributes('href')).toBe('https://cloud.example.nl/call/abc')
			expect(join.attributes('target')).toBe('_blank')
			expect(join.attributes('rel')).toBe('noopener noreferrer')
			expect(join.attributes('aria-label')).toBe('Join Havenpark meeting')
			expect(rows.at(0).classes()).toContain('cn-calendar-widget__list-row--join')
			expect(rows.at(1).find('.cn-calendar-widget__list-join').exists()).toBe(false)
			expect(rows.at(2).find('.cn-calendar-widget__list-join').exists()).toBe(false)
		}
	})

	it('content.joinAction: a filled pill while the meeting runs, outlined before, none after', async () => {
		const at = (h, m = 0) => {
			const d = new Date()
			d.setHours(h, m, 0, 0)
			return d
		}
		jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval'] })
		jest.setSystemTime(at(10, 10))
		try {
			const events = [
				{ uid: 'run', title: 'Stand-up', callUrl: 'https://cloud.example.nl/call/run', url: null, start: at(10).toISOString(), end: at(10, 30).toISOString() },
				{ uid: 'later', title: 'Review', callUrl: 'https://cloud.example.nl/call/later', start: at(11).toISOString(), end: at(11, 30).toISOString() },
				{ uid: 'past', title: 'Intake', callUrl: 'https://cloud.example.nl/call/past', start: at(8).toISOString(), end: at(9).toISOString() },
			]
			const wrapper = await mountWith({ events, failures: [] }, { agendaLayout: 'list', joinAction: { field: 'callUrl', label: 'Deelnemen' } })
			const rowFor = (title) => wrapper.findAll('.cn-calendar-widget__list-row').filter((r) => r.text().includes(title)).at(0)
			const running = rowFor('Stand-up').find('a.cn-calendar-widget__list-join')
			expect(running.text()).toBe('Deelnemen')
			expect(running.attributes('href')).toBe('https://cloud.example.nl/call/run')
			expect(running.attributes('aria-label')).toBe('Deelnemen Stand-up')
			expect(running.classes()).not.toContain('cn-calendar-widget__list-join--upcoming')
			const upcoming = rowFor('Review').find('a.cn-calendar-widget__list-join')
			expect(upcoming.classes()).toContain('cn-calendar-widget__list-join--upcoming')
			expect(rowFor('Intake').find('.cn-calendar-widget__list-join').exists()).toBe(false)
		} finally {
			jest.useRealTimers()
		}
	})

	it('draws no Join in the stacked layout, which has no column for it', async () => {
		const start = new Date()
		start.setHours(9, 0, 0, 0)
		const wrapper = await mountWith(
			{ events: [{ uid: 'a', title: 'Havenpark meeting', url: 'https://cloud.example.nl/call/abc', start: start.toISOString() }], failures: [] },
			{ agendaLayout: 'stacked' },
		)
		expect(wrapper.find('.cn-calendar-widget__list-join').exists()).toBe(false)
	})

	it('shows the start alone for an event without a later end, and All day for an all-day event', async () => {
		const start = new Date()
		start.setHours(9, 0, 0, 0)
		const wrapper = await mountWith({
			events: [
				{ uid: 'a', title: 'No end', start: start.toISOString() },
				{ uid: 'b', title: 'Holiday', start: start.toISOString(), end: start.toISOString(), allDay: true },
			],
			failures: [],
		})
		const times = wrapper.findAll('.cn-calendar-widget__agenda-time').map((w) => w.text())
		expect(times).toEqual(['09:00', 'All day'])
	})

	it('names a failed source in a small notice above the events, with details on click', async () => {
		const wrapper = await mountWith({
			events: [{ uid: 'a', title: 'Kept', start: new Date().toISOString() }],
			failures: ['https://example.com/broken.ics'],
		})
		const notice = wrapper.find('.cn-calendar-widget__notice')
		expect(notice.attributes('role')).toBe('status')
		expect(notice.classes()).not.toContain('cn-calendar-widget__notice--prominent')
		expect(notice.text()).toContain('1 calendar source unavailable')
		expect(notice.text()).not.toContain('broken.ics')
		await notice.find('button').trigger('click')
		expect(wrapper.find('.cn-calendar-widget__notice-list').text()).toContain('https://example.com/broken.ics')
		expect(wrapper.find('.cn-calendar-widget__agenda-row').text()).toContain('Kept')
	})

	it('makes the notice prominent next to the empty state when every source failed', async () => {
		const wrapper = await mountWith(
			{ events: [], failures: [{ source: 'https://a.example/x.ics', error: 'timeout' }, 'https://b.example/y.ics'] },
			{ internalCalendars: [], externalIcsUrls: ['https://a.example/x.ics', 'https://b.example/y.ics'] },
		)
		const notice = wrapper.find('.cn-calendar-widget__notice')
		expect(notice.attributes('role')).toBe('alert')
		expect(notice.classes()).toContain('cn-calendar-widget__notice--prominent')
		expect(notice.text()).toContain('2 calendar sources unavailable')
		expect(wrapper.find('.cn-calendar-widget__state').text()).toContain('No events in the next 14 days')
		await notice.find('button').trigger('click')
		expect(wrapper.find('.cn-calendar-widget__notice-list').text()).toContain('https://a.example/x.ics: timeout')
	})

	it('reports loaded when the slow notice appears, so the host shows it', async () => {
		jest.useFakeTimers()
		try {
			const dataSource = { fetchEvents: jest.fn(() => new Promise(() => {})) }
			const wrapper = mount(CnCalendarWidget, { propsData: { content: {}, dataSource } })
			await wrapper.vm.$nextTick()
			expect(wrapper.emitted('loaded')).toBeUndefined()

			jest.advanceTimersByTime(29000)
			await wrapper.vm.$nextTick()
			expect(wrapper.emitted('loaded')).toBeUndefined()

			jest.advanceTimersByTime(1000)
			await wrapper.vm.$nextTick()
			expect(wrapper.text()).toContain('The calendars are taking too long to load.')
			expect(wrapper.emitted('loaded')).toHaveLength(1)

			// The late answer (or a Retry) does not report loaded a second time.
			dataSource.fetchEvents.mockResolvedValueOnce({ events: [], failures: [] })
			await wrapper.find('.cn-calendar-widget__retry').trigger('click')
			await Promise.resolve()
			await wrapper.vm.$nextTick()
			expect(wrapper.emitted('loaded')).toHaveLength(1)
			wrapper.unmount()
		} finally {
			jest.useRealTimers()
		}
	})

	it('replaces the loading text with a notice and Retry after 30 seconds', async () => {
		jest.useFakeTimers()
		try {
			const dataSource = { fetchEvents: jest.fn(() => new Promise(() => {})) }
			const wrapper = mount(CnCalendarWidget, { propsData: { content: {}, dataSource } })
			await wrapper.vm.$nextTick()
			expect(wrapper.text()).toContain('Loading calendars…')

			jest.advanceTimersByTime(29000)
			await wrapper.vm.$nextTick()
			expect(wrapper.text()).toContain('Loading calendars…')

			jest.advanceTimersByTime(1000)
			await wrapper.vm.$nextTick()
			expect(wrapper.text()).not.toContain('Loading calendars…')
			expect(wrapper.text()).toContain('The calendars are taking too long to load.')

			dataSource.fetchEvents.mockResolvedValueOnce({ events: [], failures: [] })
			await wrapper.find('.cn-calendar-widget__retry').trigger('click')
			await Promise.resolve()
			await wrapper.vm.$nextTick()
			expect(dataSource.fetchEvents).toHaveBeenCalledTimes(2)
			expect(wrapper.text()).toContain('No events in the next 14 days')
			wrapper.unmount()
		} finally {
			jest.useRealTimers()
		}
	})
})
