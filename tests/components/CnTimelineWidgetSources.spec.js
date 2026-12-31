/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A timeline merges the rows of several schemas (`sources`), each at its own
 * date field, in date order, without needing an object, and Load more reads
 * the next page of every source that filled its page.
 *
 * @spec openspec/changes/multi-source-index-timeline/specs/timeline-widget/spec.md#requirement-a-timeline-can-merge-several-schemas-and-load-more
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ generateUrl: jest.fn((path) => `/index.php${path}`) }))

const axios = require('@nextcloud/axios').default
const { mount, flushPromises } = require('@vue/test-utils')
const CnTimelineWidget = require('../../src/components/CnTimelineWidget/CnTimelineWidget.vue').default

const CONTENT = {
	order: 'desc',
	sources: [
		{ register: 'projects', schema: 'task', dateField: 'doneAt', label: 'Task done', limit: 2 },
		{ register: 'projects', schema: 'comment', dateField: 'postedAt', label: 'Comment', titleField: 'text', limit: 2 },
	],
}

const TASKS1 = [{ id: 't1', title: 'Plan', doneAt: '2026-10-03T10:00:00Z' }, { id: 't2', title: 'Build', doneAt: '2026-10-01T10:00:00Z' }]
const TASKS2 = [{ id: 't3', title: 'Ship', doneAt: '2026-09-01T10:00:00Z' }]
const COMMENTS1 = [{ id: 'c1', text: 'Looks good', postedAt: '2026-10-02T10:00:00Z' }]

/**
 * Answer each schema's read from a table of pages.
 *
 * @param {object} pages `{ <schema>: [page1Rows, page2Rows, ...] }`.
 * @return {void}
 */
function answer(pages) {
	axios.get.mockImplementation((url, { params }) => {
		const schema = url.split('/').pop()
		const rows = (pages[schema] || [])[params._page - 1] || []
		return Promise.resolve({ data: { results: rows } })
	})
}

function mountWidget(content = CONTENT) {
	return mount(CnTimelineWidget, {
		props: { content },
		global: { stubs: { NcButton: { emits: ['click'], template: '<button v-bind="$attrs" @click="$emit(\'click\')"><slot /></button>' } } },
	})
}

beforeEach(() => {
	axios.get.mockReset()
})

describe('CnTimelineWidget: sources', () => {
	it('reads every schema ordered by its date field and merges the entries in date order', async () => {
		answer({ task: [TASKS1, TASKS2], comment: [COMMENTS1] })
		const w = mountWidget()
		await flushPromises()
		expect(axios.get).toHaveBeenCalledWith('/index.php/apps/openregister/api/objects/projects/task', { params: { _limit: 2, _page: 1, '_order[doneAt]': 'desc' } })
		expect(axios.get).toHaveBeenCalledWith('/index.php/apps/openregister/api/objects/projects/comment', { params: { _limit: 2, _page: 1, '_order[postedAt]': 'desc' } })
		expect(w.findAll('.cn-timeline-widget__label').map((n) => n.text())).toEqual(['Task done', 'Comment', 'Task done'])
		expect(w.findAll('.cn-timeline-widget__detail').map((n) => n.text())).toEqual(['Plan', 'Looks good', 'Build'])
	})

	it('loads the next page of only the sources that filled their page, then stops offering more', async () => {
		answer({ task: [TASKS1, TASKS2], comment: [COMMENTS1] })
		const w = mountWidget()
		await flushPromises()
		await w.find('[data-testid="cn-timeline-widget-sources-more"]').trigger('click')
		await flushPromises()
		const second = axios.get.mock.calls.slice(2)
		expect(second).toHaveLength(1)
		expect(second[0][0]).toBe('/index.php/apps/openregister/api/objects/projects/task')
		expect(second[0][1].params._page).toBe(2)
		expect(w.findAll('.cn-timeline-widget__detail').map((n) => n.text())).toEqual(['Plan', 'Looks good', 'Build', 'Ship'])
		expect(w.find('[data-testid="cn-timeline-widget-sources-more"]').exists()).toBe(false)
	})

	it('names the sources part when a schema cannot be read and still shows the others', async () => {
		axios.get.mockImplementation((url) => (url.endsWith('/comment') ? Promise.reject(new Error('403')) : Promise.resolve({ data: { results: TASKS2 } })))
		const w = mountWidget()
		await flushPromises()
		expect(w.findAll('.cn-timeline-widget__detail').map((n) => n.text())).toEqual(['Ship'])
		expect(w.text()).toContain('Part of the timeline could not load')
	})

	it('keeps the could-not-load note for a source on a timeline with an object', async () => {
		axios.get.mockImplementation((url) => (url.endsWith('/task') ? Promise.reject(new Error('403')) : Promise.resolve({ data: { results: [] } })))
		const w = mount(CnTimelineWidget, {
			props: { objectId: 'p1', register: 'projects', schema: 'project', content: { sources: [{ schema: 'task', dateField: 'doneAt', label: 'Task' }] } },
			global: { stubs: { NcButton: { emits: ['click'], template: '<button v-bind="$attrs" @click="$emit(\'click\')"><slot /></button>' } } },
		})
		await flushPromises()
		expect(w.text()).toContain('Part of the timeline could not load')
	})
})
