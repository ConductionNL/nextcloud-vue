/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnDecisionListWidget: the `decision-list` widget, a worklist of per-row
 * decisions (dossiq's MyArchivalReviews on DqMijnWerk; hermiq, learniq and
 * integriq approvals).
 *
 * @spec openspec/specs/decision-list-widget/spec.md#requirement-a-worklist-of-per-row-decisions
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnDecisionListWidget from '../../src/components/CnDecisionListWidget/CnDecisionListWidget.vue'
import { BUILT_IN_WIDGETS } from '../../src/components/CnWidgetGrid/builtInWidgets.js'
import { invalidateEndpointSourceCache } from '../../src/composables/useEndpointSource.js'
import { loadLazyComponent } from '../../src/utils/lazyComponent.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (p) => `/nc${p}`, generateOcsUrl: (p) => p }))

const REVIEWS = {
	source: { url: '/apps/openregister/api/archival/reviews/pending' },
	itemsPath: 'results',
	idField: 'entryId',
	title: '{title}',
	meta: 'Disposal date: {archiefactiedatum}',
	answers: [
		{ value: 'destroy', label: 'Destroy' },
		{ value: 'retain', label: 'Retain', fields: [{ field: 'newArchiefactiedatum', type: 'date', label: 'New disposal date' }] },
		{ value: 'transfer', label: 'Transfer' },
	],
	reason: { label: 'Why?' },
	submit: { request: { url: '/apps/openregister/api/archival/destruction-lists/{listId}/entries/{entryId}/decision' } },
	emptyText: 'You hold no archival decisions right now.',
}

const ENTRIES = [
	{ entryId: 'e-1', listId: 'l-1', title: 'Zaak 2019-0012', archiefactiedatum: '2026-11-01' },
	{ entryId: 'e-2', listId: 'l-1', title: 'Zaak 2019-0013', archiefactiedatum: '2026-11-02' },
]

const STUBS = {
	NcSelect: { name: 'NcSelect', props: ['modelValue', 'options', 'inputLabel'], emits: ['update:modelValue'], template: '<div class="select" />' },
	NcTextField: { props: ['modelValue', 'label'], emits: ['update:modelValue'], template: '<input :aria-label="label" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)">' },
	NcDateTimePickerNative: { name: 'NcDateTimePickerNative', props: ['modelValue', 'label'], emits: ['update:modelValue'], template: '<div class="date" />' },
	NcEmptyContent: { props: ['name', 'description'], template: '<div class="empty-content">{{ name }} {{ description }}<slot name="action" /></div>' },
	NcLoadingIcon: true,
}

/**
 * Mount the widget and let it read.
 *
 * @param {object} content The config.
 * @return {Promise<import('@vue/test-utils').VueWrapper>} The widget.
 */
async function mountList(content = REVIEWS) {
	const w = mount(CnDecisionListWidget, { props: { content }, global: { stubs: STUBS } })
	await flushPromises()
	return w
}

/**
 * Pick an answer on a row.
 *
 * @param {import('@vue/test-utils').VueWrapper} w The widget.
 * @param {string} id The row id.
 * @param {string} value The answer.
 * @return {Promise<void>}
 */
async function pick(w, id, value) {
	w.find(`[data-testid="cn-decision-list-row-${id}"]`).findComponent({ name: 'NcSelect' }).vm.$emit('update:modelValue', { id: value })
	await flushPromises()
}

const submitButton = (w, id) => w.find(`[data-testid="cn-decision-list-submit-${id}"]`)

