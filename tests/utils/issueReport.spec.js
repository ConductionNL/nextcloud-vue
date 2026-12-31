/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-prefilled-link-maps-the-report-onto-the-issue-form
 */

import {
	buildIssueReport,
	composeIssueFields,
	defaultIncluded,
	MAX_ISSUE_URL_LENGTH,
	TRUNCATED_NOTE,
} from '../../src/utils/issueReport.js'

const GITHUB = { type: 'github' }
const REPO = 'ConductionNL/pipelinq'

const DATA = {
	description: 'The list stays empty. Mail me at jan@example.nl.',
	why: 'Account managers need it weekly.',
	page: { appId: 'pipelinq', appVersion: '1.4.0', route: 'clients (/clients/:id)', widgetType: 'stats-block', widgetTitle: 'Open leads', surface: 'widget:open-leads' },
	environment: { nextcloud: '31.0.2.1', browser: 'Firefox 133 on Linux', screen: '1440x900 window', language: 'nl', theme: 'light', dark: false },
	apps: { list: [{ id: 'openregister', version: '0.2.10' }], library: '2.0.5', complete: false },
	logs: {
		browserErrors: [{ at: Date.UTC(2026, 11, 30, 10, 0, 1), source: 'CnTable', message: 'x is undefined' }],
		failedRequests: [{ at: Date.UTC(2026, 11, 30, 10, 0, 2), method: 'GET', path: '/apps/openregister/api/objects/a/b', status: 500, requestId: 'abc123' }],
		serverLines: [{ time: '2026-12-30T10:00:02+00:00', level: 'error', app: 'openregister', message: 'Boom for 10.0.0.1', reqId: 'abc123' }],
	},
}

/**
 * The query of a link.
 *
 * @param {string} url The link.
 * @return {URLSearchParams}
 */
function query(url) {
	return new URL(url).searchParams
}

describe('defaultIncluded', () => {
	it('ticks page, environment and apps for a bug, not logs', () => {
		expect(defaultIncluded('bug')).toEqual({ page: true, environment: true, apps: true, logs: false })
	})

	it('ticks page and app version for a feature', () => {
		expect(defaultIncluded('feature')).toEqual({ page: true, appVersion: true })
	})
})

describe('composeIssueFields (bug)', () => {
	it('puts the description, the environment groups and the logs into their fields', () => {
		const fields = composeIssueFields('bug', DATA, { page: true, environment: true, apps: true, logs: true })
		expect(Object.keys(fields)).toEqual(['description', 'environment', 'logs'])
		expect(fields.description).toBe('The list stays empty. Mail me at [email].')
		expect(fields.environment).toContain('- App: pipelinq 1.4.0')
		expect(fields.environment).toContain('- Page: clients (/clients/:id)')
		expect(fields.environment).toContain('- Widget: stats-block "Open leads" (widget:open-leads)')
		expect(fields.environment).toContain('- Nextcloud: 31.0.2.1')
		expect(fields.environment).toContain('- Dark mode: off')
		expect(fields.environment).toContain('**Conduction apps**\n- openregister 0.2.10\n- @conduction/nextcloud-vue 2.0.5')
		expect(fields.logs).toContain('10:00:01 [CnTable] x is undefined')
		expect(fields.logs).toContain('10:00:02 GET /apps/openregister/api/objects/a/b 500 request abc123')
		expect(fields.logs).toContain('error openregister: Boom for [ip] (request abc123)')
	})

	it('sends no field for an unticked group', () => {
		const fields = composeIssueFields('bug', DATA, { page: false, environment: false, apps: false, logs: false })
		expect(fields).toEqual({ description: 'The list stays empty. Mail me at [email].' })
	})

	it('calls the app list complete for an admin', () => {
		const fields = composeIssueFields('bug', { ...DATA, apps: { ...DATA.apps, complete: true } }, { apps: true })
		expect(fields.environment.startsWith('**Enabled apps**')).toBe(true)
	})

	it('masks the user in the description and the page', () => {
		const fields = composeIssueFields('bug', { ...DATA, description: 'jdevries cannot save', page: { route: '/users/jdevries' } }, { page: true }, { uid: 'jdevries' })
		expect(fields.description).toBe('[user] cannot save')
		expect(fields.environment).toContain('- Page: /users/[user]')
	})
})

