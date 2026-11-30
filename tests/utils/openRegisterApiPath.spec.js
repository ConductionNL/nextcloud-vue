/**
 * OpenRegister API calls move to the /api/v1 paths when the instance's
 * OpenRegister publishes them, and stay unversioned against an older one.
 *
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 */

jest.mock('@nextcloud/capabilities', () => ({ getCapabilities: jest.fn(() => ({})) }))
jest.mock('@nextcloud/router', () => ({ generateUrl: jest.fn((path) => '/index.php' + path) }))

import { getCapabilities } from '@nextcloud/capabilities'
import { applyOpenRegisterApiVersioning } from '../../src/utils/axiosDefaults.js'
import { prefixUrl } from '../../src/utils/headers.js'
import {
	openRegisterApiPath,
	openRegisterVersionedPrefix,
	resetOpenRegisterVersionedPrefix,
} from '../../src/utils/openRegisterApiPath.js'

const withVersionedPaths = () => getCapabilities.mockReturnValue({ openregister: { platform: { apiPath: '/api/v1' } } })
const withoutVersionedPaths = () => getCapabilities.mockReturnValue({ openregister: { platform: { version: '2.1.0' } } })

describe('openRegisterApiPath', () => {
	beforeEach(() => {
		resetOpenRegisterVersionedPrefix()
		getCapabilities.mockReset()
	})

	describe('on an OpenRegister that serves /api/v1', () => {
		beforeEach(withVersionedPaths)

		it.each([
			['/apps/openregister/api/objects/r/s', '/apps/openregister/api/v1/objects/r/s'],
			['/index.php/apps/openregister/api/registers?_extend[]=schemas', '/index.php/apps/openregister/api/v1/registers?_extend[]=schemas'],
			['https://cloud.example.org/index.php/apps/openregister/api/schemas/7', 'https://cloud.example.org/index.php/apps/openregister/api/v1/schemas/7'],
			['/apps/openregister/api/objects/{register}/{schema}/{id}', '/apps/openregister/api/v1/objects/{register}/{schema}/{id}'],
			['/apps/openregister/api/settings#top', '/apps/openregister/api/v1/settings#top'],
		])('maps %s to its successor', (from, to) => {
			expect(openRegisterApiPath(from)).toBe(to)
		})

		it('gives filesMultipart its new name, which has the alias', () => {
			expect(openRegisterApiPath('/apps/openregister/api/objects/zaken/zaak/42/filesMultipart'))
				.toBe('/apps/openregister/api/v1/objects/zaken/zaak/42/files-multipart')
		})

		it.each([
			'/apps/openregister/api/graphql',
			'/apps/openregister/api/graphql/explorer',
			'/apps/openregister/api/mcp',
			'/apps/openregister/api/mcp/v1/discover',
			'/apps/openregister/api/v2/audit',
			'/apps/openregister/api/v1/objects/r/s',
			'/apps/openregister/api/geo/r/s/wfs',
			'/apps/openregister/api/public/calendar-feeds/abc',
			'/apps/openregister/api/metrics',
			'/apps/openregister/api/health',
			'/apps/openregister/api/federation/objects',
			'/apps/openregister/api',
			'/apps/openregister/api/',
			'/apps/pipelinq/api/leads',
			'/apps/openregisterx/api/objects',
			'/ocs/v2.php/cloud/capabilities',
		])('leaves %s alone', (url) => {
			expect(openRegisterApiPath(url)).toBe(url)
		})

		it('maps geo paths that are not WFS', () => {
			expect(openRegisterApiPath('/apps/openregister/api/geo/r/s/features')).toBe('/apps/openregister/api/v1/geo/r/s/features')
		})

		it('is idempotent', () => {
			const once = openRegisterApiPath('/apps/openregister/api/objects/r/s')
			expect(openRegisterApiPath(once)).toBe(once)
		})

		it('passes a non-string through', () => {
			expect(openRegisterApiPath(undefined)).toBeUndefined()
		})

		it('reads the capabilities once per page', () => {
			openRegisterApiPath('/apps/openregister/api/objects')
			openRegisterApiPath('/apps/openregister/api/schemas')
			expect(getCapabilities).toHaveBeenCalledTimes(1)
			expect(openRegisterVersionedPrefix()).toBe('/api/v1')
		})
	})

	describe('on an OpenRegister from before the aliases', () => {
		it('keeps the unversioned path when the capability names no prefix', () => {
			withoutVersionedPaths()
			expect(openRegisterApiPath('/apps/openregister/api/objects/r/s')).toBe('/apps/openregister/api/objects/r/s')
			expect(openRegisterApiPath('/apps/openregister/api/objects/r/s/1/filesMultipart')).toBe('/apps/openregister/api/objects/r/s/1/filesMultipart')
		})

		it('keeps the unversioned path without OpenRegister capabilities', () => {
			getCapabilities.mockReturnValue({})
			expect(openRegisterApiPath('/apps/openregister/api/objects')).toBe('/apps/openregister/api/objects')
		})

		it('keeps the unversioned path when the capabilities cannot be read, and asks again later', () => {
			getCapabilities.mockImplementation(() => {
				throw new Error('no initial state')
			})
			expect(openRegisterApiPath('/apps/openregister/api/objects')).toBe('/apps/openregister/api/objects')
			withVersionedPaths()
			expect(openRegisterApiPath('/apps/openregister/api/objects')).toBe('/apps/openregister/api/v1/objects')
		})

		it('ignores a prefix that is not a version', () => {
			getCapabilities.mockReturnValue({ openregister: { platform: { apiPath: '/elsewhere' } } })
			expect(openRegisterApiPath('/apps/openregister/api/objects')).toBe('/apps/openregister/api/objects')
		})
	})
})

