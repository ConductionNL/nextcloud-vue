<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-geo-capture" data-testid="cn-geo-capture">
		<p class="cn-geo-capture__line" role="status" data-testid="cn-geo-capture-line">
			{{ lineText }}
		</p>
		<NcButton v-if="offerAsk"
			variant="secondary"
			data-testid="cn-geo-capture-ask"
			@click="retry">
			{{ t('nextcloud-vue', 'Use my position') }}
		</NcButton>
		<div v-if="coordinates" class="cn-geo-capture__coordinates">
			<NcTextField
				:modelValue="coordinateText('lat')"
				type="number"
				:label="t('nextcloud-vue', 'Latitude')"
				data-testid="cn-geo-capture-lat"
				@update:modelValue="setCoordinate('lat', $event)" />
			<NcTextField
				:modelValue="coordinateText('lng')"
				type="number"
				:label="t('nextcloud-vue', 'Longitude')"
				data-testid="cn-geo-capture-lng"
				@update:modelValue="setCoordinate('lng', $event)" />
		</div>
		<CnMapWidget v-if="coordinates && mapPick"
			class="cn-geo-capture__map"
			:center="pickCenter"
			:zoom="hasFix ? 15 : 7"
			:layers="pickLayers"
			:markers="pickMarkers"
			height="220px"
			:autoFit="false"
			:aria-label="t('nextcloud-vue', 'Map')"
			data-testid="cn-geo-capture-map"
			@click="pickOnMap" />
		<template v-if="!searching && needsAddress && !coordinates">
			<NcButton variant="tertiary" data-testid="cn-geo-capture-retry" @click="retry">
				{{ t('nextcloud-vue', 'Try again') }}
			</NcButton>
			<NcTextField
				:modelValue="modelValue?.address || ''"
				:label="t('nextcloud-vue', 'Address (by hand)')"
				data-testid="cn-geo-capture-address"
				@update:modelValue="setAddress" />
		</template>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcButton, NcTextField } from '@nextcloud/vue'
import { defineAsyncComponent } from 'vue'
import { captureLocation } from '../../utils/captureLocation.js'

/**
 * CnGeoCaptureField: the place something was recorded, captured from the
 * device (board DqInspectie: "51.9012, 4.4831 · ±12 m · 10:52"). A fix whose
 * accuracy is worse than `goodAccuracy`, or no fix at all, says so, offers a
 * retry and takes an address by hand. The user can always carry on, and the
 * value says how good it was through `low`.
 *
 * The value is `{ lat, lng, accuracy, at, low, address? }`, or null.
 *
 * ```vue
 * <CnGeoCaptureField v-model="place" auto />
 * ```
 *
 * @event update:modelValue The new value.
 * @spec openspec/changes/checklist-run-location/specs/checklist-run-location/spec.md#requirement-a-field-captures-where-something-was-recorded
 */
