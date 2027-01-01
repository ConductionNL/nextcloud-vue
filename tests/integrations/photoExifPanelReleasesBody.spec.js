/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The photo details panel releases the body of a failed EXIF read, so the
 * request does not stay open for the life of the page, and says there are no
 * camera details.
 */
import { flushPromises, mount } from '@vue/test-utils'
import CnPhotoExifPanel from '../../src/integrations/builtin/photos/CnPhotoExifPanel.vue'

describe('CnPhotoExifPanel on a failed EXIF read', () => {
	const realFetch = global.fetch
	afterEach(() => {
		global.fetch = realFetch
	})

	it('cancels the response body and shows no camera details', async () => {
		const response = { ok: false, status: 500, bodyUsed: false, body: { cancel: jest.fn(() => Promise.resolve()) }, json: jest.fn() }
		global.fetch = jest.fn(() => Promise.resolve(response))

		const wrapper = mount(CnPhotoExifPanel, {
			props: { register: 'r', schema: 's', objectId: 'release-1', albumId: 1, fileId: 2 },
			global: { stubs: { NcLoadingIcon: true } },
		})
		await flushPromises()

		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(global.fetch.mock.calls[0][0]).toContain('/objects/r/s/release-1/photos/1/files/2/exif')
		expect(response.body.cancel).toHaveBeenCalledTimes(1)
		expect(response.json).not.toHaveBeenCalled()
		expect(wrapper.find('.cn-photo-exif__empty').exists()).toBe(true)
		wrapper.unmount()
	})
})
