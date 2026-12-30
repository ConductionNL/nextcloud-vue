/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Builds the text and the prefilled new-issue link the issue report dialog
 * sends to the app's forge. Pure functions: the dialog gathers the data, this
 * module decides what it becomes.
 *
 * On GitHub each part goes into its own issue-form field (a URL parameter
 * named after the field id). A parameter REPLACES the field's default text,
 * so only fields with real content are sent. Forgejo, Gitea and Codeberg have
 * no per-field prefill; there the fields become one Markdown `body`.
 *
 * The generated text is English, like the issue title: a maintainer reads it
 * whatever the reporter's language. Only the reporter's own words stay in
 * their language.
 *
 * @module utils/issueReport
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-prefilled-link-maps-the-report-onto-the-issue-form
 */

import { resolveForge } from './forge.js'
import { redactText } from './redact.js'

/** Longest link the dialog opens; browsers and GitHub start failing near 8,000 characters. */
export const MAX_ISSUE_URL_LENGTH = 7500

/** Appended where a field was shortened to fit the link. */
export const TRUNCATED_NOTE = '(truncated)'

/** Longest description and "who benefits" text the dialog accepts, so the link always fits. */
export const MAX_DESCRIPTION_LENGTH = 2000

/** Longest "why or who benefits" text the dialog accepts. */
export const MAX_WHY_LENGTH = 1000

/**
 * Per report kind: the issue-form template, the title prefix, the fields in
 * form order (with the English heading used in a Markdown body), and the
 * fields that may be shortened, first one first.
 */
export const ISSUE_FORMS = {
	bug: {
		template: 'bug-report.yml',
		prefix: '[BUG]',
		fields: [
			{ id: 'description', heading: 'Description' },
			{ id: 'environment', heading: 'Environment' },
			{ id: 'logs', heading: 'Logs', code: true },
		],
		truncatable: ['logs', 'environment'],
	},
	feature: {
		template: 'feature-request.yml',
		prefix: '[FEATURE]',
		fields: [
			{ id: 'problem', heading: 'Problem' },
			{ id: 'who-benefits', heading: 'Who benefits' },
			{ id: 'app', heading: 'App' },
			{ id: 'page', heading: 'Page' },
			{ id: 'surface', heading: 'Modal or widget' },
		],
		truncatable: ['surface', 'page'],
	},
}

/**
 * The data groups each kind offers, with whether they start ticked.
 *
 * @type {Record<string, Array<{id: string, checked: boolean}>>}
 */
export const ISSUE_DATA_GROUPS = {
	bug: [
		{ id: 'page', checked: true },
		{ id: 'environment', checked: true },
		{ id: 'apps', checked: true },
		{ id: 'logs', checked: false },
	],
	feature: [
		{ id: 'page', checked: true },
		{ id: 'appVersion', checked: true },
	],
}

/**
 * The default ticks for a kind.
 *
 * @param {string} kind `bug` or `feature`.
 * @return {Record<string, boolean>}
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-prefilled-link-maps-the-report-onto-the-issue-form
 */
export function defaultIncluded(kind) {
	const included = {}
	for (const group of ISSUE_DATA_GROUPS[kind] || []) {
		included[group.id] = group.checked
	}
	return included
}

/**
 * `HH:MM:SS` in UTC for a timestamp, '' when there is none.
 *
 * @param {number|string} at Milliseconds or an ISO string.
 * @return {string}
 */
function timeOf(at) {
	if (at === undefined || at === null || at === '') {
		return ''
	}
	const date = new Date(at)
	return Number.isNaN(date.getTime()) ? String(at) : date.toISOString().slice(11, 19)
}

/**
 * Join the non-empty lines.
 *
 * @param {Array<string>} lines The lines.
 * @return {string}
 */
function lines(lines) {
	return lines.filter((line) => typeof line === 'string' && line.trim() !== '').join('\n')
}

/**
 * The app and its version, as one value.
 *
 * @param {object} page The page group.
 * @return {string} For example `pipelinq 1.4.0`.
 */
function appLine(page) {
	return [page.appId, page.appVersion].filter(Boolean).join(' ')
}

/**
 * The widget the menu belongs to, as one value.
 *
 * @param {object} page The page group.
 * @return {string} For example `stats-block "Open leads" (widget:open-leads)`.
 */
