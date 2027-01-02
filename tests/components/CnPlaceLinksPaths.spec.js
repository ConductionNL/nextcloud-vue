/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The paths, addresses and batched resolution behind CnPlaceLinks.
 *
 * @spec openspec/changes/agenda-item-links/specs/agenda-item-links/spec.md
 */
import axios from '@nextcloud/axios'
import { canonicalPlacePath, placeLinkHref, resolvePlaceReferences } from '../../src/components/CnPlaceLinks/placeLinks.js'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { post: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({
	getRootUrl: () => '/nextcloud',
	generateUrl: (path) => '/nextcloud/index.php' + path,
	generateOcsUrl: (path) => '/nextcloud/ocs/v2.php' + path,
}))

describe('canonicalPlacePath', () => {
	it.each([
		['/apps/files/files/28781?dir=/MT', '/f/28781'],
		['/apps/files/files/28781?dir=/MT&openfile=true', '/f/28781'],
		['/index.php/apps/files/files/28781', '/f/28781'],
		['/apps/files/?dir=/&fileid=42', '/f/42'],
		['/apps/files/?dir=/&openfile=42', '/f/42'],
		['/apps/files/recent/9?dir=/', '/f/9'],
		['/index.php/f/28781', '/f/28781'],
		['/f/28781', '/f/28781'],
	])('shortens %s to %s', (path, expected) => {
		expect(canonicalPlacePath(path)).toBe(expected)
	})

	it.each([
		'/apps/files/?dir=/MT',
		'/apps/deck/board/3',
		'/apps/files/files/abc',
		'https://example.org/apps/files/?fileid=4',
	])('leaves %s as it is', (path) => {
		expect(canonicalPlacePath(path)).toBe(path)
	})
})

describe('placeLinkHref', () => {
	it('builds a page address with generateUrl, never with the app route in front', () => {
		expect(placeLinkHref('/apps/files/files/1?dir=/')).toBe('/nextcloud/index.php/apps/files/files/1?dir=/')
		expect(placeLinkHref('/f/28781')).toBe('/nextcloud/index.php/f/28781')
	})

	it('gives an entry point only the web root', () => {
		expect(placeLinkHref('/remote.php/dav/files/a')).toBe('/nextcloud/remote.php/dav/files/a')
		expect(placeLinkHref('/index.php/apps/deck/')).toBe('/nextcloud/index.php/apps/deck/')
	})

	it('gives anything not on this instance no address', () => {
		expect(placeLinkHref('//evil.example/x')).toBeNull()
		expect(placeLinkHref('javascript:alert(1)')).toBeNull()
	})
})

describe('resolvePlaceReferences', () => {
	beforeEach(() => axios.post.mockReset())

	it('resolves every path in one POST, a Files address in its short form', async () => {
		axios.post.mockResolvedValue({
			data: {
				ocs: {
					data: {
						references: {
							[window.location.origin + '/nextcloud/index.php/f/5']: { accessible: false },
						},
					},
				},
			},
		})
		const result = await resolvePlaceReferences(['/apps/files/files/5?dir=/', '/apps/deck/', '/apps/deck/', '//evil'])
		expect(axios.post).toHaveBeenCalledTimes(1)
		expect(axios.post.mock.calls[0][1]).toEqual({
			references: [
				window.location.origin + '/nextcloud/index.php/f/5',
				window.location.origin + '/nextcloud/index.php/apps/deck/',
			],
			limit: 2,
		})
		expect(result).toEqual({ '/apps/files/files/5?dir=/': { accessible: false }, '/apps/deck/': null })
	})

	it('answers null for every path when the request fails, and asks nothing for no paths', async () => {
		axios.post.mockRejectedValue(new Error('down'))
		expect(await resolvePlaceReferences(['/apps/deck/'])).toEqual({ '/apps/deck/': null })
		axios.post.mockReset()
		expect(await resolvePlaceReferences([])).toEqual({})
		expect(axios.post).not.toHaveBeenCalled()
	})
})
