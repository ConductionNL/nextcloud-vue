/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnIssueReportDialog: defaults, admin versus non-admin, the support
 * endpoints absent, the preview and the forward to the forge.
 *
 * @spec openspec/specs/issue-report-dialog/spec.md
 */

import { getCurrentUser } from '@nextcloud/auth'
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnIssueReportDialog from '../../src/dialogs/CnIssueReportDialog.vue'
import { clearRecentErrors, recordFailedRequest } from '../../src/utils/recentErrors.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/auth', () => ({ getCurrentUser: jest.fn(), getRequestToken: () => 'token' }))

const PAGE = { appId: 'pipelinq', route: 'clients (/clients/:id)', widgetType: 'stats-block', widgetTitle: 'Open leads', surface: 'widget:open-leads' }

/**
 * Answer the support endpoints.
 *
 * @param {object|null} diagnostics The diagnostics answer, null for a 404.
 * @param {Array<object>} [lines] The log lines.
 */
function serve(diagnostics, lines = []) {
	axios.get.mockImplementation((url) => {
		if (url.includes('/support/diagnostics')) {
			return diagnostics ? Promise.resolve({ data: diagnostics }) : Promise.reject({ response: { status: 404 } })
		}
		if (url.includes('/support/log')) {
			return Promise.resolve({ data: { lines } })
		}
		return Promise.reject({ response: { status: 404 } })
	})
}

/**
 * Mount the dialog and let the endpoint reads settle.
 *
 * @param {object} [props] Extra props.
 * @return {Promise<object>} The wrapper.
 */
async function open(props = {}) {
	const wrapper = mount(CnIssueReportDialog, { props: { repo: 'ConductionNL/pipelinq', headline: 'Open leads', page: PAGE, ...props } })
	await flushPromises()
	return wrapper
}

/**
 * Whether a data checkbox is ticked.
 *
 * @param {object} wrapper The wrapper.
 * @param {string} id The group id.
 * @return {boolean}
 */
function ticked(wrapper, id) {
	return wrapper.find(`[data-testid="cn-issue-report-include-${id}"]`).attributes('modelvalue') === 'true'
}

/**
 * Type a description.
 *
 * @param {object} wrapper The wrapper.
 * @param {string} text The text.
 */
async function describe_(wrapper, text) {
	wrapper.vm.description = text
	await wrapper.vm.$nextTick()
}

beforeEach(() => {
	axios.get.mockReset()
	clearRecentErrors()
	getCurrentUser.mockReturnValue({ uid: 'jdevries', displayName: 'Jan de Vries', isAdmin: false })
})

describe('CnIssueReportDialog defaults', () => {
	it('ticks page, environment and apps, not logs', async () => {
		serve(null)
		const wrapper = await open()
		expect(ticked(wrapper, 'page')).toBe(true)
		expect(ticked(wrapper, 'environment')).toBe(true)
		expect(ticked(wrapper, 'apps')).toBe(true)
		expect(ticked(wrapper, 'logs')).toBe(false)
	})

	it('offers only page and app version for a feature, with a why field', async () => {
		serve(null)
		const wrapper = await open({ kind: 'feature' })
		expect(wrapper.findAll('[data-testid^="cn-issue-report-include-"]').map((node) => node.attributes('data-testid')))
			.toEqual(['cn-issue-report-include-page', 'cn-issue-report-include-appVersion'])
		expect(wrapper.find('[data-testid="cn-issue-report-why"]').exists()).toBe(true)
	})

	it('warns about the forge, the account and the public report, and announces it', async () => {
		serve(null)
		const wrapper = await open()
		const warning = wrapper.find('[data-testid="cn-issue-report-warning"]').text()
		expect(warning).toContain('You continue on GitHub, in a new tab.')
		expect(warning).toContain('You need a GitHub account and must be signed in.')
		expect(warning).toContain('What you send is public.')
		const live = wrapper.find('[data-testid="cn-issue-report-announcement"]')
		expect(live.attributes('aria-live')).toBe('polite')
		expect(live.text()).toContain('What you send is public.')
		expect(wrapper.find('[data-testid="cn-issue-report-screenshot-hint"]').text()).toContain('Paste or drag it into the GitHub form')
	})

	it('labels the preview as a region by its heading', async () => {
		serve(null)
		const wrapper = await open()
		const preview = wrapper.find('[data-testid="cn-issue-report-preview"]')
		expect(preview.element.tagName).toBe('SECTION')
		const heading = wrapper.find(`#${preview.attributes('aria-labelledby')}`)
		expect(heading.text()).toBe('Preview of what you send')
	})

	it('keeps Continue disabled until there is a description', async () => {
		serve(null)
		const wrapper = await open()
		expect(wrapper.find('[data-testid="cn-issue-report-continue"]').attributes('disabled')).toBeDefined()
		await describe_(wrapper, 'It breaks')
		expect(wrapper.find('[data-testid="cn-issue-report-continue"]').attributes('disabled')).toBeUndefined()
	})
})