function widgetLine(page) {
	const parts = []
	if (page.widgetType) {
		parts.push(page.widgetType)
	}
	if (page.widgetTitle) {
		parts.push(`"${page.widgetTitle}"`)
	}
	if (page.surface) {
		parts.push(parts.length ? `(${page.surface})` : page.surface)
	}
	return parts.join(' ')
}

/**
 * Format one group of the environment field.
 *
 * @param {string} heading The group heading.
 * @param {Array<string>} entries `- key: value` lines.
 * @return {string}
 */
function block(heading, entries) {
	const body = lines(entries)
	return body ? `**${heading}**\n${body}` : ''
}

/**
 * Compose the issue-form fields from the gathered data and the user's ticks.
 * Everything a person or the server wrote (the description, the page path,
 * the widget title, error messages, log lines) is redacted; version numbers
 * and browser facts are not, so `31.0.2.1` is not read as an IP. A group that is not ticked, or has nothing to say,
 * sends no field at all.
 *
 * @param {string} kind `bug` or `feature`.
 * @param {object} data What the dialog gathered.
 * @param {string} [data.description] The user's description.
 * @param {string} [data.why] Why, or who benefits (feature requests).
 * @param {object} [data.page] `{appId, appVersion, route, widgetType, widgetTitle, surface}`.
 * @param {object} [data.environment] `{nextcloud, browser, screen, language, theme, dark}`.
 * @param {object} [data.apps] `{list: [{id, name, version}], library, complete}`.
 * @param {object} [data.logs] `{browserErrors, failedRequests, serverLines}`.
 * @param {Record<string, boolean>} included The ticked groups.
 * @param {object} [user] `{uid, displayName}` to mask.
 * @return {Record<string, string>} Field id to value, in form order, empty fields left out.
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-prefilled-link-maps-the-report-onto-the-issue-form
 */
export function composeIssueFields(kind, data = {}, included = {}, user = {}) {
	const mask = (value) => redactText(value === undefined || value === null ? '' : String(value), user)
	const given = data.page || {}
	const page = { ...given, route: mask(given.route), widgetTitle: mask(given.widgetTitle), surface: mask(given.surface) }
	const raw = {}
	if (kind === 'feature') {
		raw.problem = mask(data.description)
		raw['who-benefits'] = mask(data.why)
		if (included.appVersion) {
			raw.app = appLine(page)
		}
		if (included.page) {
			raw.page = page.route
			raw.surface = widgetLine(page)
		}
	} else {
		raw.description = mask(data.description)
		const groups = []
		if (included.page) {
			const widget = widgetLine(page)
			groups.push(block('Page', [
				appLine(page) && `- App: ${appLine(page)}`,
				page.route && `- Page: ${page.route}`,
				widget && `- Widget: ${widget}`,
			]))
		}
		if (included.environment && data.environment) {
			const env = data.environment
			groups.push(block('Environment', [
				env.nextcloud && `- Nextcloud: ${env.nextcloud}`,
				env.browser && `- Browser: ${env.browser}`,
				env.screen && `- Screen: ${env.screen}`,
				env.language && `- Language: ${env.language}`,
				env.theme && `- Theme: ${env.theme}`,
				typeof env.dark === 'boolean' && `- Dark mode: ${env.dark ? 'on' : 'off'}`,
			]))
		}
		if (included.apps && data.apps) {
			const list = Array.isArray(data.apps.list) ? data.apps.list : []
			const heading = data.apps.complete ? 'Enabled apps' : 'Conduction apps'
			groups.push(block(heading, [
				...list.map((app) => `- ${app.id}${app.version ? ` ${app.version}` : ''}`),
				`- @conduction/nextcloud-vue ${data.apps.library || 'unknown'}`,
			]))
		}
		raw.environment = groups.filter(Boolean).join('\n\n')
		if (included.logs && data.logs) {
			const logs = data.logs
			const errors = (logs.browserErrors || []).map((e) => `${timeOf(e.at)} [${e.source || 'browser'}] ${mask(e.message)}`)
			const requests = (logs.failedRequests || []).map((r) => `${timeOf(r.at)} ${r.method} ${mask(r.path)} ${r.status || 'network error'}${r.requestId ? ` request ${r.requestId}` : ''}`)
			const server = (logs.serverLines || []).map((l) => `${timeOf(l.time)} ${l.level || ''} ${l.app || ''}: ${mask(l.message)}${l.reqId ? ` (request ${l.reqId})` : ''}`.replace(/\s+/g, ' ').trim())
			raw.logs = [
				errors.length ? `Browser errors\n${errors.join('\n')}` : '',
				requests.length ? `Failed requests\n${requests.join('\n')}` : '',
				server.length ? `Server log\n${server.join('\n')}` : '',
			].filter(Boolean).join('\n\n')
		}
	}
	const form = ISSUE_FORMS[kind] || ISSUE_FORMS.bug
	const fields = {}
	for (const { id } of form.fields) {
		const value = String(raw[id] ?? '').trim()
		if (value !== '') {
			fields[id] = value
		}
	}
	return fields
}

