/**
 * Tests for CnPhotoExifPanel — the camera details of one photo, read from
 * OpenRegister's server-side EXIF cache (nextcloud-vue#3756).
 *
 * Covers:
 *  - the details come from the endpoint, called once per photo per session;
 *  - no location row and no map link when the server strips GPS;
 *  - "No camera details" on an empty answer or an error, without a toast;
 *  - a labelled region with the fields as a description list.
 */

const { flushPromises, mount } = require('@vue/test-utils')
const panelModule = require('../CnPhotoExifPanel.vue')
const CnPhotoExifPanel = panelModule.default
const { clearPhotoExifCache, gpsDegrees, rational } = panelModule

const PROPS = {
	register: 'reg',
	schema: 'case',
	objectId: 'obj-1',
	albumId: 12,
	fileId: 345,
}

const EXIF = {
	DateTimeOriginal: '2026:04:15 10:30:00',
	Make: 'Canon',
	Model: 'EOS R6',
	'UndefinedTag:0xA434': 'RF24-105mm F4 L IS USM',
	ExposureTime: '1/125',
	FNumber: '28/10',
	ISOSpeedRatings: 400,
	FocalLength: '50/1',
}

const GPS = {
	GPSLatitude: ['52/1', '22/1', '1800/100'],
	GPSLatitudeRef: 'N',
	GPSLongitude: ['4/1', '53/1', '2400/100'],
	GPSLongitudeRef: 'E',
}

function answer(body, ok = true, status = 200) {
	return { ok, status, json: () => Promise.resolve(body) }
}

function terms(wrapper) {
	return wrapper.findAll('dt').map((dt) => dt.text())
}

