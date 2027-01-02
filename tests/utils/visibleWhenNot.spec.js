/**
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `not` in visibleWhen: the element shows when the inner condition was decided
 * false, and stays hidden while that condition is pending, fails or cannot be
 * decided (opencatalogi's read-only hint for readers outside the admin group).
 *
 * @spec openspec/changes/visible-when-not/specs/visible-when-reader-groups/spec.md#requirement-a-visiblewhen-condition-can-be-negated
 */
import axios from '@nextcloud/axios'
import { computed } from 'vue'
import {
	evaluateVisibleWhen,
	evaluateVisibleWhenLocal,
	isLocallyDecidableVisibleWhen,
	isNegation,
	splitRowVisibleWhen,
} from '../../src/utils/visibleWhen.js'
import { resetVisibilityCache } from '../../src/utils/widgetVisibility.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({
	generateOcsUrl: (path, params) => '/ocs/v2.php' + path.replace('{userId}', params && params.userId),
	generateUrl: (path) => path,
}))

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const NOT_ADMIN = { not: { readerGroups: ['admin'] } }

/**
 * Answer the groups request with these ids.
 *
 * @param {string[]} groups The group ids.
 */
function answerGroups(groups) {
	axios.get.mockResolvedValue({ data: { ocs: { data: { groups } } } })
}

describe('visibleWhen not', () => {
	beforeEach(() => {
		resetVisibilityCache()
		axios.get.mockReset()
		window.OC = { currentUser: 'anouk' }
		jest.spyOn(console, 'error').mockImplementation(() => {})
	})

	afterEach(() => {
		jest.restoreAllMocks()
	})

	it('hides the element from an administrator', async () => {
		answerGroups(['admin'])
		expect(await evaluateVisibleWhen(NOT_ADMIN, {})).toBe(false)
	})

	it('shows the element to every other reader', async () => {
		answerGroups(['catalogus-beheer'])
		expect(await evaluateVisibleWhen(NOT_ADMIN, {})).toBe(true)
	})

	it('stays hidden when the group lookup fails', async () => {
		axios.get.mockRejectedValue(new Error('down'))
		expect(await evaluateVisibleWhen(NOT_ADMIN, {})).toBe(false)
	})

	it('stays hidden when an endpoint condition inside it fails', async () => {
		axios.get.mockRejectedValue(new Error('down'))
		const errors = []
		const shown = await evaluateVisibleWhen({ not: { endpoint: '/apps/x/api/me', field: 'isAdmin', value: true } }, { onError: (error) => errors.push(error) })
		expect(shown).toBe(false)
		expect(errors).toHaveLength(1)
	})

	it('stays hidden in the local evaluation while the groups load, then follows them', async () => {
		answerGroups(['catalogus-beheer'])
		const shown = computed(() => evaluateVisibleWhenLocal(NOT_ADMIN, {}))
		expect(shown.value).toBe(false)
		await flush()
		expect(shown.value).toBe(true)
	})

	it('hides in the local evaluation for an administrator once the groups are known', async () => {
		answerGroups(['admin'])
		evaluateVisibleWhenLocal(NOT_ADMIN, {})
		await flush()
		expect(evaluateVisibleWhenLocal(NOT_ADMIN, {})).toBe(false)
	})

	it('stays hidden in the local evaluation after a failed group lookup', async () => {
		axios.get.mockRejectedValue(new Error('down'))
		evaluateVisibleWhenLocal(NOT_ADMIN, {})
		await flush()
		await flush()
		expect(evaluateVisibleWhenLocal(NOT_ADMIN, {})).toBe(false)
	})

	it('negates a field condition on the record', () => {
		const notClosed = { not: { field: 'status', value: 'closed' } }
		expect(evaluateVisibleWhenLocal(notClosed, { status: 'open' })).toBe(true)
		expect(evaluateVisibleWhenLocal(notClosed, { status: 'closed' })).toBe(false)
	})

	it('composes with all and any, and may nest', async () => {
		answerGroups(['catalogus-beheer'])
		const record = { status: 'open' }
		expect(await evaluateVisibleWhen({ all: [NOT_ADMIN, { field: 'status', value: 'open' }] }, { object: record })).toBe(true)
		expect(await evaluateVisibleWhen({ all: [NOT_ADMIN, { field: 'status', value: 'closed' }] }, { object: record })).toBe(false)
		expect(await evaluateVisibleWhen({ not: { any: [{ readerGroups: ['admin'] }, { field: 'status', value: 'closed' }] } }, { object: record })).toBe(true)
		expect(await evaluateVisibleWhen({ not: NOT_ADMIN }, {})).toBe(false)
	})

	it('keeps a nested negation of a failed condition hidden', async () => {
		axios.get.mockRejectedValue(new Error('down'))
		expect(await evaluateVisibleWhen({ not: NOT_ADMIN }, {})).toBe(false)
	})

	it('hides a malformed negation', async () => {
		expect(await evaluateVisibleWhen({ not: 'admin' }, {})).toBe(false)
		expect(await evaluateVisibleWhen({ not: null }, {})).toBe(false)
		expect(evaluateVisibleWhenLocal({ not: ['admin'] }, {})).toBe(false)
		expect(evaluateVisibleWhenLocal({ not: { expression: 'true' } }, {})).toBe(false)
		expect(evaluateVisibleWhenLocal({ not: {} }, {})).toBe(false)
	})

	it('is recognised, and locally decidable only when its condition is', () => {
		expect(isNegation(NOT_ADMIN)).toBe(true)
		expect(isNegation({ readerGroups: ['admin'] })).toBe(false)
		expect(isNegation(null)).toBe(false)
		expect(isLocallyDecidableVisibleWhen(NOT_ADMIN)).toBe(true)
		expect(isLocallyDecidableVisibleWhen({ not: { endpoint: '/apps/x/api/me', field: 'isAdmin' } })).toBe(false)
		expect(isLocallyDecidableVisibleWhen({ not: 'admin' })).toBe(false)
	})

	it('splits a row action condition with the negation on the side that can decide it', () => {
		const endpoint = { not: { endpoint: '/apps/x/api/me', field: 'isAdmin', value: true } }
		expect(splitRowVisibleWhen(NOT_ADMIN)).toEqual({ local: NOT_ADMIN, page: null })
		expect(splitRowVisibleWhen({ all: [NOT_ADMIN, endpoint] })).toEqual({ local: NOT_ADMIN, page: endpoint })
	})
})
