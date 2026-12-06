/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A resolved manifest that passed, or failed, validation is not validated
 * again on the next load while it is the same manifest (same delta, same
 * library build).
 */
import { nextTick } from 'vue'

const mockValidate = jest.fn(() => ({ valid: true, errors: [] }))

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	generateUrl: jest.fn((path) => `/index.php${path}`),
}))
jest.mock('../../src/utils/validateManifest.js', () => ({ validateManifest: (...args) => mockValidate(...args) }))

const { useAppManifest } = require('../../src/composables/useAppManifest.js')
const { failedBefore, forgetFailure, forgetPass, manifestFingerprint, passedBefore } = require('../../src/utils/manifestVerdict.js')

const bundled = {
	version: '1.0.0',
	menu: [{ id: 'home', label: 'app.home' }],
	pages: [{ id: 'home', route: '/', type: 'index', title: 'app.home', config: { register: 'r1', schema: 's1' } }],
}

/**
 * Drain the composable's async chain.
 */
async function flush() {
	await new Promise((resolve) => setTimeout(resolve, 0))
	await nextTick()
}

/**
 * Load the manifest with a backend delta renaming the home entry.
 *
 * @param {string} label The new label.
 * @return {Promise<object>} The composable's result.
 */
async function load(label) {
	const fetcher = jest.fn(() => Promise.resolve({ status: 200, data: { menu: [{ id: 'home', label }] } }))
	const result = useAppManifest('memo-app', bundled, { fetcher })
	await flush()
	return result
}

describe('useAppManifest validation verdict memo', () => {
	beforeEach(() => {
		mockValidate.mockClear()
		mockValidate.mockImplementation(() => ({ valid: true, errors: [] }))
		forgetPass('memo-app')
		forgetFailure('memo-app')
	})

	it('validates the first load, then publishes the same manifest without validating', async () => {
		const first = await load('app.start')
		expect(mockValidate).toHaveBeenCalledTimes(1)
		expect(first.manifest.value.menu[0].label).toBe('app.start')

		const second = await load('app.start')
		expect(mockValidate).toHaveBeenCalledTimes(1)
		expect(second.manifest.value.menu[0].label).toBe('app.start')
		expect(second.isLoading.value).toBe(false)
	})

	it('validates again when the delta changes', async () => {
		await load('app.start')
		await load('app.begin')
		expect(mockValidate).toHaveBeenCalledTimes(2)
	})

	it('remembers a failure: the same invalid manifest is not validated again, never published, and still reported', async () => {
		mockValidate.mockImplementation(() => ({ valid: false, errors: ['bad'] }))
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		const first = await load('app.start')
		const second = await load('app.start')
		expect(mockValidate).toHaveBeenCalledTimes(1)
		expect(first.manifest.value).toBe(bundled)
		expect(second.manifest.value).toBe(bundled)
		expect(first.validationErrors.value).toEqual(['bad'])
		expect(second.validationErrors.value).toEqual(['bad'])
		expect(second.isLoading.value).toBe(false)
		expect(warn).toHaveBeenCalledTimes(2)
		warn.mockRestore()
	})

	it('validates a failed app again when the delta changes, and a pass replaces the failure', async () => {
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		mockValidate.mockImplementation(() => ({ valid: false, errors: ['bad'] }))
		await load('app.start')
		mockValidate.mockImplementation(() => ({ valid: true, errors: [] }))
		const fixed = await load('app.begin')
		expect(mockValidate).toHaveBeenCalledTimes(2)
		expect(fixed.manifest.value.menu[0].label).toBe('app.begin')
		expect(failedBefore('memo-app', manifestFingerprint({ ...bundled, menu: [{ id: 'home', label: 'app.start' }] }))).toBeNull()
		warn.mockRestore()
	})

	it('does not load the validator chunk before the fingerprint is known when a failure is remembered', async () => {
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		mockValidate.mockImplementation(() => ({ valid: false, errors: ['bad'] }))
		await load('app.start')
		const { hasRememberedVerdict } = require('../../src/utils/manifestVerdict.js')
		expect(hasRememberedVerdict('memo-app')).toBe(true)
		forgetFailure('memo-app')
		expect(hasRememberedVerdict('memo-app')).toBe(false)
		warn.mockRestore()
	})

	it('drops a remembered pass when the same app later fails', async () => {
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		await load('app.start')
		mockValidate.mockImplementation(() => ({ valid: false, errors: ['bad'] }))
		await load('app.begin')
		expect(passedBefore('memo-app', manifestFingerprint({ ...bundled, menu: [{ id: 'home', label: 'app.start' }] }))).toBe(false)
		warn.mockRestore()
	})
})

describe('manifestFingerprint', () => {
	it('is stable for equal content and differs for other content', () => {
		const a = manifestFingerprint({ a: 1, b: [1, 2] })
		expect(manifestFingerprint({ a: 1, b: [1, 2] })).toBe(a)
		expect(manifestFingerprint({ a: 1, b: [1, 3] })).not.toBe(a)
	})

	it('gives null for what cannot be serialised', () => {
		const loop = {}
		loop.self = loop
		expect(manifestFingerprint(loop)).toBeNull()
		expect(manifestFingerprint(undefined)).toBeNull()
	})
})