describe('CnPhotoExifPanel', () => {
	beforeEach(() => {
		clearPhotoExifCache()
		global.fetch = jest.fn()
	})

	afterEach(() => {
		delete global.fetch
	})

	it('shows the fields the endpoint returns, and calls it once per photo', async () => {
		global.fetch = jest.fn().mockResolvedValue(answer({ fileId: 345, exif: EXIF, gpsStripped: false }))

		const first = mount(CnPhotoExifPanel, { props: { ...PROPS } })
		await flushPromises()

		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(global.fetch.mock.calls[0][0]).toContain('/apps/openregister/api/objects/reg/case/obj-1/photos/12/files/345/exif')
		expect(terms(first)).toEqual(['Date taken', 'Camera', 'Lens', 'Exposure', 'Aperture', 'ISO', 'Focal length'])
		const text = first.text()
		expect(text).toContain('Canon EOS R6')
		expect(text).toContain('RF24-105mm F4 L IS USM')
		expect(text).toContain('1/125 s')
		expect(text).toContain('f/2.8')
		expect(text).toContain('400')
		expect(text).toContain('50 mm')
		expect(text).toContain('2026')
		first.unmount()

		const again = mount(CnPhotoExifPanel, { props: { ...PROPS } })
		await flushPromises()
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(again.text()).toContain('Canon EOS R6')
		again.unmount()

		const other = mount(CnPhotoExifPanel, { props: { ...PROPS, fileId: 346 } })
		await flushPromises()
		expect(global.fetch).toHaveBeenCalledTimes(2)
		other.unmount()
	})

	it('shows the location with a map link when the server sends GPS tags', async () => {
		global.fetch = jest.fn().mockResolvedValue(answer({ fileId: 345, exif: { ...EXIF, ...GPS }, gpsStripped: false }))
		const wrapper = mount(CnPhotoExifPanel, { props: { ...PROPS } })
		await flushPromises()

		expect(terms(wrapper)).toContain('Location')
		const link = wrapper.find('dd a')
		expect(link.exists()).toBe(true)
		expect(link.attributes('href')).toContain('mlat=52.37167')
		expect(link.attributes('href')).toContain('mlon=4.89000')
		wrapper.unmount()
	})

	it('shows no location row and no map link when the server strips GPS', async () => {
		global.fetch = jest.fn().mockResolvedValue(answer({ fileId: 345, exif: EXIF, gpsStripped: true }))
		const wrapper = mount(CnPhotoExifPanel, { props: { ...PROPS } })
		await flushPromises()

		expect(terms(wrapper)).not.toContain('Location')
		expect(wrapper.find('a').exists()).toBe(false)
		// Only the endpoint is read: the panel never fetches the image bytes.
		expect(global.fetch).toHaveBeenCalledTimes(1)
		expect(global.fetch.mock.calls[0][0]).toMatch(/\/exif$/)
		wrapper.unmount()
	})

	it('says "No camera details" when the endpoint returns an empty object', async () => {
		global.fetch = jest.fn().mockResolvedValue(answer({ fileId: 345, exif: [], gpsStripped: false }))
		const wrapper = mount(CnPhotoExifPanel, { props: { ...PROPS } })
		await flushPromises()

		expect(wrapper.text()).toContain('No camera details')
		expect(wrapper.find('dl').exists()).toBe(false)
		wrapper.unmount()
	})

	it('says "No camera details" on an error answer or a network failure, without an alert', async () => {
		const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
		global.fetch = jest.fn()
			.mockResolvedValueOnce(answer({ error: 'Photo not found' }, false, 404))
			.mockRejectedValueOnce(new Error('offline'))

		const notFound = mount(CnPhotoExifPanel, { props: { ...PROPS } })
		await flushPromises()
		expect(notFound.text()).toContain('No camera details')
		expect(notFound.find('[role="alert"]').exists()).toBe(false)
		notFound.unmount()

		const offline = mount(CnPhotoExifPanel, { props: { ...PROPS, fileId: 999 } })
		await flushPromises()
		expect(offline.text()).toContain('No camera details')
		expect(offline.find('[role="alert"]').exists()).toBe(false)
		offline.unmount()
		errorSpy.mockRestore()
	})

	it('is a labelled region whose fields read as term and value', async () => {
		global.fetch = jest.fn().mockResolvedValue(answer({ fileId: 345, exif: EXIF, gpsStripped: false }))
		const wrapper = mount(CnPhotoExifPanel, { props: { ...PROPS } })
		await flushPromises()

		const region = wrapper.find('section')
		expect(region.attributes('aria-label')).toBe('Camera details')
		const dl = wrapper.find('dl')
		expect(dl.exists()).toBe(true)
		expect(dl.findAll('dt')).toHaveLength(dl.findAll('dd').length)
		expect(dl.findAll('dt').length).toBeGreaterThan(0)
		wrapper.unmount()
	})

	it('tries again on the next open after a failed read', async () => {
		const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
		global.fetch = jest.fn()
			.mockRejectedValueOnce(new Error('offline'))
			.mockResolvedValueOnce(answer({ fileId: 345, exif: EXIF, gpsStripped: false }))

		const first = mount(CnPhotoExifPanel, { props: { ...PROPS } })
		await flushPromises()
		expect(first.text()).toContain('No camera details')
		first.unmount()

		const again = mount(CnPhotoExifPanel, { props: { ...PROPS } })
		await flushPromises()
		expect(global.fetch).toHaveBeenCalledTimes(2)
		expect(again.text()).toContain('Canon EOS R6')
		again.unmount()
		errorSpy.mockRestore()
	})

	it('encodes each segment of the endpoint path', async () => {
		global.fetch = jest.fn().mockResolvedValue(answer({ fileId: 345, exif: {}, gpsStripped: false }))
		const wrapper = mount(CnPhotoExifPanel, { props: { ...PROPS, objectId: 'a/b?c' } })
		await flushPromises()

		expect(global.fetch.mock.calls[0][0]).toContain('/objects/reg/case/a%2Fb%3Fc/photos/12/files/345/exif')
		wrapper.unmount()
	})

	it('reads EXIF rationals and GPS references', () => {
		expect(rational('28/10')).toBeCloseTo(2.8)
		expect(rational('50')).toBe(50)
		expect(rational('1/0')).toBeNull()
		expect(rational('')).toBeNull()
		expect(gpsDegrees(['52/1', '30/1', '0/1'], 'S')).toBeCloseTo(-52.5)
		expect(gpsDegrees(['52/1', '30/1'], 'N')).toBeNull()
	})
})
