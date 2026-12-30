/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-report-is-redacted-before-it-leaves-the-browser
 */

import { redactText, sanitizePath } from '../../src/utils/redact.js'

describe('redactText', () => {
	it('masks email addresses', () => {
		expect(redactText('mail jan.de-vries@example.co.uk now')).toBe('mail [email] now')
	})

	it('masks the current user id and display name, whole words only', () => {
		const user = { uid: 'jdevries', displayName: 'Jan de Vries' }
		expect(redactText('Jan de Vries (jdevries) saw it, jdevriesx did not', user))
			.toBe('[user] ([user]) saw it, jdevriesx did not')
	})

	it('leaves names shorter than three characters alone', () => {
		expect(redactText('an apple', { uid: 'an' })).toBe('an apple')
	})

	it('masks IPv4 and IPv6 addresses but not times or versions with three parts', () => {
		expect(redactText('from 192.168.1.20 at 12:30:45 on 2.0.5')).toBe('from [ip] at 12:30:45 on 2.0.5')
		expect(redactText('from 2001:db8:85a3::8a2e:370:7334 and ::1')).toBe('from [ip] and [ip]')
		expect(redactText('fe80:0:0:0:200:f8ff:fe21:67cf')).toBe('[ip]')
	})

	it('masks UUIDs', () => {
		expect(redactText('/objects/r/s/0f9b5c1e-2a3d-4e5f-8a9b-0c1d2e3f4a5b/files'))
			.toBe('/objects/r/s/[uuid]/files')
	})

	it('masks token, password and secret values, keeping the key', () => {
		expect(redactText('?token=abc123&x=1 password: hunter2 secret="s3cr3t" api_key=k'))
			.toBe('?token=[redacted]&x=1 password: [redacted] secret="[redacted]" api_key=[redacted]')
	})

	it('masks bearer credentials', () => {
		expect(redactText('Authorization Bearer eyJhbGciOi.payload.sig')).toContain('Bearer [redacted]')
	})

	it('masks long hex and base64 strings', () => {
		expect(redactText('hash 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08'))
			.toBe('hash [redacted]')
		expect(redactText('key dGhpcyBpcyBhIHNlY3JldCB0b2tlbiB2YWx1ZTEyMw=='))
			.toBe('key [redacted]')
	})

	it('keeps long words without digits, such as a component name', () => {
		expect(redactText('CnDashboardPageWidgetGridRendererComponent failed'))
			.toBe('CnDashboardPageWidgetGridRendererComponent failed')
	})

	it('answers an empty string for null', () => {
		expect(redactText(null)).toBe('')
	})
})

describe('sanitizePath', () => {
	it('drops the query and fragment and replaces ids', () => {
		expect(sanitizePath('/apps/dossiq/cases/0f9b5c1e-2a3d-4e5f-8a9b-0c1d2e3f4a5b/notes/42?tab=x#top'))
			.toBe('/apps/dossiq/cases/{uuid}/notes/{id}')
	})

	it('replaces token-like segments and masks the user', () => {
		expect(sanitizePath('/s/aB3dE6gH9jK2mN5pQ8/user/jdevries', { uid: 'jdevries' }))
			.toBe('/s/{token}/user/[user]')
	})
})