/**
 * The new-issue link for a set of fields, without any length cap.
 *
 * @param {{type: string, baseUrl: string}} forge Resolved forge.
 * @param {string} repo `<owner>/<repo>`.
 * @param {object} form The ISSUE_FORMS entry.
 * @param {string} title The issue title.
 * @param {Record<string, string>} fields The fields.
 * @return {string}
 */
function linkFor(forge, repo, form, title, fields) {
	const params = new URLSearchParams()
	if (forge.type === 'github') {
		params.set('template', form.template)
		params.set('title', title)
		for (const { id } of form.fields) {
			if (fields[id]) {
				params.set(id, fields[id])
			}
		}
	} else {
		params.set('title', title)
		const body = form.fields
			.filter(({ id }) => fields[id])
			.map(({ id, heading, code }) => `### ${heading}\n\n${code ? `\`\`\`\n${fields[id]}\n\`\`\`` : fields[id]}`)
			.join('\n\n')
		if (body) {
			params.set('body', body)
		}
	}
	return `${forge.baseUrl}/${repo}/issues/new?${params.toString()}`
}

/**
 * Shorten a value to `length` characters, at a line break where one is near,
 * and add the truncation note.
 *
 * @param {string} value The value.
 * @param {number} length Characters to keep.
 * @return {string}
 */
function shorten(value, length) {
	let kept = value.slice(0, Math.max(0, length))
	const lastBreak = kept.lastIndexOf('\n')
	if (lastBreak > kept.length * 0.5) {
		kept = kept.slice(0, lastBreak)
	}
	return kept.trim() ? `${kept.trimEnd()}\n${TRUNCATED_NOTE}` : TRUNCATED_NOTE
}

/**
 * Build the prefilled new-issue link, kept under `maxLength` characters. The
 * truncatable fields are shortened in order (logs first) until it fits, each
 * with a truncation note. The user's own text is never cut or dropped.
 *
 * @param {{type?: string, baseUrl?: string}} forge Forge config.
 * @param {string} repo `<owner>/<repo>`.
 * @param {object} report The report.
 * @param {string} report.kind `bug` or `feature`.
 * @param {string} [report.headline] English headline for the title.
 * @param {Record<string, string>} [report.fields] From composeIssueFields.
 * @param {number} [maxLength] Link length cap.
 * @return {{url: string, title: string, fields: Record<string, string>, truncated: Array<string>}}
 *   The link, the title and fields it carries, and the ids of shortened fields.
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-prefilled-link-maps-the-report-onto-the-issue-form
 */
export function buildIssueReport(forge, repo, { kind = 'bug', headline = '', fields = {} } = {}, maxLength = MAX_ISSUE_URL_LENGTH) {
	const resolved = resolveForge(forge)
	const form = ISSUE_FORMS[kind] || ISSUE_FORMS.bug
	const head = String(headline || '').trim()
	const title = head ? `${form.prefix} ${head}` : `${form.prefix} `
	const current = {}
	for (const { id } of form.fields) {
		if (typeof fields[id] === 'string' && fields[id].trim() !== '') {
			current[id] = fields[id]
		}
	}
	const truncated = []
	let url = linkFor(resolved, repo, form, title, current)
	for (const id of form.truncatable) {
		if (url.length <= maxLength) {
			break
		}
		if (!current[id]) {
			continue
		}
		const original = current[id]
		let low = 0
		let high = original.length
		while (low < high) {
			const mid = Math.ceil((low + high) / 2)
			const tried = linkFor(resolved, repo, form, title, { ...current, [id]: shorten(original, mid) })
			if (tried.length <= maxLength) {
				low = mid
			} else {
				high = mid - 1
			}
		}
		current[id] = shorten(original, low)
		truncated.push(id)
		url = linkFor(resolved, repo, form, title, current)
	}
	return { url, title, fields: current, truncated }
}
