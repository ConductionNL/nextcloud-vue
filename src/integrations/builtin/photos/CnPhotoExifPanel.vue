<!--
  CnPhotoExifPanel — camera details of one photo in a linked album.

  Reads OpenRegister's server-side EXIF cache:
    GET /api/objects/{r}/{s}/{id}/photos/{albumId}/files/{fileId}/exif
  served by `OCA\OpenRegister\Controller\PhotoExifController`, which answers
    { fileId, exif: { …flat exif_read_data keys… }, gpsStripped }

  The browser never parses the image for EXIF. A location row appears only
  when the endpoint sends GPS tags; with the admin setting `photos.stripGps`
  on, the server drops them and the panel shows none.
-->
<template>
	<section
		class="cn-photo-exif"
		:aria-label="t('nextcloud-vue', 'Camera details')">
		<NcLoadingIcon v-if="loading" :size="20" />
		<p v-else-if="rows.length === 0" class="cn-photo-exif__empty">
			{{ t('nextcloud-vue', 'No camera details') }}
		</p>
		<dl v-else class="cn-photo-exif__list">
			<template v-for="row in rows" :key="row.key">
				<dt class="cn-photo-exif__term">
					{{ row.label }}
				</dt>
				<dd class="cn-photo-exif__value">
					<a
						v-if="row.href"
						:href="row.href"
						target="_blank"
						rel="noopener noreferrer">{{ row.value }}</a>
					<template v-else>
						{{ row.value }}
					</template>
				</dd>
			</template>
		</dl>
	</section>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcLoadingIcon } from '@nextcloud/vue'
import { discardResponseBody } from '../../../utils/discardResponseBody.js'
import { buildHeaders, prefixUrl } from '../../../utils/index.js'
import { userLocale } from '../../../utils/userLocale.js'

/**
 * EXIF answers already read in this session, by `{register}/{schema}/{id}/{albumId}/{fileId}`.
 * Holds the promise, so a photo opened twice is fetched once.
 */
const exifCache = new Map()

/**
 * Clears the session cache of EXIF answers; for tests.
 *
 * @return {void}
 */
export function clearPhotoExifCache() {
	exifCache.clear()
}

/**
 * A rational EXIF value (`"28/10"`, or a number) as a number; null when it is not one.
 *
 * @param {string|number} value The EXIF value.
 * @return {number|null} The number.
 */
export function rational(value) {
	if (typeof value === 'number') {
		return Number.isFinite(value) ? value : null
	}
	if (typeof value !== 'string' || value === '') {
		return null
	}
	const [num, den] = value.split('/')
	const n = Number(num)
	const d = den === undefined ? 1 : Number(den)
	if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0) {
		return null
	}
	return n / d
}

/**
 * GPS degrees, minutes and seconds with their hemisphere reference as signed decimal degrees.
 *
 * @param {Array<string>} parts The three rationals.
 * @param {string} ref `N`, `S`, `E` or `W`.
 * @return {number|null} Decimal degrees, or null when the tag is incomplete.
 */
export function gpsDegrees(parts, ref) {
	if (!Array.isArray(parts) || parts.length !== 3) {
		return null
	}
	const [deg, min, sec] = parts.map(rational)
	if (deg === null || min === null || sec === null) {
		return null
	}
	const value = deg + min / 60 + sec / 3600
	return (ref === 'S' || ref === 'W') ? -value : value
}

/**
 * CnPhotoExifPanel — the camera details of one photo, from OpenRegister's EXIF cache.
 *
 * Shows the date taken, camera, lens, exposure, aperture, ISO and focal
 * length as a description list in a labelled region. A location row with a
 * map link appears only when the server sends GPS tags. An empty answer or
 * an error shows "No camera details"; it never raises a toast.
 *
 * @example
 * <CnPhotoExifPanel register="reg" schema="case" object-id="uuid" :album-id="12" :file-id="345" />
 */
