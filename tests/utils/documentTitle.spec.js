/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The tab title of a manifest-rendered page (WCAG 2.4.2 Page titled).
 *
 * @spec openspec/changes/page-titles-name-the-page/specs/page-titles/spec.md
 */

import {
	applyDocumentTitle,
	composeDocumentTitle,
	environmentPrefixOf,
	withoutEnvironmentPrefix,
} from '../../src/utils/documentTitle.js'

describe('composeDocumentTitle', () => {
	const base = 'Pipelinq - Nextcloud'

	it('puts the page in front of the title Nextcloud rendered (REQ-PGT-001)', () => {
		expect(composeDocumentTitle({ page: 'Residents and businesses', base })).toBe('Residents and businesses - Pipelinq - Nextcloud')
	})

	it('puts the record in front of the page (REQ-PGT-002)', () => {
		expect(composeDocumentTitle({ record: 'Slagerij Van der Berg', page: 'Client', base }))
			.toBe('Slagerij Van der Berg - Client - Pipelinq - Nextcloud')
	})

	it('leaves out empty parts and a record named like its page', () => {
		expect(composeDocumentTitle({ record: '', page: '', base })).toBe(base)
		expect(composeDocumentTitle({ record: '  ', page: 'Client', base })).toBe('Client - Pipelinq - Nextcloud')
		expect(composeDocumentTitle({ record: 'Client', page: 'Client', base })).toBe('Client - Pipelinq - Nextcloud')
	})

	it('keeps the environment prefix of the current title in front (REQ-PGT-003)', () => {
		expect(composeDocumentTitle({ page: 'Residents and businesses', base }, '[ACC] Pipelinq - Nextcloud'))
			.toBe('[ACC] Residents and businesses - Pipelinq - Nextcloud')
		expect(composeDocumentTitle({ page: 'Contacts', base }, 'Other - Pipelinq - Nextcloud'))
			.toBe('Contacts - Pipelinq - Nextcloud')
	})
})

describe('environment prefix', () => {
	it('finds a prefix and takes it off', () => {
		expect(environmentPrefixOf('[DEV] Pipelinq - Nextcloud')).toBe('[DEV]')
		expect(environmentPrefixOf('Pipelinq - Nextcloud')).toBe('')
		expect(environmentPrefixOf(undefined)).toBe('')
		expect(withoutEnvironmentPrefix('[TEST] Pipelinq - Nextcloud')).toBe('Pipelinq - Nextcloud')
		expect(withoutEnvironmentPrefix('Pipelinq - Nextcloud')).toBe('Pipelinq - Nextcloud')
	})
})

describe('applyDocumentTitle', () => {
	afterEach(() => {
		document.title = ''
	})

	it('writes the composed title', () => {
		document.title = '[DEV] Pipelinq - Nextcloud'
		applyDocumentTitle({ page: 'Tasks', base: 'Pipelinq - Nextcloud' })
		expect(document.title).toBe('[DEV] Tasks - Pipelinq - Nextcloud')
	})

	it('does not write when nothing changes', () => {
		document.title = 'Tasks - Pipelinq - Nextcloud'
		const set = jest.spyOn(document, 'title', 'set')
		applyDocumentTitle({ page: 'Tasks', base: 'Pipelinq - Nextcloud' })
		expect(set).not.toHaveBeenCalled()
		set.mockRestore()
	})
})
