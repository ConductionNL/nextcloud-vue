/**
 * Tests for CnPhotosTab — bespoke sidebar tab for the `photos`
 * integration.
 *
 * Covers:
 *  - empty-state with "Open Photos" CTA when the provider returns no rows;
 *  - tile rendering: album name, photo count, last-edited date,
 *    deep-link href into the NC Photos app;
 *  - `[or:{uuid}]` marker is stripped from displayed name;
 *  - cover thumbnail fallback to placeholder icon on image error;
 *  - graceful degradation when the provider returns 503;
 *  - generic-error path when fetch throws.
 */

const { flushPromises, mount } = require('@vue/test-utils')
const CnPhotosTab = require('../CnPhotosTab.vue').default
const { clearPhotoExifCache } = require('../CnPhotoExifPanel.vue')

const DEFAULT_PROPS = {
	objectId: 'obj-1',
	register: 'reg',
	schema: 'schema',
}

function makeAlbum(overrides = {}) {
	return {
		id: 'album-1',
		title: 'Site visit',
		url: '/index.php/apps/photos/albums/Site%20visit',
		coverPhotoUrl: '/index.php/core/preview?fileId=42&x=256&y=256',
		photoCount: 12,
		lastEdited: '2026-04-15T10:30:00Z',
		data: { album_id: 'album-1', name: 'Site visit', user: 'admin', created: '2026-04-15T10:30:00Z' },
		...overrides,
	}
}