describe('prefixUrl', () => {
	beforeEach(() => {
		resetOpenRegisterVersionedPrefix()
		getCapabilities.mockReset()
	})

	it('prefixes and maps an OpenRegister path, so fetch() calls move too', () => {
		withVersionedPaths()
		expect(prefixUrl('/apps/openregister/api/objects/r/s')).toBe('/index.php/apps/openregister/api/v1/objects/r/s')
	})

	it('only prefixes against an older OpenRegister', () => {
		withoutVersionedPaths()
		expect(prefixUrl('/apps/openregister/api/objects/r/s')).toBe('/index.php/apps/openregister/api/objects/r/s')
	})
})

describe('applyOpenRegisterApiVersioning', () => {
	const client = () => {
		const handlers = []
		return { handlers, interceptors: { request: { use: jest.fn((fn) => handlers.push(fn)) } } }
	}

	beforeEach(() => {
		resetOpenRegisterVersionedPrefix()
		getCapabilities.mockReset()
		withVersionedPaths()
	})

	it('maps the request URL of every call', () => {
		const c = client()
		expect(applyOpenRegisterApiVersioning(c)).toBe(true)
		const config = c.handlers[0]({ url: '/index.php/apps/openregister/api/objects/r/s', method: 'get' })
		expect(config).toEqual({ url: '/index.php/apps/openregister/api/v1/objects/r/s', method: 'get' })
		expect(c.handlers[0]({ url: '/index.php/apps/mail/api/messages' }).url).toBe('/index.php/apps/mail/api/messages')
	})

	it('installs once per client', () => {
		const c = client()
		applyOpenRegisterApiVersioning(c)
		expect(applyOpenRegisterApiVersioning(c)).toBe(true)
		expect(c.interceptors.request.use).toHaveBeenCalledTimes(1)
	})

	it('passes a config without a URL through', () => {
		const c = client()
		applyOpenRegisterApiVersioning(c)
		expect(c.handlers[0]({ method: 'get' })).toEqual({ method: 'get' })
	})

	it('does nothing on a client without interceptors', () => {
		expect(applyOpenRegisterApiVersioning({ defaults: {} })).toBe(false)
		expect(applyOpenRegisterApiVersioning(null)).toBe(false)
	})
})