export default {
	name: 'CnGeoCaptureField',

	components: {
		// Loaded only when a form shows the pick map, so a checklist does not carry Leaflet.
		CnMapWidget: defineAsyncComponent(() => import('../CnMapWidget/CnMapWidget.vue')),
		NcButton,
		NcTextField,
	},

	props: {
		/** The captured place: `{ lat, lng, accuracy, at, low, address? }`, or null. */
		modelValue: { type: Object, default: null },
		/** Capture on mount when no value is held yet. */
		auto: { type: Boolean, default: false },
		/** A host is capturing; the field says it is looking. */
		busy: { type: Boolean, default: false },
		/** The accuracy in metres above which a fix counts as low. */
		goodAccuracy: { type: Number, default: 50 },
		/**
		 * Form mode: offer a "Use my position" button and latitude and
		 * longitude inputs the user can type into, instead of the address
		 * fallback. The device is asked only when the button is pressed.
		 */
		coordinates: { type: Boolean, default: false },
		/**
		 * Form mode only: show a map where a click places the pin. The map
		 * opens on the held place, else on the Netherlands.
		 */
		mapPick: { type: Boolean, default: false },
	},

	emits: ['update:modelValue'],

	data() {
		return { capturing: false }
	},

	computed: {
		/** @return {boolean} Whether a capture is under way. */
		searching() {
			return this.busy || this.capturing
		},

		/** @return {boolean} Whether the value has coordinates. */
		hasFix() {
			return Number.isFinite(this.modelValue?.lat) && Number.isFinite(this.modelValue?.lng)
		},

		/** @return {boolean} Whether the fix is missing or too rough. */
		needsAddress() {
			return !this.hasFix || this.modelValue.low === true
		},

		/** @return {number[]} Where the pick map opens: the held place, else the Netherlands. */
		pickCenter() {
			return this.hasFix ? [this.modelValue.lat, this.modelValue.lng] : [52.13, 5.29]
		},

		/** @return {object[]} The pick map's background: OpenStreetMap tiles. */
		pickLayers() {
			return [{ type: 'tile', url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', options: { attribution: '© OpenStreetMap contributors', maxZoom: 19, subdomains: 'abc' } }]
		},

		/** @return {object|null} The pin at the held place, or none. */
		pickMarkers() {
			if (!this.hasFix) {
				return null
			}
			return {
				features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [this.modelValue.lng, this.modelValue.lat] }, properties: {} }],
				iconColor: 'var(--color-primary-element)',
			}
		},

		/** @return {boolean} Whether to offer asking the device (form mode). */
		offerAsk() {
			return this.coordinates && !this.searching
		},

		/** @return {string} The state of the capture in words. */
		lineText() {
			if (this.searching) {
				return t('nextcloud-vue', 'Looking for your location…')
			}
			if (this.coordinates && !this.hasFix) {
				return ''
			}
			if (!this.hasFix) {
				return t('nextcloud-vue', 'No location found. You can carry on, or add the address by hand.')
			}
			const accuracy = Math.round(this.modelValue.accuracy)
			if (this.modelValue.low === true) {
				return t('nextcloud-vue', 'Location is inaccurate (±{accuracy} m). Wait for a better signal or add the address by hand.', { accuracy })
			}
			const time = new Date(this.modelValue.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
			return `${this.modelValue.lat.toFixed(4)}, ${this.modelValue.lng.toFixed(4)} · ±${accuracy} m · ${time}`
		},
	},

	mounted() {
		if (this.auto && !this.modelValue) {
			this.retry()
		}
	},

	methods: {
		t,

		/**
		 * Ask the device again. A fix replaces what is held, keeping a typed
		 * address; no fix keeps it all.
		 *
		 * @return {Promise<void>}
		 */
		async retry() {
			this.capturing = true
			const fix = await captureLocation()
			this.capturing = false
			if (fix) {
				/**
				 * @event update:modelValue The new value after a location fix or an address edit (v-model).
				 * @type {object}
				 */
				this.$emit('update:modelValue', { ...this.modelValue, ...fix, low: fix.accuracy > this.goodAccuracy })
			}
		},

		/**
		 * The text an input shows for one coordinate.
		 *
		 * @param {'lat'|'lng'} axis Which coordinate.
		 * @return {string} The number as text, or empty.
		 */
		coordinateText(axis) {
			const value = this.modelValue?.[axis]
			return Number.isFinite(value) ? String(value) : ''
		},

		/**
		 * Take a coordinate typed by hand. A typed place has no accuracy.
		 *
		 * @param {'lat'|'lng'} axis Which coordinate.
		 * @param {string} text The typed number.
		 * @return {void}
		 */
		setCoordinate(axis, text) {
			const number = text === '' || text === null ? null : Number(text)
			const next = { ...(this.modelValue || {}), [axis]: Number.isFinite(number) ? number : null, accuracy: null, low: false }
			this.$emit('update:modelValue', next)
		},

		/**
		 * Place the pin where the map was clicked. A picked place has no accuracy.
		 *
		 * @param {{lat: number, lng: number}} point The clicked point.
		 * @return {void}
		 */
		pickOnMap(point) {
			if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lng)) {
				return
			}
			this.$emit('update:modelValue', { ...(this.modelValue || {}), lat: point.lat, lng: point.lng, accuracy: null, low: false })
		},

		/**
		 * Keep the address typed by hand beside whatever fix there is.
		 *
		 * @param {string} address The address.
		 * @return {void}
		 */
		setAddress(address) {
			this.$emit('update:modelValue', { low: true, ...this.modelValue, address })
		},
	},
}
</script>

<style scoped>
.cn-geo-capture {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.cn-geo-capture__coordinates {
	display: flex;
	gap: 8px;
}

.cn-geo-capture__line {
	color: var(--color-text-maxcontrast);
	font-variant-numeric: tabular-nums;
	margin: 0;
}
</style>