describe('CnDecisionListWidget', () => {
	beforeEach(() => {
		axios.get.mockReset()
		axios.post.mockReset()
		invalidateEndpointSourceCache()
		axios.get.mockResolvedValue({ data: { results: ENTRIES } })
	})

	it('is the decision-list built-in widget and lists the rows with title and meta', async () => {
		expect(await loadLazyComponent(BUILT_IN_WIDGETS['decision-list'])).toBe(CnDecisionListWidget)
		const w = await mountList()
		expect(axios.get.mock.calls[0][0]).toBe('/nc/apps/openregister/api/archival/reviews/pending')
		const row = w.find('[data-testid="cn-decision-list-row-e-1"]')
		expect(row.text()).toContain('Zaak 2019-0012')
		expect(row.text()).toContain('Disposal date: 2026-11-01')
		expect(row.findComponent({ name: 'NcSelect' }).props('options').map((o) => o.label)).toEqual(['Destroy', 'Retain', 'Transfer'])
	})

	it('asks the answer\'s own fields, and sends only a complete decision, then drops the row', async () => {
		axios.post.mockResolvedValue({ data: {} })
		const w = await mountList()
		await pick(w, 'e-1', 'retain')
		const row = () => w.find('[data-testid="cn-decision-list-row-e-1"]')
		await row().find('input').setValue('Still in use by the court')
		expect(row().findComponent({ name: 'NcDateTimePickerNative' }).exists()).toBe(true)
		expect(submitButton(w, 'e-1').attributes('disabled')).toBeDefined()
		row().findComponent({ name: 'NcDateTimePickerNative' }).vm.$emit('update:modelValue', new Date(2031, 0, 15))
		await flushPromises()
		expect(submitButton(w, 'e-1').attributes('disabled')).toBeUndefined()
		await submitButton(w, 'e-1').trigger('click')
		await flushPromises()
		expect(axios.post).toHaveBeenCalledWith('/nc/apps/openregister/api/archival/destruction-lists/l-1/entries/e-1/decision', { answer: 'retain', reason: 'Still in use by the court', newArchiefactiedatum: '2031-01-15' })
		expect(w.find('[data-testid="cn-decision-list-row-e-1"]').exists()).toBe(false)
		expect(w.find('[data-testid="cn-decision-list-row-e-2"]').exists()).toBe(true)
		expect(w.emitted('decided')[0][0].id).toBe('e-1')
	})

	it('keeps a refused row with the server\'s words', async () => {
		axios.post.mockRejectedValue({ response: { data: { message: 'This list is already closed.' } } })
		const w = await mountList()
		await pick(w, 'e-2', 'destroy')
		await w.find('[data-testid="cn-decision-list-row-e-2"] input').setValue('Term passed')
		await submitButton(w, 'e-2').trigger('click')
		await flushPromises()
		expect(w.find('[data-testid="cn-decision-list-row-e-2"]').text()).toContain('This list is already closed.')
	})

	it('tells empty from broken, and retries', async () => {
		axios.get.mockResolvedValue({ data: { results: [] } })
		const empty = await mountList()
		expect(empty.find('[data-testid="cn-decision-list-empty"]').text()).toBe('You hold no archival decisions right now.')

		invalidateEndpointSourceCache()
		axios.get.mockRejectedValueOnce(new Error('Network down'))
		const broken = await mountList()
		expect(broken.find('[data-testid="cn-decision-list-error"]').text()).toContain('Network down')
		axios.get.mockResolvedValue({ data: { results: ENTRIES } })
		await broken.find('[data-testid="cn-decision-list-retry"]').trigger('click')
		await flushPromises()
		expect(broken.findAll('.cn-decision-list__row')).toHaveLength(2)
	})

	it('drops the reason when configured off', async () => {
		axios.post.mockResolvedValue({ data: {} })
		const w = await mountList({ ...REVIEWS, reason: false, answerField: 'verdict' })
		await pick(w, 'e-1', 'transfer')
		await submitButton(w, 'e-1').trigger('click')
		await flushPromises()
		expect(axios.post.mock.calls[0][1]).toEqual({ verdict: 'transfer' })
	})
	describe('a day and a total', () => {
		const DAY = {
			source: { url: '/apps/humaniq/api/my-day/close' },
			itemsPath: 'rows',
			idField: 'object',
			title: '{title}',
			dateParam: 'date',
			dateLabel: 'Day',
			total: { path: 'proposedMinutes', label: 'Proposed minutes' },
			answers: [{ value: 'book', label: 'Book' }],
			reason: false,
			submit: { request: { url: '/apps/humaniq/api/my-day/close/answer' } },
		}
		const today = () => {
			const d = new Date()
			return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
		}
		const answer = (date, minutes) => ({ data: { date, proposedMinutes: minutes, rows: [{ object: `o-${date}`, title: `Row of ${date}` }] } })

		beforeEach(() => invalidateEndpointSourceCache())

		it('reads today with the date parameter and shows the total from the whole response', async () => {
			axios.get.mockResolvedValueOnce(answer(today(), 140))
			const w = await mountList(DAY)
			expect(axios.get.mock.calls[0][1]).toEqual({ params: { date: today() } })
			expect(w.find('[data-testid="cn-decision-list-total"]').text()).toBe('Proposed minutes: 140')
			expect(w.find(`[data-testid="cn-decision-list-row-o-${today()}"]`).exists()).toBe(true)
		})

		it('starts on the day in the route query', async () => {
			axios.get.mockResolvedValueOnce(answer('2026-12-29', 30))
			const replace = jest.fn(() => Promise.resolve())
			const w = mount(CnDecisionListWidget, { props: { content: DAY }, global: { stubs: STUBS, mocks: { $route: { query: { date: '2026-12-29', tab: 'x' } }, $router: { replace } } } })
			await flushPromises()
			expect(axios.get.mock.calls[0][1]).toEqual({ params: { date: '2026-12-29' } })
			expect(w.findComponent({ name: 'NcDateTimePickerNative' }).props('modelValue')).toEqual(new Date(2026, 11, 29))
		})

		it('reads a picked day again and keeps it in the route query', async () => {
			axios.get.mockResolvedValueOnce(answer('2026-12-29', 30)).mockResolvedValueOnce(answer('2026-12-28', 75))
			const replace = jest.fn(() => Promise.resolve())
			const w = mount(CnDecisionListWidget, { props: { content: DAY }, global: { stubs: STUBS, mocks: { $route: { query: { date: '2026-12-29', tab: 'x' } }, $router: { replace } } } })
			await flushPromises()
			w.findComponent({ name: 'NcDateTimePickerNative' }).vm.$emit('update:modelValue', new Date(2026, 11, 28))
			await flushPromises()
			expect(axios.get.mock.calls[1][1]).toEqual({ params: { date: '2026-12-28' } })
			expect(replace).toHaveBeenCalledWith({ query: { date: '2026-12-28', tab: 'x' } })
			expect(w.find('[data-testid="cn-decision-list-total"]').text()).toBe('Proposed minutes: 75')
			expect(w.find('[data-testid="cn-decision-list-row-o-2026-12-28"]').exists()).toBe(true)
		})

		it('shows the total alone when it has no label', async () => {
			axios.get.mockResolvedValueOnce(answer(today(), 55))
			const w = await mountList({ ...DAY, total: { path: 'proposedMinutes' } })
			expect(w.find('[data-testid="cn-decision-list-total"]').text()).toBe('55')
		})

		it('ignores an empty pick and the same day', async () => {
			axios.get.mockResolvedValueOnce(answer(today(), 10))
			const w = await mountList(DAY)
			const picker = w.findComponent({ name: 'NcDateTimePickerNative' })
			picker.vm.$emit('update:modelValue', null)
			picker.vm.$emit('update:modelValue', new Date())
			await flushPromises()
			expect(axios.get).toHaveBeenCalledTimes(1)
		})

		it('shows neither without dateParam and total, and sends the source as it is', async () => {
			axios.get.mockResolvedValueOnce({ data: { results: ENTRIES } })
			const w = await mountList()
			expect(w.find('[data-testid="cn-decision-list-day"]').exists()).toBe(false)
			expect(w.find('[data-testid="cn-decision-list-total"]').exists()).toBe(false)
			expect(axios.get.mock.calls[0][1]).toEqual({ params: {} })
		})
	})

	describe('a row link and its parts', () => {
		const LINKED = {
			source: { url: '/apps/humaniq/api/my-day/close' },
			itemsPath: 'rows',
			idField: 'object',
			title: '{title}',
			link: '{url}',
			parts: { path: 'blocks', template: '{start} to {end}' },
			answers: [{ value: 'book', label: 'Book' }],
			reason: false,
			submit: { request: { url: '/apps/humaniq/api/my-day/close/answer' } },
		}
		const rows = (list) => ({ data: { rows: list } })

		beforeEach(() => invalidateEndpointSourceCache())

		it('links the title to the filled URL and lists each part under the row', async () => {
			axios.get.mockResolvedValueOnce(rows([{ object: 'a', title: 'Case A', url: '/apps/dossiq/cases/a', blocks: [{ start: '09:00', end: '09:45' }, { start: '14:00', end: '14:30' }] }]))
			const w = await mountList(LINKED)
			const link = w.find('[data-testid="cn-decision-list-link-a"]')
			expect(link.attributes('href')).toBe('/apps/dossiq/cases/a')
			expect(link.text()).toBe('Case A')
			expect(w.findAll('[data-testid="cn-decision-list-parts-a"] li').map((li) => li.text())).toEqual(['09:00 to 09:45', '14:00 to 14:30'])
		})

		it('shows a plain title when the link fills to nothing or to an unsafe URL', async () => {
			axios.get.mockResolvedValueOnce(rows([{ object: 'a', title: 'No link' }, { object: 'b', title: 'Script', url: 'javascript:alert(1)' }, { object: 'c', title: 'Other host', url: 'https://example.org/c' }]))
			const w = await mountList(LINKED)
			expect(w.find('[data-testid="cn-decision-list-link-a"]').exists()).toBe(false)
			expect(w.find('[data-testid="cn-decision-list-row-a"]').text()).toContain('No link')
			expect(w.find('[data-testid="cn-decision-list-link-b"]').exists()).toBe(false)
			expect(w.find('[data-testid="cn-decision-list-link-c"]').attributes('href')).toBe('https://example.org/c')
		})

		it('refuses a protocol-relative link, with a slash or a backslash after the first slash', async () => {
			axios.get.mockResolvedValueOnce(rows([{ object: 'a', title: 'Slashes', url: '//evil.example/a' }, { object: 'b', title: 'Backslash', url: '/\\evil.example/b' }, { object: 'c', title: 'Local', url: '/apps/dossiq/c' }]))
			const w = await mountList(LINKED)
			expect(w.find('[data-testid="cn-decision-list-link-a"]').exists()).toBe(false)
			expect(w.find('[data-testid="cn-decision-list-link-b"]').exists()).toBe(false)
			expect(w.find('[data-testid="cn-decision-list-link-c"]').attributes('href')).toBe('/apps/dossiq/c')
		})

		it('lists no parts when the row has no list at the path', async () => {
			axios.get.mockResolvedValueOnce(rows([{ object: 'a', title: 'Case A', url: '/x', blocks: 'not a list' }]))
			const w = await mountList(LINKED)
			expect(w.find('[data-testid="cn-decision-list-parts-a"]').exists()).toBe(false)
		})

		it('renders as before without link or parts', async () => {
			const { link, parts, ...plain } = LINKED
			axios.get.mockResolvedValueOnce(rows([{ object: 'a', title: 'Case A', url: '/x', blocks: [{ start: '09:00', end: '10:00' }] }]))
			const w = await mountList(plain)
			expect(w.find('[data-testid="cn-decision-list-link-a"]').exists()).toBe(false)
			expect(w.find('[data-testid="cn-decision-list-parts-a"]').exists()).toBe(false)
			expect(w.find('.cn-decision-list__title').text()).toBe('Case A')
		})
	})
})