describe('composeIssueFields (feature)', () => {
	it('maps onto problem, who-benefits, app, page and surface', () => {
		expect(composeIssueFields('feature', DATA, { page: true, appVersion: true })).toEqual({
			problem: 'The list stays empty. Mail me at [email].',
			'who-benefits': 'Account managers need it weekly.',
			app: 'pipelinq 1.4.0',
			page: 'clients (/clients/:id)',
			surface: 'stats-block "Open leads" (widget:open-leads)',
		})
	})

	it('leaves out app, page and surface when unticked', () => {
		expect(Object.keys(composeIssueFields('feature', DATA, { page: false, appVersion: false })))
			.toEqual(['problem', 'who-benefits'])
	})
})

describe('buildIssueReport', () => {
	it('fills the bug-report form field by field on GitHub', () => {
		const { url, title } = buildIssueReport(GITHUB, REPO, { kind: 'bug', headline: 'Open leads', fields: { description: 'Broken', environment: 'env', logs: 'log' } })
		expect(url.startsWith('https://github.com/ConductionNL/pipelinq/issues/new?')).toBe(true)
		const q = query(url)
		expect(q.get('template')).toBe('bug-report.yml')
		expect(q.get('title')).toBe('[BUG] Open leads')
		expect(title).toBe('[BUG] Open leads')
		expect(q.get('description')).toBe('Broken')
		expect(q.get('environment')).toBe('env')
		expect(q.get('logs')).toBe('log')
	})

	it('fills the feature-request form on GitHub', () => {
		const { url } = buildIssueReport(GITHUB, REPO, { kind: 'feature', headline: 'widget:x', fields: { problem: 'P', 'who-benefits': 'W', app: 'pipelinq 1.4.0', page: '/p', surface: 's' } })
		const q = query(url)
		expect(q.get('template')).toBe('feature-request.yml')
		expect(q.get('title')).toBe('[FEATURE] widget:x')
		expect([...q.keys()]).toEqual(['template', 'title', 'problem', 'who-benefits', 'app', 'page', 'surface'])
	})

	it('sends no field for an empty value', () => {
		const { url } = buildIssueReport(GITHUB, REPO, { kind: 'bug', fields: { description: 'Broken', environment: '  ', logs: '' } })
		expect([...query(url).keys()]).toEqual(['template', 'title', 'description'])
	})

	it('builds a Markdown body on Forgejo, with the logs in a code block', () => {
		const { url } = buildIssueReport({ type: 'codeberg' }, REPO, { kind: 'bug', headline: 'X', fields: { description: 'Broken', logs: 'line' } })
		expect(url.startsWith('https://codeberg.org/ConductionNL/pipelinq/issues/new?')).toBe(true)
		const q = query(url)
		expect(q.get('template')).toBeNull()
		expect(q.get('body')).toBe('### Description\n\nBroken\n\n### Logs\n\n```\nline\n```')
	})

	it('shortens logs first and keeps the description whole', () => {
		const description = 'D'.repeat(1500)
		const logs = Array.from({ length: 400 }, (v, i) => `10:00:${String(i % 60).padStart(2, '0')} GET /apps/x/api/thing/${i} 500`).join('\n')
		const environment = 'env line\n'.repeat(20)
		const report = buildIssueReport(GITHUB, REPO, { kind: 'bug', fields: { description, environment, logs } })
		expect(report.url.length).toBeLessThanOrEqual(MAX_ISSUE_URL_LENGTH)
		expect(report.truncated).toEqual(['logs'])
		expect(report.fields.description).toBe(description)
		expect(report.fields.environment).toBe(environment)
		expect(report.fields.logs.endsWith(`\n${TRUNCATED_NOTE}`)).toBe(true)
		expect(query(report.url).get('description')).toBe(description)
	})

	it('shortens the environment next when logs are not enough', () => {
		const report = buildIssueReport(GITHUB, REPO, { kind: 'bug', fields: { description: 'short', environment: 'e'.repeat(9000), logs: 'l'.repeat(50) } })
		expect(report.url.length).toBeLessThanOrEqual(MAX_ISSUE_URL_LENGTH)
		expect(report.truncated).toEqual(['logs', 'environment'])
		expect(report.fields.description).toBe('short')
	})

	it('leaves a link that fits alone', () => {
		expect(buildIssueReport(GITHUB, REPO, { kind: 'bug', fields: { description: 'x', logs: 'y' } }).truncated).toEqual([])
	})
})