export default {
	name: 'CnPhotoExifPanel',

	components: {
		NcLoadingIcon,
	},

	props: {
		/** OpenRegister register id (slug or uuid) of the object the album is linked to. */
		register: { type: String, required: true },
		/** OpenRegister schema id (slug or uuid) of that object. */
		schema: { type: String, required: true },
		/** Id of the object the album is linked to. */
		objectId: { type: String, required: true },
		/** Nextcloud Photos album id. */
		albumId: { type: [String, Number], required: true },
		/** File id of the photo in that album. */
		fileId: { type: [String, Number], required: true },
		/** Base API URL of OpenRegister. */
		apiBase: { type: String, default: '/apps/openregister/api' },
	},

	data() {
		return {
			loading: false,
			exif: {},
			gpsStripped: false,
		}
	},

	computed: {
		endpoint() {
			const segment = (value) => encodeURIComponent(String(value))
			return `${this.apiBase}/objects/${segment(this.register)}/${segment(this.schema)}/${segment(this.objectId)}/photos/${segment(this.albumId)}/files/${segment(this.fileId)}/exif`
		},

		cacheKey() {
			return `${this.register}/${this.schema}/${this.objectId}/${this.albumId}/${this.fileId}`
		},

		rows() {
			const exif = this.exif || {}
			const rows = []
			const add = (key, label, value, href = '') => {
				if (value !== null && value !== undefined && value !== '') {
					rows.push({ key, label, value: String(value), href })
				}
			}

			add('taken', t('nextcloud-vue', 'Date taken'), this.formatTaken(exif.DateTimeOriginal || exif.DateTime))
			add('camera', t('nextcloud-vue', 'Camera'), [exif.Make, exif.Model].filter(Boolean).join(' ').trim())
			add('lens', t('nextcloud-vue', 'Lens'), exif.LensModel || exif['UndefinedTag:0xA434'] || '')
			add('exposure', t('nextcloud-vue', 'Exposure'), this.formatExposure(exif.ExposureTime))
			const aperture = rational(exif.FNumber)
			add('aperture', t('nextcloud-vue', 'Aperture'), aperture === null ? '' : `f/${Number(aperture.toFixed(1))}`)
			const iso = Array.isArray(exif.ISOSpeedRatings) ? exif.ISOSpeedRatings[0] : exif.ISOSpeedRatings
			add('iso', t('nextcloud-vue', 'ISO'), iso ?? '')
			const focal = rational(exif.FocalLength)
			add('focal', t('nextcloud-vue', 'Focal length'), focal === null ? '' : `${Number(focal.toFixed(1))} mm`)

			if (!this.gpsStripped) {
				const lat = gpsDegrees(exif.GPSLatitude, exif.GPSLatitudeRef)
				const lon = gpsDegrees(exif.GPSLongitude, exif.GPSLongitudeRef)
				if (lat !== null && lon !== null) {
					const value = `${lat.toFixed(5)}, ${lon.toFixed(5)}`
					add('location', t('nextcloud-vue', 'Location'), value, `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lon.toFixed(5)}#map=15/${lat.toFixed(5)}/${lon.toFixed(5)}`)
				}
			}

			return rows
		},
	},

	watch: {
		cacheKey: { immediate: true, handler() {
			this.load()
		} },
	},

	methods: {
		t,

		/**
		 * Reads the EXIF of the current photo, once per photo per session.
		 *
		 * @return {Promise<void>}
		 */
		async load() {
			const key = this.cacheKey
			if (!exifCache.has(key)) {
				exifCache.set(key, this.fetchExif())
			}
			this.loading = true
			const answer = await exifCache.get(key)
			if (answer.failed) {
				// A failed read is not kept, so the next open of this photo tries again.
				exifCache.delete(key)
			}
			if (key !== this.cacheKey) {
				return
			}
			this.exif = answer.exif
			this.gpsStripped = answer.gpsStripped
			this.loading = false
		},

		/**
		 * The endpoint's answer; an empty one on an error, so the panel says there are no details.
		 *
		 * @return {Promise<{exif: object, gpsStripped: boolean, failed?: boolean}>}
		 */
		async fetchExif() {
			try {
				const response = await fetch(prefixUrl(this.endpoint), { headers: buildHeaders() })
				if (!response.ok) {
					discardResponseBody(response)
					return { exif: {}, gpsStripped: false, failed: true }
				}
				const data = await response.json()
				const exif = data && typeof data.exif === 'object' && data.exif !== null && !Array.isArray(data.exif) ? data.exif : {}
				return { exif, gpsStripped: data?.gpsStripped === true }
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('[CnPhotoExifPanel] EXIF could not be read', err)
				return { exif: {}, gpsStripped: false, failed: true }
			}
		},

		/**
		 * EXIF `YYYY:MM:DD HH:MM:SS` as a local date and time; the raw text when it does not parse.
		 *
		 * @param {string} value The EXIF date.
		 * @return {string} The date for display.
		 */
		formatTaken(value) {
			if (typeof value !== 'string' || value === '') {
				return ''
			}
			const match = value.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/)
			if (!match) {
				return value
			}
			const [, y, mo, d, h, mi, s] = match
			const date = new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s || 0))
			if (Number.isNaN(date.getTime())) {
				return value
			}
			return date.toLocaleString(userLocale(), { dateStyle: 'medium', timeStyle: 'short' })
		},

		/**
		 * EXIF exposure time (`"1/125"`) as shutter speed text.
		 *
		 * @param {string|number} value The EXIF exposure time.
		 * @return {string} For example `1/125 s` or `2 s`.
		 */
		formatExposure(value) {
			const seconds = rational(value)
			if (seconds === null || seconds <= 0) {
				return ''
			}
			if (seconds < 1) {
				return `1/${Math.round(1 / seconds)} s`
			}
			return `${Number(seconds.toFixed(1))} s`
		},
	},
}
</script>

<style scoped>
.cn-photo-exif {
	padding: calc(var(--default-grid-baseline, 4px) * 2);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, var(--border-radius));
	background: var(--color-main-background);
}

.cn-photo-exif__empty {
	color: var(--color-text-maxcontrast);
	margin: 0;
}

.cn-photo-exif__list {
	display: grid;
	grid-template-columns: max-content 1fr;
	gap: var(--default-grid-baseline, 4px) calc(var(--default-grid-baseline, 4px) * 3);
	margin: 0;
}

.cn-photo-exif__term {
	color: var(--color-text-maxcontrast);
}

.cn-photo-exif__value {
	margin: 0;
	overflow-wrap: anywhere;
}
</style>