describe('CnIssueReportDialog data', () => {
	it('lists the Conduction apps from the endpoint for a non-admin', async () => {
		serve({ nextcloud: { version: '31.0.2' }, apps: [{ id: 'pipelinq', name: 'Pipelinq', version: '1.4.0' }, { id: 'openregister', version: '0.2.10' }], isAdmin: false })
		const wrapper = await open()
		await describe_(wrapper, 'It breaks')
		const env = wrapper.find('[data-testid="cn-issue-report-field-environment"]').text()
		expect(env).toContain('**Conduction apps**')
		expect(env).toContain('- pipelinq 1.4.0')
		expect(env).toContain('- openregister 0.2.10')
		expect(env).toContain('- App: pipelinq 1.4.0')
		expect(wrapper.find('[data-testid="cn-issue-report-include-apps"]').attributes('description')).toBe('Conduction apps and their versions.')
	})

	it('names the list complete for an admin', async () => {
		serve({ nextcloud: { version: '31.0.2' }, apps: [{ id: 'files', version: '2.0' }], isAdmin: true })
		const wrapper = await open()
		await describe_(wrapper, 'It breaks')
		expect(wrapper.find('[data-testid="cn-issue-report-field-environment"]').text()).toContain('**Enabled apps**')
		expect(wrapper.find('[data-testid="cn-issue-report-include-apps"]').attributes('description')).toBe('All enabled apps and their versions.')
	})

	it('falls back to the current app when the endpoint is absent', async () => {
		serve(null)
		const wrapper = await open({ page: { ...PAGE, appVersion: '1.3.0' } })
		await describe_(wrapper, 'It breaks')
		expect(wrapper.find('[data-testid="cn-issue-report-apps-absent"]').exists()).toBe(true)
		const env = wrapper.find('[data-testid="cn-issue-report-field-environment"]').text()
		expect(env).toContain('- pipelinq 1.3.0')
		expect(env).toContain('- @conduction/nextcloud-vue')
	})

	it('does not ask the endpoint when no box needs it', async () => {
		serve(null)
		const wrapper = mount(CnIssueReportDialog, { props: { repo: 'ConductionNL/pipelinq', kind: 'feature', page: PAGE } })
		wrapper.vm.setIncluded('page', false)
		wrapper.vm.setIncluded('appVersion', false)
		await flushPromises()
		axios.get.mockClear()
		await describe_(wrapper, 'More filters')
		expect(axios.get).not.toHaveBeenCalled()
		expect(Object.keys(wrapper.vm.report.fields)).toEqual(['problem'])
	})

	it('masks the user and their email in the preview', async () => {
		serve(null)
		const wrapper = await open()
		await describe_(wrapper, 'Jan de Vries (jan@example.nl) cannot save')
		expect(wrapper.find('[data-testid="cn-issue-report-field-description"]').text()).toBe('[user] ([email]) cannot save')
	})

	it('adds no logs for a non-admin beyond the browser buffer, and never asks the log endpoint', async () => {
		recordFailedRequest({ method: 'GET', url: '/apps/x/api/y', status: 500, requestId: 'abc123' })
		serve({ nextcloud: {}, apps: [], isAdmin: false })
		const wrapper = await open()
		wrapper.vm.setIncluded('logs', true)
		await flushPromises()
		await describe_(wrapper, 'It breaks')
		expect(axios.get.mock.calls.some(([url]) => url.includes('/support/log'))).toBe(false)
		expect(wrapper.find('[data-testid="cn-issue-report-field-logs"]').text()).toContain('GET /apps/x/api/y 500 request abc123')
	})

	it('asks the server log for an admin who ticks errors and logs', async () => {
		recordFailedRequest({ method: 'GET', url: '/apps/x/api/y', status: 500, requestId: 'abc123' })
		serve({ nextcloud: {}, apps: [], isAdmin: true }, [{ time: '2026-12-30T10:00:00+00:00', level: 'error', app: 'x', message: 'Boom', reqId: 'abc123' }])
		const wrapper = await open()
		wrapper.vm.setIncluded('logs', true)
		await flushPromises()
		await describe_(wrapper, 'It breaks')
		const logCall = axios.get.mock.calls.find(([url]) => url.includes('/support/log'))
		expect(logCall[1].params.requestIds).toBe('abc123')
		expect(wrapper.find('[data-testid="cn-issue-report-field-logs"]').text()).toContain('error x: Boom (request abc123)')
	})
})

describe('CnIssueReportDialog forward', () => {
	it('opens the prefilled link in a new tab and closes', async () => {
		serve(null)
		const openSpy = jest.spyOn(window, 'open').mockImplementation(() => null)
		const wrapper = await open()
		await describe_(wrapper, 'It breaks')
		await wrapper.find('[data-testid="cn-issue-report-continue"]').trigger('click')
		expect(openSpy).toHaveBeenCalledTimes(1)
		const [url, target, features] = openSpy.mock.calls[0]
		const q = new URL(url).searchParams
		expect(q.get('template')).toBe('bug-report.yml')
		expect(q.get('title')).toBe('[BUG] Open leads')
		expect(q.get('description')).toBe('It breaks')
		expect(target).toBe('_blank')
		expect(features).toContain('noopener')
		expect(wrapper.emitted('close')).toHaveLength(1)
		openSpy.mockRestore()
	})

	it('closes without opening anything on Cancel', async () => {
		serve(null)
		const openSpy = jest.spyOn(window, 'open').mockImplementation(() => null)
		const wrapper = await open()
		await wrapper.find('[data-testid="cn-issue-report-cancel"]').trigger('click')
		expect(openSpy).not.toHaveBeenCalled()
		expect(wrapper.emitted('close')).toHaveLength(1)
		openSpy.mockRestore()
	})
})