describe('CnPhotosTab', () => {
	beforeEach(() => {
		global.fetch = jest.fn()
	})

	afterEach(() => {
		delete global.fetch
	})

	it('renders the empty state with an "Open Photos" CTA when no albums', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: [] }) })
		const wrapper = mount(CnPhotosTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()
		expect(wrapper.text()).toContain('No albums linked yet')
		expect(wrapper.text()).toContain('Open Photos')
		wrapper.unmount()
	})

	it('renders one tile per album with name + photo count + deep-link href', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({
			ok: true,
			status: 200,
			json: () => Promise.resolve({
				results: [
					makeAlbum({ id: 'a', title: 'Alpha', url: '/index.php/apps/photos/albums/Alpha', photoCount: 5 }),
					makeAlbum({ id: 'b', title: 'Bravo', url: '/index.php/apps/photos/albums/Bravo', photoCount: 11 }),
				],
			}),
		})
		const wrapper = mount(CnPhotosTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()
		const tiles = wrapper.findAll('.cn-photos-tab__tile')
		expect(tiles).toHaveLength(2)
		expect(wrapper.text()).toContain('Alpha')
		expect(wrapper.text()).toContain('Bravo')
		expect(wrapper.text()).toContain('5 photos')
		expect(wrapper.text()).toContain('11 photos')
		const links = wrapper.findAll('.cn-photos-tab__tile-link')
		expect(links.at(0).attributes('href')).toBe('/index.php/apps/photos/albums/Alpha')
		wrapper.unmount()
	})

	it('strips the [or:{uuid}] marker from the displayed album name', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({
			ok: true,
			status: 200,
			json: () => Promise.resolve({
				results: [
					{ id: 'a', title: 'Site visit [or:obj-1]', data: { album_id: 'a', name: 'Site visit [or:obj-1]' } },
				],
			}),
		})
		const wrapper = mount(CnPhotosTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()
		const text = wrapper.text()
		expect(text).toContain('Site visit')
		expect(text).not.toContain('[or:obj-1]')
		wrapper.unmount()
	})

	it('falls back to a placeholder icon when the cover image errors', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({
			ok: true,
			status: 200,
			json: () => Promise.resolve({
				results: [makeAlbum({ id: 'a', coverPhotoUrl: '/broken.jpg' })],
			}),
		})
		const wrapper = mount(CnPhotosTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()
		// cover img renders initially
		expect(wrapper.find('img.cn-photos-tab__cover-img').exists()).toBe(true)
		// trigger error
		await wrapper.find('img.cn-photos-tab__cover-img').trigger('error')
		await wrapper.vm.$nextTick()
		// placeholder icon takes over
		expect(wrapper.find('img.cn-photos-tab__cover-img').exists()).toBe(false)
		expect(wrapper.find('.cn-photos-tab__cover-fallback').exists()).toBe(true)
		wrapper.unmount()
	})

	it('shows the unavailable banner when the provider returns 503', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({ ok: false, status: 503, json: () => Promise.resolve({}) })
		const wrapper = mount(CnPhotosTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()
		expect(wrapper.text()).toContain('NC Photos is currently unavailable.')
		expect(wrapper.find('.cn-photos-tab__tile').exists()).toBe(false)
		wrapper.unmount()
	})

	it('shows the generic error label when fetch throws', async () => {
		const spy = jest.spyOn(console, 'error').mockImplementation(() => {})
		global.fetch = jest.fn().mockRejectedValueOnce(new Error('boom'))
		const wrapper = mount(CnPhotosTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()
		expect(wrapper.text()).toContain('Could not load albums.')
		wrapper.unmount()
		spy.mockRestore()
	})

	it('renders the Tier-2 link/create action buttons', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: [] }) })
		const wrapper = mount(CnPhotosTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()
		expect(wrapper.text()).toContain('Link existing album')
		expect(wrapper.text()).toContain('Create new album')
		wrapper.unmount()
	})

	it('POSTs the albumId to the Tier-2 endpoint on link pick', async () => {
		global.fetch = jest.fn()
			.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: [] }) }) // initial list
			.mockResolvedValueOnce({ ok: true, status: 201, json: () => Promise.resolve({}) }) // POST link
			.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: [] }) }) // refetch
		const wrapper = mount(CnPhotosTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()

		await wrapper.vm.onLinkPick({ albumId: 7 })
		const linkCall = global.fetch.mock.calls[1]
		expect(linkCall[0]).toBe('/apps/openregister/api/objects/reg/schema/obj-1/photos')
		expect(linkCall[1].method).toBe('POST')
		expect(JSON.parse(linkCall[1].body)).toEqual({ albumId: 7 })
		wrapper.unmount()
	})

	it('surfaces the duplicate-link error on 409', async () => {
		global.fetch = jest.fn()
			.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: [] }) })
			.mockResolvedValueOnce({ ok: false, status: 409, json: () => Promise.resolve({}) })
		const wrapper = mount(CnPhotosTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()

		await wrapper.vm.onLinkPick({ albumId: 7 })
		expect(wrapper.vm.error).toContain('already linked')
		wrapper.unmount()
	})

	it('DELETEs the album on unlink', async () => {
		global.fetch = jest.fn()
			.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: [] }) })
			.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ success: true }) })
			.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: [] }) })
		const wrapper = mount(CnPhotosTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()

		await wrapper.vm.unlinkAlbum({ albumId: 42 })
		const delCall = global.fetch.mock.calls[1]
		expect(delCall[0]).toBe('/apps/openregister/api/objects/reg/schema/obj-1/photos/42')
		expect(delCall[1].method).toBe('DELETE')
		wrapper.unmount()
	})

	describe('opening a photo (nextcloud-vue#3756)', () => {
		const ALBUM = makeAlbum({ id: 7, albumId: 7 })
		const PHOTOS = [
			{ fileId: 41, name: 'a.jpg', mimetype: 'image/jpeg', previewUrl: '/core/preview?fileId=41' },
			{ fileId: 42, name: 'b.jpg', mimetype: 'image/jpeg', previewUrl: '/core/preview?fileId=42' },
		]

		function route(url) {
			if (url.endsWith('/photos')) {
				return { ok: true, status: 200, json: () => Promise.resolve({ results: [ALBUM] }) }
			}
			if (url.endsWith('/photos/7/files')) {
				return { ok: true, status: 200, json: () => Promise.resolve({ results: PHOTOS }) }
			}
			if (url.endsWith('/exif')) {
				return { ok: true, status: 200, json: () => Promise.resolve({ fileId: 42, exif: { Make: 'Canon', Model: 'EOS R6' }, gpsStripped: true }) }
			}
			return { ok: false, status: 404, json: () => Promise.resolve({}) }
		}

		beforeEach(() => {
			clearPhotoExifCache()
		})

		it('lists the album photos and shows the opened photo with its camera details', async () => {
			global.fetch = jest.fn((url) => Promise.resolve(route(url)))
			const wrapper = mount(CnPhotosTab, { propsData: { ...DEFAULT_PROPS } })
			await flushPromises()

			await wrapper.find('.cn-photos-tab__browse').trigger('click')
			await flushPromises()
			expect(global.fetch.mock.calls.map((c) => c[0])).toContain('/apps/openregister/api/objects/reg/schema/obj-1/photos/7/files')
			const thumbs = wrapper.findAll('.cn-photos-tab__thumb')
			expect(thumbs).toHaveLength(2)

			await thumbs[1].trigger('click')
			await flushPromises()
			const exifCalls = global.fetch.mock.calls.filter((c) => c[0].endsWith('/exif'))
			expect(exifCalls).toHaveLength(1)
			expect(exifCalls[0][0]).toBe('/apps/openregister/api/objects/reg/schema/obj-1/photos/7/files/42/exif')
			expect(wrapper.find('.cn-photos-tab__viewer-img').attributes('src')).toBe('/core/preview?fileId=42')
			expect(wrapper.find('.cn-photo-exif').text()).toContain('Canon EOS R6')
			expect(wrapper.find('.cn-photo-exif').text()).not.toContain('Location')
			wrapper.unmount()
		})

		it('closes the photos when the same album is toggled again', async () => {
			global.fetch = jest.fn((url) => Promise.resolve(route(url)))
			const wrapper = mount(CnPhotosTab, { propsData: { ...DEFAULT_PROPS } })
			await flushPromises()

			await wrapper.find('.cn-photos-tab__browse').trigger('click')
			await flushPromises()
			expect(wrapper.find('.cn-photos-tab__photos').exists()).toBe(true)
			await wrapper.find('.cn-photos-tab__browse').trigger('click')
			await flushPromises()
			expect(wrapper.find('.cn-photos-tab__photos').exists()).toBe(false)
			wrapper.unmount()
		})

		it('says the photos could not be loaded when the list call fails', async () => {
			const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
			global.fetch = jest.fn((url) => Promise.resolve(url.endsWith('/files')
				? { ok: false, status: 500, json: () => Promise.resolve({}) }
				: route(url)))
			const wrapper = mount(CnPhotosTab, { propsData: { ...DEFAULT_PROPS } })
			await flushPromises()

			await wrapper.find('.cn-photos-tab__browse').trigger('click')
			await flushPromises()
			expect(wrapper.find('.cn-photos-tab__photos').text()).toContain('Could not load the photos of this album.')
			wrapper.unmount()
			errorSpy.mockRestore()
		})
	})
})
