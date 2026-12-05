<!--
  CnMapWidget — Renders a Leaflet map with declarative layers + markers.

  A library-first wrapper around Leaflet that consumes the manifest's
  page-shape directly: `{ center, zoom, layers, markers, clustering,
  height, autoFit }`. Layer dispatch picks `L.tileLayer |
  L.tileLayer.wms | L.geoJSON` per `layer.type`; unknown types log a
  console.warn and are skipped (matches CnChartWidget's
  unknown-`chartKind` posture).

  Marker support is opt-in:
    - `markers.features[]` — inline GeoJSON FeatureCollection.
    - `markers.dataSource.url` — fetched on mount; the response may
      be either a GeoJSON FeatureCollection OR a flat array of rows
      (in which case `latField`, `lngField`, `popupField` drive the
      conversion).
    - `markers.dataSource.{register, schema}` — plots the objects of an
      OpenRegister register/schema, reading each one's `@self.geo`
      (falling back to `latField` / `lngField` on the object itself).
      Objects with no usable location are skipped, not plotted at (0, 0).
      `dataSource.spatialFilter` narrows them to a bbox, a radius around a
      point, or a polygon, through OpenRegister's geo filters.
    - `markers.detailLink` — a clicked object opens this address (with
      `{id}`, `{register}`, `{schema}`, `{<property>}` tokens) in a new
      tab; without it, a `url` the object carries is opened.

  `leaflet.markercluster`'s JS lazy-loads only when `clustering: true`
  (or `markers.clustering: true`), so a consumer without clustering does
  not pay the cluster bundle cost. Its two stylesheets are imported
  eagerly with Leaflet's own, because a cluster with no CSS paints as a
  bare number in the corner of the map.

  This component is the page's primitive — `CnMapPage` wraps it for
  manifest-driven `type: "map"` routes. Apps that want to embed a map
  inside a custom dashboard slot can `<CnMapWidget v-bind="props" />`
  directly.

  Spec: REQ-MMW-* (manifest-map-widget).
-->
<template>
	<div
		class="cn-map-widget"
		:class="{ 'cn-map-widget--fullscreen': isFullscreen }"
		:style="{ height: isFullscreen || markerCaption ? null : resolvedHeight }">
		<div
			v-if="leafletAvailable"
			ref="mapEl"
			class="cn-map-widget__leaflet"
			:class="{ 'cn-map-widget__leaflet--captioned': markerCaption && !isFullscreen }"
			:style="markerCaption && !isFullscreen ? { height: resolvedHeight } : null"
			role="application"
			:aria-label="resolvedAriaLabel"
			tabindex="0" />
		<div v-else class="cn-map-widget__fallback">
			<!--
				@slot fallback
				@description Shown when Leaflet is not available (e.g. test environments where
				the global `L` cannot be loaded).
			-->
			<slot name="fallback">
				<p class="cn-map-widget__error">
					{{ unavailableLabel }}
				</p>
			</slot>
		</div>
		<p
			v-if="markerStatusText"
			class="cn-map-widget__note cn-map-widget__note--status"
			:class="{ 'cn-map-widget__note--error': markersFailed }"
			:role="markersFailed ? 'alert' : null"
			:data-testid="markersFailed ? 'cn-map-markers-failed' : 'cn-map-markers-empty'">
			{{ markerStatusText }}
		</p>
		<p v-if="markerCaption && !isFullscreen" class="cn-map-widget__caption" data-testid="cn-map-caption">
			{{ markerCaption }}
		</p>
		<p v-if="unplottedCount > 0" class="cn-map-widget__note" data-testid="cn-map-unplotted">
			{{ unplottedLabel }}
		</p>
		<!-- The layer switches (`layerToggles`): DqZaakLocatie "Kaartlagen"
		     with "Luchtfoto (PDOK)" and "Omgevingsplan (WMS)". -->
		<fieldset v-if="layerToggleEntries.length > 0" class="cn-map-widget__toggles" data-testid="cn-map-layer-toggles">
			<legend class="cn-map-widget__toggles-title">
				{{ layerTogglesTitle }}
			</legend>
			<label v-for="entry in layerToggleEntries" :key="entry.id" class="cn-map-widget__toggle">
				<input type="checkbox"
					:checked="entry.on"
					:data-testid="`cn-map-layer-toggle-${entry.id}`"
					@change="setLayerToggle(entry.id, $event.target.checked)">
				{{ entry.label }}
			</label>
		</fieldset>
		<div v-if="$slots.legend || $slots.legend" class="cn-map-widget__legend">
			<!--
				@slot legend
				@description Custom legend overlay. Receives `{ layers, markers }` as scoped props.
				Positioned absolute (top-right) by default; consumers MAY override with their own
				container.
			-->
			<slot name="legend" :layers="cfg.layers" :markers="cfg.markers" />
		</div>
	</div>
</template>

<script>
import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import { translate as t } from '@nextcloud/l10n'
import DOMPurify from 'dompurify'
import { normalizeLook } from '../../composables/useLook.js'
import { widgetLoaded } from '../../mixins/widgetLoaded.js'
import { objectToGeoFeature } from '../../utils/geo.js'
import { prefixUrl } from '../../utils/headers.js'
import { objectDisplayName } from '../../utils/objectName.js'
import { resolveFilterTokens } from '../../utils/resolveFilterTokens.js'
import { safeHref } from '../../utils/safeHref.js'
import { SAFE_MARKDOWN_DOMPURIFY_CONFIG } from '../../utils/safeMarkdownDompurifyConfig.js'
import { fromImagePoint, hasImagePosition, imageBounds, paddedImageBounds, toImagePoint } from './imageCoordinates.js'
import { resolveImageLayer } from './imageLayerSource.js'
import { featureDetailUrl, spatialFilterRequest } from './spatialFilter.js'

// Leaflet's own stylesheet positions the map panes, tiles the tile
// images, and places the zoom/attribution controls. The JS is lazy-loaded
// in mounted(), but the CSS must be present whenever this widget renders —
// otherwise the map paints unstyled (no basemap, mispositioned controls).
// Import it here so the widget is self-styling for every consumer rather
// than relying on another component (e.g. a location picker) to pull it in.
import 'leaflet/dist/leaflet.css'
// The cluster plugin's JS stays lazy, but its CSS cannot be: a cluster is a
// `<div class="marker-cluster">` with a count in it, and with no stylesheet it
// paints as a bare number in the top-left corner of the map instead of a
// bubble on the cluster's position. Two small files, ~2 KB together, and
// `leaflet.markercluster` is a declared dependency either way.
import 'leaflet.markercluster/dist/MarkerCluster.css'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'

const ALLOWED_LAYER_TYPES = ['tile', 'wms', 'wfs', 'geojson', 'image']

// Raw input on the map container, which is what tells a user's pan or zoom from
// ours. Leaflet's own `movestart` / `zoomstart` fire for `fitBounds` too, so
// they cannot separate the two; these events Leaflet never synthesises. A
// gesture only ARMS the flag — `moveend` / `zoomend` commits it — because half
// of these change nothing on their own: a page scroll over a map with
// `scrollWheelZoom` off is a wheel event, and tabbing through is a keydown.
const VIEW_GESTURE_EVENTS = ['mousedown', 'touchstart', 'wheel', 'keydown']

// Nextcloud sends `Referrer-Policy: no-referrer` on every page, and OpenStreetMap's
// tile CDN answers a refererless request with a "not following the tile usage policy"
// tile instead of the map. An `<img>`-level policy overrides the document's, and
// `origin` sends only the scheme+host, never the path a case id could sit in.
const TILE_REFERRER_POLICY = 'strict-origin-when-cross-origin'

/**
 * Apply the tile defaults a consumer did not set.
 *
 * @param {object} opts Leaflet layer options, already shallow-copied.
 * @return {object} The same object, with `referrerPolicy` defaulted.
 */
function withTileDefaults(opts) {
	if (opts.referrerPolicy === undefined) {
		opts.referrerPolicy = TILE_REFERRER_POLICY
	}
	return opts
}

/**
 * A comparable snapshot of one config value, for the render watchers.
 *
 * @param {*} value The config value.
 * @return {string|object} A stable string; a fresh object when it will not
 *   serialise, which always compares unequal and so keeps rendering.
 */
function configKey(value) {
	try {
		return JSON.stringify(value ?? null)
	} catch {
		return {}
	}
}

// Fallback background used when the consumer configures no `basemaps` and no
// `tile`/`wms` entry in `layers` — otherwise the map paints white. Consuming
// apps MUST allow this host in their Content-Security-Policy `img-src`
// (Nextcloud blocks external images by default) or the tiles are CSP-blocked
// and the map stays blank.
const DEFAULT_BASEMAP = {
	url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
	options: {
		attribution: '© OpenStreetMap contributors',
		maxZoom: 19,
	},
}

// MDI paths for the custom control buttons, inlined so the widget carries no
// icon-font dependency and renders identically inside a Leaflet control bar.
const ICON_FIT = 'M9.5,13.09L10.91,14.5L6.41,19H10V21H3V14H5V17.59L9.5,13.09M10.91,9.5L9.5,10.91L5,6.41V10H3V3H10V5H6.41L10.91,9.5M14.5,13.09L19,17.59V14H21V21H14V19H17.59L13.09,14.5L14.5,13.09M13.09,9.5L17.59,5H14V3H21V10H19V6.41L14.5,10.91L13.09,9.5Z'
const ICON_LOCATE = 'M12,8A4,4 0 0,0 8,12A4,4 0 0,0 12,16A4,4 0 0,0 16,12A4,4 0 0,0 12,8M3.05,13H1V11H3.05C3.5,6.83 6.83,3.5 11,3.05V1H13V3.05C17.17,3.5 20.5,6.83 20.95,11H23V13H20.95C20.5,17.17 17.17,20.5 13,20.95V23H11V20.95C6.83,20.5 3.5,17.17 3.05,13M12,5A7,7 0 0,0 5,12A7,7 0 0,0 12,19A7,7 0 0,0 19,12A7,7 0 0,0 12,5Z'
const ICON_LAYERS = 'M12,16L19.36,10.27L21,9L12,2L3,9L4.63,10.27M12,18.54L4.62,12.81L3,14.07L12,21.07L21,14.07L19.37,12.8L12,18.54Z'
const ICON_FULLSCREEN = 'M5,5H10V7H7V10H5V5M14,5H19V10H17V7H14V5M17,14H19V19H14V17H17V14M10,17V19H5V14H7V17H10Z'
const ICON_FULLSCREEN_EXIT = 'M14,14H19V16H16V19H14V14M5,14H10V19H8V16H5V14M8,5H10V10H5V8H8V5M19,8V10H14V5H16V8H19Z'
const ICON_ZOOM_IN = 'M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z'
const ICON_ZOOM_OUT = 'M19,13H5V11H19V13Z'
const ICON_CROSSHAIRS = 'M3.05,13H1V11H3.05C3.5,6.83 6.83,3.5 11,3.05V1H13V3.05C17.17,3.5 20.5,6.83 20.95,11H23V13H20.95C20.5,17.17 17.17,20.5 13,20.95V23H11V20.95C6.83,20.5 3.5,17.17 3.05,13M12,5A7,7 0 0,0 5,12A7,7 0 0,0 12,19A7,7 0 0,0 19,12A7,7 0 0,0 12,5Z'

/**
 * Wrap an MDI path in a 24x24 SVG sized for a Leaflet control button.
 *
 * @param {string} path The MDI `d` attribute.
 * @return {string} SVG markup.
 */
function controlIcon(path) {
	return `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="${path}" /></svg>`
}

/**
 * CnMapWidget — Leaflet wrapper for declarative manifest-driven maps.
 *
 * Manifest usage — when CnPageRenderer dispatches a `type: "map"` page
 * it mounts CnMapPage, which forwards `pages[].config.{center, zoom,
 * layers, markers, height, clustering}` to this component. Manifest
 * authors do NOT mount this component themselves — declare a
 * `type: "map"` page instead. See CnMapPage's leading docblock for
 * the manifest example.
 *
 * Direct (non-manifest) usage:
 *
 * ```vue
 * <CnMapWidget
 *   :center="[52.13, 5.29]"
 *   :zoom="7"
 *   :layers="[
 *     { type: 'tile', url: 'https://service.pdok.nl/.../EPSG:3857/{z}/{x}/{y}.png',
 *       options: { attribution: '© Kadaster', maxZoom: 19 } },
 *     { type: 'wms', url: 'https://service.pdok.nl/lv/bag/wms/v2_0',
 *       options: { layers: 'pand', transparent: true, opacity: 0.6 } },
 *   ]"
 *   :markers="{
 *     dataSource: { url: '/api/cases/geo' },
 *     latField: 'lat',
 *     lngField: 'lng',
 *     popupField: 'title',
 *   }"
 *   clustering
 *   height="500px"
 *   @marker-click="onMarkerClick" />
 * ```
 *
 * @event map-ready Fired once after Leaflet has loaded and the map is mounted. Payload: `{ map }` — the underlying Leaflet `L.Map` instance.
 * @event marker-click Fired when a marker is clicked. Payload: `{ feature, latlng, originalEvent }`.
 * @event bounds-change Fired after the map's visible bounds change (pan / zoom settle). Payload: `{ bounds, zoom }` where `bounds = { north, south, east, west }`.
 * @event click Fired when the user clicks the map background (no marker hit). Payload: `{ latlng, originalEvent }`.
 *
 * @slot legend Custom legend overlay positioned over the map. Scoped props: `{ layers, markers }`.
 * @slot popup Per-marker popup body override. Scoped props: `{ feature, properties }`. When omitted, the widget renders the value of `markers.popupField` (or no popup at all when unset).
 * @slot fallback Replaces the default "map unavailable" message when Leaflet fails to load (test environments, CSP-blocked builds, offline dev). No scoped props.
 */
/**
 * The count line a header spec gives (`{ one, other }` or one string, with
 * `{total}`), once the marker source answered with markers.
 *
 * @param {object|string|undefined} spec The declared line.
 * @param {object} vm The map: `markersLoaded`, `markersFailed`, `markerCount`, `cnTranslate`.
 * @return {string} The line, or ''.
 */
function countLine(spec, vm) {
	if (!spec || !vm.markersLoaded || vm.markersFailed || vm.markerCount === 0) {
		return ''
	}
	const text = typeof spec === 'string' ? spec : (vm.markerCount === 1 ? spec.one : spec.other)
	if (typeof text !== 'string' || text === '') {
		return ''
	}
	return vm.cnTranslate(text).replace(/\{total\}/g, String(vm.markerCount))
}

export default {
	name: 'CnMapWidget',

	mixins: [widgetLoaded],

	inject: {
		cnTranslate: { default: () => (key) => key },
		cnLook: { default: 'nextcloud' },
	},

	props: {
		/**
		 * Initial map center as `[latitude, longitude]`. Optional: on a dashboard
		 * the centre arrives via `content.center` (see the `cfg` computed), and when
		 * neither source supplies a valid pair it defaults to `[52.13, 5.29]` (the
		 * Netherlands).
		 *
		 * @type {[number, number]}
		 */
		center: {
			type: Array,
			default: () => [52.13, 5.29],
			validator: (v) => Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number' && Number.isFinite(n)),
		},

		/**
		 * Initial zoom level.
		 *
		 * @type {number}
		 */
		zoom: {
			type: Number,
			default: 7,
		},

		/**
		 * Layer definitions. Each entry: `{ type: 'tile'|'wms'|'wfs'|'geojson'|'image', url, options }`.
		 * `geojson` MAY supply inline `data` (FeatureCollection) instead of `url`.
		 * `image` is `{ type: 'image', url, width, height }`: the map becomes a picture in flat
		 * pixel coordinates ((0, 0) top left); other layers beside it are skipped. On a record's
		 * page `url`, `width` and `height` may be `@object.<path>` tokens (a file property gives
		 * its download URL); the map opens once the record holds them.
		 * Unknown types log a console.warn and are skipped.
		 *
		 * @type {Array<object>}
		 */
		layers: {
			type: Array,
			default: () => [],
		},

		/**
		 * Marker config. `{ features?, dataSource?, geoProperty?, latField?, lngField?, xField?, yField?,
		 * popupField?, clustering?, iconColor?, iconUrl?, centerMarker?, detailLink? }`. On an image map
		 * (a layer of type `image`) markers read `xField` / `yField` (default `x` / `y`,
		 * pixels from the picture's top left) instead of `latField` / `lngField`. `features[]` is inline;
		 * `dataSource.url` is HTTP-fetched on mount; `dataSource.{register, schema}`
		 * plots the objects of an OpenRegister register/schema via `geoProperty` (a property
		 * holding a GeoJSON geometry of any type, or a point) when set, else `@self.geo`.
		 * `centerMarker: true` adds an extra pin at the map's `center`, alongside any
		 * source markers. `dataSource.spatialFilter` (`{ bbox }`, `{ near, radius }` or
		 * `{ within }`) narrows a register source to an area; `detailLink` is the address
		 * a clicked object opens in a new tab (see spatialFilter.js).
		 *
		 * @type {object|null}
		 */
		markers: {
			type: Object,
			default: null,
		},

		/**
		 * Enable marker clustering. When true, lazy-loads `leaflet.markercluster`
		 * on first mount. `markers.clustering` overrides this prop when set.
		 *
		 * @type {boolean}
		 */
		clustering: {
			type: Boolean,
			default: false,
		},

		/**
		 * Container height. Forwarded to the wrapper div's `style.height`.
		 *
		 * @type {string|number}
		 */
		height: {
			type: [String, Number],
			default: '500px',
		},

		/**
		 * Frame the map on every loaded feature. Applies on load and on each
		 * marker update until the user pans or zooms themselves, after which
		 * their view is kept and only the `Fit all markers` control re-frames.
		 *
		 * @type {boolean}
		 */
		autoFit: {
			type: Boolean,
			default: true,
		},

		/**
		 * Show the "fit all markers" control — re-centres and re-zooms the map so
		 * every marker is back in view (the position the map opens at).
		 *
		 * @type {boolean}
		 */
		fitControl: {
			type: Boolean,
			default: true,
		},

		/**
		 * Show Leaflet's zoom in and zoom out buttons. Off for a small preview
		 * map that only shows where something is.
		 *
		 * @type {boolean}
		 */
		zoomControl: {
			type: Boolean,
			default: true,
		},

		/**
		 * Show the fullscreen toggle. Expands the widget to fill the viewport via a
		 * CSS overlay, so it needs no Fullscreen-API permission prompt.
		 *
		 * @type {boolean}
		 */
		fullscreenControl: {
			type: Boolean,
			default: true,
		},

		/**
		 * Show the "locate me" control, which centres the map on the visitor's own
		 * position via the browser geolocation API. Warns (does not throw) if denied.
		 *
		 * @type {boolean}
		 */
		locateControl: {
			type: Boolean,
			default: true,
		},

		/**
		 * Switchable base maps: `[{ name, url, attribution, options }]`. The first
		 * entry is active on load and a layer switcher appears when more than one is
		 * given. Supply these INSTEAD of a `tile` entry in `layers` for the background
		 * map. Empty by default, so consumers that declare their background through
		 * `layers` are unaffected.
		 *
		 * @type {Array<object>}
		 */
		basemaps: {
			type: Array,
			default: () => [],
		},

		/**
		 * Aria-label for the map application region.
		 *
		 * @type {string}
		 */
		ariaLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Map'),
		},

		/**
		 * Label shown when Leaflet is not available.
		 *
		 * @type {string}
		 */
		unavailableLabel: {
			type: String,
			default: () => t('nextcloud-vue', 'Map library not available'),
		},

		/**
		 * Dashboard `content` blob. When this widget is placed on a dashboard, the
		 * grid stores its config here and each key (`center`, `zoom`, `markers`,
		 * `clustering`, `height`, `autoFit`, `layers`, `basemaps`) overrides the
		 * matching flat prop. Direct (non-dashboard) consumers omit this and pass
		 * the flat props instead. See the `cfg` computed for the merge rules.
		 * `labelsBelow: true` writes the markers' `popupField` values on a line
		 * under the map ("Fietspad Lindelaan, tussen nummer 2 en 40").
		 *
		 * @type {object|null}
		 */
		content: {
			type: Object,
			default: null,
		},

		/**
		 * Layers a person can switch on and off under the map:
		 * `[{ id, label, layer, on? }]`, `layer` in the `layers` shape (`tile`,
		 * `wms`, `wfs`, `geojson`), `on` the starting state (default true).
		 * `content.layerToggles` wins. The labels go through the host translate.
		 *
		 * @type {Array<{id: string, label: string, layer: object, on?: boolean}>}
		 */
		layerToggles: {
			type: Array,
			default: () => [],
		},

		/**
		 * Dashboard placement record. Declared so the grid's `:placement` binding is
		 * consumed as a prop instead of leaking onto the root element; unused here.
		 *
		 * @type {object|null}
		 */
		placement: {
			type: Object,
			default: null,
		},

		/**
		 * The record of the page the map sits on: `@objectId` and
		 * `@object.<field>` in `markers.dataSource.filter` resolve against it, so
		 * a record's page can plot only the objects that point at it.
		 *
		 * @type {string|number}
		 */
		objectId: {
			type: [String, Number],
			default: '',
		},

		/**
		 * The loaded record, for `@object.<field>` filter tokens.
		 *
		 * @type {object|null}
		 */
		objectData: {
			type: Object,
			default: null,
		},
	},

	/**
	 * Events:
	 *
	 * @event map-ready
	 * @description Fired once after Leaflet has loaded and the map is mounted. Payload: `{ map }` — the underlying Leaflet `L.Map` instance. Consumers MAY use the instance to register custom controls or layers beyond the manifest shape.
	 *
	 * @event marker-click
	 * @description Fired when a marker is clicked. Payload: `{ feature, latlng, originalEvent }`.
	 *
	 * @event bounds-change
	 * @description Fired after the map's visible bounds change (pan / zoom settle). Payload: `{ bounds, zoom }` where `bounds = { north, south, east, west }`. Useful for triggering a re-fetch of viewport-scoped data.
	 *
	 * @event click
	 * @description Fired when the user clicks the map background (no marker hit). Payload: `{ latlng, originalEvent }`.
	 */
	emits: ['map-ready', 'marker-click', 'bounds-change', 'click', 'header'],

	data() {
		return {
			L: null,
			map: null,
			layerInstances: [],
			// Layer toggle id to whether the person switched it on (unset: its `on`).
			toggleState: {},
			markerLayer: null,
			clusterGroup: null,
			leafletAvailable: true,
			boundsTimer: null,
			// Rows of an image map with no usable x and y, counted in a note.
			unplottedCount: 0,
			// Whether the marker source has answered, and with how many markers.
			markersLoaded: false,
			markerCount: 0,
			// The markers' `popupField` values, for `content.labelsBelow`.
			markerLabels: [],
			// Whether the marker source could not be read (not: read and empty).
			markersFailed: false,
			// The first load is open: Leaflet and the first marker read. The
			// `widgetLoaded` mixin emits `loaded` once this turns false.
			loading: true,
			// Set once the user has framed the view themselves; stops autoFit.
			userFramedView: false,
			// A raw gesture has been seen; the next real view change is theirs.
			pendingViewGesture: false,
			// Controls / sizing
			isFullscreen: false,
			controlBar: null,
			layersControl: null,
			fullscreenButton: null,
			resizeObserver: null,
			resizeTimer: null,
		}
	},

	computed: {
		/**
		 * Whether the widget is drawn in the board look, which puts the zoom
		 * buttons in the control bar and the bar in the top right.
		 *
		 * @return {boolean}
		 */
		isBoardLook() {
			return normalizeLook(this.cnLook) === 'board'
		},

		/**
		 * Effective configuration. On a dashboard the placement `content` blob
		 * carries the widget's config, so each key falls back to `content.<key>`
		 * when present and otherwise uses the matching flat prop. This lets
		 * CnMapWidget work both directly (flat props) and as a dashboard renderer
		 * (a grid that binds only `:content` never spreads the keys as props).
		 *
		 * @return {object} the resolved `{ center, zoom, layers, markers,
		 *   clustering, height, autoFit, basemaps }`.
		 * @spec openspec/changes/map-layer-toggles/specs/map-layer-toggles/spec.md#requirement-a-map-can-offer-layers-to-switch-on-and-off
		 */
		cfg() {
			const c = this.content || {}
			const p = this.$props
			const validCentre = Array.isArray(c.center) && c.center.length === 2
				&& c.center.every((n) => Number.isFinite(n))
			return {
				center: validCentre ? c.center : p.center,
				zoom: Number.isFinite(c.zoom) ? c.zoom : p.zoom,
				layers: Array.isArray(c.layers) ? c.layers : p.layers,
				markers: (c.markers !== undefined && c.markers !== null) ? c.markers : p.markers,
				clustering: typeof c.clustering === 'boolean' ? c.clustering : p.clustering,
				height: (c.height !== undefined && c.height !== null && c.height !== '') ? c.height : p.height,
				autoFit: typeof c.autoFit === 'boolean' ? c.autoFit : p.autoFit,
				basemaps: Array.isArray(c.basemaps) ? c.basemaps : p.basemaps,
				layerToggles: Array.isArray(c.layerToggles) ? c.layerToggles : p.layerToggles,
			}
		},

		/**
		 * The layer switches as drawn: an entry needs an id, a label and a layer.
		 *
		 * @return {Array<{id: string, label: string, layer: object, on: boolean}>} The switches.
		 * @spec openspec/changes/map-layer-toggles/specs/map-layer-toggles/spec.md#requirement-a-map-can-offer-layers-to-switch-on-and-off
		 */
		layerToggleEntries() {
			const list = Array.isArray(this.cfg.layerToggles) ? this.cfg.layerToggles : []
			return list
				.filter((entry) => entry && entry.id && typeof entry.label === 'string' && entry.layer && typeof entry.layer === 'object')
				.map((entry) => ({
					id: String(entry.id),
					label: this.cnTranslate(entry.label),
					layer: entry.layer,
					on: Object.hasOwn(this.toggleState, String(entry.id)) ? this.toggleState[String(entry.id)] : entry.on !== false,
				}))
		},

		/**
		 * The declared layers plus the switched-on toggles.
		 *
		 * @return {Array<object>} The layers to mount.
		 * @spec openspec/changes/map-layer-toggles/specs/map-layer-toggles/spec.md#requirement-a-map-can-offer-layers-to-switch-on-and-off
		 */
		mountedLayers() {
			const toggled = this.layerToggleEntries.filter((entry) => entry.on).map((entry) => entry.layer)
			return [...(this.cfg.layers || []), ...toggled]
		},

		/**
		 * @return {string} The switches' legend: `content.layerTogglesTitle`, else "Map layers".
		 *
		 * @spec openspec/changes/map-layer-toggles/specs/map-layer-toggles/spec.md#requirement-a-map-can-offer-layers-to-switch-on-and-off
		 */
		layerTogglesTitle() {
			const title = this.content && this.content.layerTogglesTitle
			return typeof title === 'string' && title !== '' ? this.cnTranslate(title) : t('nextcloud-vue', 'Map layers')
		},

		/**
		 * The first `image` layer with its `@objectId` / `@object.<path>` tokens
		 * resolved against the record, or null without one.
		 *
		 * @return {{url: unknown, width: unknown, height: unknown, pending: boolean}|null}
		 * @spec openspec/changes/map-image-from-record/specs/manifest-map-widget/spec.md#requirement-an-image-layer-can-take-its-picture-from-the-record
		 */
		resolvedImageDef() {
			return resolveImageLayer((this.cfg.layers || []).find((l) => l && l.type === 'image') || null, this.filterContext)
		},

		/**
		 * Whether the image layer still waits for the record to hold its picture.
		 *
		 * @return {boolean}
		 * @spec openspec/changes/map-image-from-record/specs/manifest-map-widget/spec.md#requirement-an-image-layer-can-take-its-picture-from-the-record
		 */
		imageLayerPending() {
			return Boolean(this.resolvedImageDef && this.resolvedImageDef.pending)
		},

		/**
		 * The image layer, when the map is a picture: the first `image` layer with
		 * a safe URL and a positive width and height. Null for a geographic map.
		 *
		 * @return {{url: string, width: number, height: number}|null}
		 */
		imageLayer() {
			const def = this.resolvedImageDef
			if (!def || def.pending || safeHref(def.url) === '#' || !(def.width > 0) || !(def.height > 0)) {
				return null
			}
			return { url: safeHref(def.url), width: Number(def.width), height: Number(def.height) }
		},

		/**
		 * A key of the picture shown, so the record's picture opens the map and
		 * another record's picture re-renders the layer.
		 *
		 * @return {string}
		 */
		imageLayerKey() {
			if (this.imageLayerPending) {
				return 'pending'
			}
			const image = this.imageLayer
			return image ? `${image.url}|${image.width}|${image.height}` : ''
		},

		/**
		 * The map's accessible name: `content.ariaLabel` through the app's
		 * translate, else the prop.
		 *
		 * @return {string}
		 */
		resolvedAriaLabel() {
			const own = this.content && typeof this.content.ariaLabel === 'string' ? this.content.ariaLabel : ''
			return own !== '' ? this.cnTranslate(own) : this.ariaLabel
		},

		/**
		 * The line under the map that says why it shows no markers: the source
		 * failed (`content.errorText`, else a default) or answered nothing
		 * (`content.emptyText`; without one an empty map says nothing). Only
		 * for a map that reads its markers from a source.
		 *
		 * @return {string}
		 * @spec openspec/changes/dq-abstract-record-widgets/specs/record-widgets/spec.md#requirement-a-map-can-plot-the-objects-that-point-at-a-record
		 */
		/**
		 * The line under the card title that says how many places the map
		 * shows (`content.headerSubtitle`: `{ one, other }` or one string, with
		 * `{total}`), once the marker source answered with markers ("1 locatie").
		 *
		 * @return {string}
		 * @spec openspec/changes/map-widget-header-count/specs/map-widget-header-count/spec.md#requirement-a-map-card-can-say-how-many-places-it-shows
		 */
		headerSubtitleText() {
			return countLine(this.content?.headerSubtitle, this)
		},

		/**
		 * The same count as a note at the right of the card's title row
		 * (`content.headerNote`, the same shape as `headerSubtitle`), as the
		 * case boards draw "Locaties ... 1 locatie".
		 *
		 * @return {string}
		 * @spec openspec/changes/map-count-note/specs/map-widget/spec.md
		 */
		headerNoteText() {
			return countLine(this.content?.headerNote, this)
		},

		/**
		 * The line under the map naming its places (`content.labelsBelow: true`):
		 * each marker's `markers.popupField` value, joined by ", ", as the case
		 * boards draw "Fietspad Lindelaan, tussen nummer 2 en 40" under the
		 * Locaties map. Empty until the source answered with labelled markers.
		 *
		 * @return {string}
		 */
		markerCaption() {
			if (this.content?.labelsBelow !== true || !this.markersLoaded || this.markersFailed) {
				return ''
			}
			return (this.markerLabels || []).join(', ')
		},

		markerStatusText() {
			const markers = this.cfg.markers
			if (!markers || !markers.dataSource || !this.markersLoaded) {
				return ''
			}
			const own = (key) => (this.content && typeof this.content[key] === 'string' && this.content[key] !== '' ? this.cnTranslate(this.content[key]) : '')
			if (this.markersFailed) {
				return own('errorText') || t('nextcloud-vue', 'The places could not be loaded.')
			}
			return this.markerCount === 0 ? own('emptyText') : ''
		},

		/**
		 * The token context a `markers.dataSource.filter` resolves against.
		 *
		 * @return {{objectId: string, object: object}}
		 */
		filterContext() {
			return { objectId: this.objectId ? String(this.objectId) : '', object: this.objectData || {} }
		},

		/**
		 * The data-source filter with its tokens resolved, and the spatial
		 * filter, serialised so a new record or a new area re-reads the markers.
		 *
		 * @return {string}
		 * @spec openspec/changes/map-spatial-filter-and-detail-link/specs/map-spatial-filter-and-detail-link/spec.md#requirement-a-map-can-narrow-its-objects-to-an-area
		 */
		filterKey() {
			const ds = this.cfg.markers && this.cfg.markers.dataSource
			if (!ds || (!ds.filter && !ds.spatialFilter)) {
				return ''
			}
			return JSON.stringify([ds.filter ? this.sourceFilter(ds) : null, ds.spatialFilter || null])
		},

		unplottedLabel() {
			return t('nextcloud-vue', '{count} places have no position', { count: this.unplottedCount })
		},

		resolvedHeight() {
			if (typeof this.cfg.height === 'number') {
				return `${this.cfg.height}px`
			}
			return this.cfg.height
		},

		clusteringEnabled() {
			if (this.cfg.markers && typeof this.cfg.markers.clustering === 'boolean') {
				return this.cfg.markers.clustering
			}
			return this.cfg.clustering
		},

		/**
		 * Comparable snapshot of the layer config.
		 *
		 * The render watchers read `cfg`, which reads every prop, and a `deep`
		 * watcher fires whenever its effect re-runs rather than when its value
		 * changes — so a new marker set rebuilt the base tile layer and the map
		 * went white until the tiles came back. A key the watcher can actually
		 * compare renders only on a real change.
		 */
		layersKey() {
			return configKey(this.cfg.layers)
		},

		markersKey() {
			return configKey(this.cfg.markers)
		},
	},

	watch: {
		/**
		 * Report the count line to the card around the map.
		 *
		 * @param {string} subtitle The line, or ''.
		 */
		headerSubtitleText(subtitle) {
			if (this.content?.headerSubtitle) {
				/**
				 * @event header The card header's line under the title.
				 * @type {{subtitle: string}}
				 */
				this.$emit('header', { subtitle })
			}
		},

		/**
		 * Report the count note to the card around the map.
		 *
		 * @param {string} note The note, or ''.
		 */
		headerNoteText(note) {
			if (this.content?.headerNote) {
				/**
				 * @event header The card header's note at the right of the title.
				 * @type {{note: string}}
				 */
				this.$emit('header', { note })
			}
		},

		// Keyed, never `deep: true` — see `layersKey`.
		layersKey() {
			if (this.map) {
				this.renderLayers()
			}
		},

		/**
		 * The record now holds the picture: open the map that waited for it, or
		 * show the new picture on the open one.
		 *
		 * @spec openspec/changes/map-image-from-record/specs/manifest-map-widget/spec.md#requirement-an-image-layer-can-take-its-picture-from-the-record
		 */
		imageLayerKey() {
			if (this.map) {
				this.renderLayers()
			} else if (this.L && !this.imageLayerPending && this.leafletAvailable !== false) {
				this.initMap()
			}
		},

		/**
		 * @spec openspec/changes/map-layer-toggles/specs/map-layer-toggles/spec.md#requirement-a-map-can-offer-layers-to-switch-on-and-off
		 */
		toggleState() {
			if (this.map) {
				this.renderLayers()
			}
		},

		markersKey() {
			if (this.map) {
				this.renderMarkers()
			}
		},

		// A filter on the record's id or fields: another record, other markers.
		filterKey() {
			if (this.map) {
				this.renderMarkers()
			}
		},

		// Re-plot when the centre moves, but only while the centre pin is on —
		// otherwise the centre is an initial-view concern, not a marker one.
		'cfg.center': {
			handler() {
				if (this.map && this.cfg.markers && this.cfg.markers.centerMarker) {
					this.renderMarkers()
				}
			},
		},
	},

	async mounted() {
		this.refreshEvent = typeof this.content?.refreshOn === 'string' ? this.content.refreshOn : ''
		if (this.refreshEvent !== '') {
			subscribe(this.refreshEvent, this.onRefreshEvent)
		}
		try {
			// Leaflet is loaded as a runtime dep. Default-export the namespace.
			const mod = await import('leaflet')
			this.L = mod.default || mod
		} catch (err) {
			// Fallback when Leaflet can't load (test envs, CSP-blocked CDNs).
			// Surface the fallback slot rather than blanking the page.
			// eslint-disable-next-line no-console
			console.warn('[CnMapWidget] Leaflet unavailable', err)
			this.leafletAvailable = false
			this.loading = false
			return
		}
		// The first load settles once the first marker read answered (markers,
		// none or failed). A picture from the record waits for the record (see
		// `imageLayerKey`), which the host loads: the frame is this map's content.
		try {
			if (!this.imageLayerPending) {
				this.initMap()
				await this._firstMarkers
			}
		} finally {
			this.loading = false
		}
	},

	beforeUnmount() {
		if (this.refreshEvent) {
			unsubscribe(this.refreshEvent, this.onRefreshEvent)
		}
		clearTimeout(this.boundsTimer)
		clearTimeout(this.resizeTimer)
		if (this.$refs.mapEl) {
			for (const type of VIEW_GESTURE_EVENTS) {
				this.$refs.mapEl.removeEventListener(type, this.onViewGesture, { capture: true })
			}
		}
		if (this.resizeObserver) {
			this.resizeObserver.disconnect()
			this.resizeObserver = null
		}
		if (this.map) {
			this.map.remove()
			this.map = null
		}
	},

	methods: {
		/**
		 * Switch a toggled layer on or off.
		 *
		 * @param {string} id The toggle id.
		 * @param {boolean} on Whether it is now on.
		 * @spec openspec/changes/map-layer-toggles/specs/map-layer-toggles/spec.md#requirement-a-map-can-offer-layers-to-switch-on-and-off
		 */
		setLayerToggle(id, on) {
			this.toggleState = { ...this.toggleState, [id]: on === true }
		},

		/**
		 * Mount the Leaflet map instance, attach event handlers, and
		 * render the initial layer + marker set.
		 *
		 * @spec openspec/changes/archive/2026-12-05-widget-placeholder-shape/specs/widget-renderer/spec.md#requirement-the-renderer-reports-its-first-load
		 */
		initMap() {
			const L = this.L
			const image = this.imageLayer
			// A picture is not the earth: flat pixel coordinates, (0, 0) at the
			// top left, and a view that cannot be dragged far off the picture.
			const mapOptions = image
				? {
						crs: L.CRS && L.CRS.Simple,
						center: [-image.height / 2, image.width / 2],
						zoom: 0,
						minZoom: -5,
						maxZoom: 2,
						zoomSnap: 0.25,
						maxBounds: paddedImageBounds(image.width, image.height),
						maxBoundsViscosity: 1,
						zoomControl: !this.isBoardLook,
						attributionControl: true,
					}
				: {
						center: this.cfg.center,
						zoom: this.cfg.zoom,
						zoomControl: this.zoomControl && !this.isBoardLook,
						attributionControl: true,
					}
			this.map = L.map(this.$refs.mapEl, mapOptions)

			// Capture, because Leaflet stops propagation on its own handles.
			if (this.$refs.mapEl) {
				for (const type of VIEW_GESTURE_EVENTS) {
					this.$refs.mapEl.addEventListener(type, this.onViewGesture, { capture: true, passive: true })
				}
			}

			this.map.on('moveend', this.onViewSettled)
			this.map.on('zoomend', this.onViewSettled)

			this.map.on('click', (e) => {
				/**
				 * Map background click event. Fired when the user clicks the map outside any marker.
				 *
				 * @event click
				 * @type {{lat: number, lng: number}|{x: number, y: number}} `{ lat, lng }` on a geographic map, `{ x, y }` in the picture's whole pixels on an image map.
				 */
				this.$emit('click', this.imageLayer ? fromImagePoint(e.latlng, this.imageLayer) : { lat: e.latlng.lat, lng: e.latlng.lng })
			})

			this.map.on('moveend', () => {
				clearTimeout(this.boundsTimer)
				this.boundsTimer = setTimeout(() => {
					if (!this.map) {
						return
					}
					const b = this.map.getBounds()
					/**
					 * Viewport bounds change event. Fired (debounced) after pan / zoom settles.
					 *
					 * @event bounds-change
					 * @type {{north: number, south: number, east: number, west: number, zoom: number}}
					 */
					this.$emit('bounds-change', {
						north: b.getNorth(),
						south: b.getSouth(),
						east: b.getEast(),
						west: b.getWest(),
						zoom: this.map.getZoom(),
					})
				}, 100)
			})

			// Geolocation is best-effort — a denied permission or an insecure origin
			// must not break the map, so just warn.
			this.map.on('locationerror', (e) => {
				// eslint-disable-next-line no-console
				console.warn('[CnMapWidget] Geolocation unavailable', e && e.message)
			})

			this.renderLayers()
			const markers = this.renderMarkers()
			// The first marker read is what the first load waits for (`mounted`).
			this._firstMarkers = this._firstMarkers || markers
			this.addControls()

			// The container may grow (fill-height layouts) or start hidden behind a
			// view toggle. Re-flow whenever its box actually changes — otherwise
			// Leaflet keeps the stale size it measured at mount and the tiles and
			// markers land in the wrong place.
			if (typeof ResizeObserver !== 'undefined' && this.$refs.mapEl) {
				this.resizeObserver = new ResizeObserver(() => {
					clearTimeout(this.resizeTimer)
					this.resizeTimer = setTimeout(() => {
						this.refreshMapSize()
					}, 100)
				})
				this.resizeObserver.observe(this.$refs.mapEl)
			}

			/**
			 * Map ready event. Fired once after Leaflet has loaded and the map is mounted.
			 *
			 * @event map-ready
			 * @type {{map: object}}
			 */
			this.$emit('map-ready', { map: this.map })

			// Re-flow size if the container was hidden when first mounted.
			this.$nextTick(() => {
				this.refreshMapSize()
			})
		},

		/**
		 * Mount the configured `layers[]` onto the Leaflet map. Each entry
		 * dispatches by `type` to a Leaflet factory; unknown types warn and
		 * skip. `geojson` may supply inline `data` to skip the fetch.
		 *
		 * @spec openspec/changes/map-layer-toggles/specs/map-layer-toggles/spec.md#requirement-a-map-can-offer-layers-to-switch-on-and-off
		 */
		renderLayers() {
			const L = this.L
			if (!this.map || !L) {
				return
			}

			// Tear down old layers
			for (const layer of this.layerInstances) {
				this.map.removeLayer(layer)
			}
			this.layerInstances = []
			if (this.layersControl) {
				this.map.removeControl(this.layersControl)
				this.layersControl = null
			}

			const image = this.imageLayer
			if (image) {
				this.renderImageLayer(image)
				return
			}

			this.renderBasemaps()

			for (const def of this.mountedLayers) {
				if (!def || typeof def !== 'object') {
					continue
				}
				if (def.type === 'image') {
					// Unusable image layer (no safe url, or no width/height).
					// eslint-disable-next-line no-console
					console.warn('[CnMapWidget] Image layer needs a url, width and height; skipping.')
					continue
				}
				if (!ALLOWED_LAYER_TYPES.includes(def.type)) {
					// eslint-disable-next-line no-console
					console.warn(`[CnMapWidget] Unknown layer type "${def.type}", skipping.`)
					continue
				}

				const opts = { ...(def.options || {}) }
				if (def.attribution && !opts.attribution) {
					opts.attribution = def.attribution
				}

				let instance = null
				if (def.type === 'tile') {
					if (typeof def.url !== 'string' || def.url.length === 0) {
						continue
					}
					instance = L.tileLayer(def.url, withTileDefaults(opts))
				} else if (def.type === 'wms') {
					if (typeof def.url !== 'string' || def.url.length === 0) {
						continue
					}
					instance = L.tileLayer.wms(def.url, withTileDefaults(opts))
				} else if (def.type === 'wfs') {
					if (typeof def.url !== 'string' || def.url.length === 0) {
						continue
					}
					this.fetchAndAddGeoJson(def.url, opts)
					continue
				} else if (def.type === 'geojson') {
					if (def.data && typeof def.data === 'object') {
						instance = L.geoJSON(def.data, opts)
					} else if (typeof def.url === 'string' && def.url.length > 0) {
						this.fetchAndAddGeoJson(def.url, opts)
						continue
					}
				}

				if (instance) {
					instance.addTo(this.map)
					this.layerInstances.push(instance)
				}
			}
		},

		/**
		 * Show the picture: an image overlay on the flat bounds, fitted on open.
		 * Any other layer beside it is skipped with a warning (one picture per map).
		 *
		 * @param {{url: string, width: number, height: number}} image The image layer.
		 */
		renderImageLayer(image) {
			const L = this.L
			for (const def of this.cfg.layers) {
				if (def && typeof def === 'object' && def.type !== 'image') {
					// eslint-disable-next-line no-console
					console.warn(`[CnMapWidget] Layer type "${def.type}" is skipped on an image map.`)
				}
			}
			const bounds = imageBounds(image.width, image.height)
			const overlay = L.imageOverlay(image.url, bounds)
			overlay.addTo(this.map)
			this.layerInstances.push(overlay)
			this.map.fitBounds(bounds)
			// The whole picture is the furthest out; four times native size the furthest in.
			if (typeof this.map.getBoundsZoom === 'function') {
				const fit = this.map.getBoundsZoom(bounds)
				if (Number.isFinite(fit)) {
					if (typeof this.map.setMinZoom === 'function') {
						this.map.setMinZoom(fit)
					}
					if (typeof this.map.setMaxZoom === 'function') {
						this.map.setMaxZoom(Math.max(2, fit))
					}
				}
			}
		},

		/**
		 * Fetch a GeoJSON-shaped resource and add it to the map. Used by
		 * the WFS branch and the geojson-from-url branch.
		 *
		 * @param {string} url Endpoint that returns GeoJSON.
		 * @param {object} opts Leaflet `geoJSON` options.
		 */
		fetchAndAddGeoJson(url, opts) {
			const L = this.L
			fetch(prefixUrl(url))
				.then((r) => r.json())
				.then((json) => {
					if (!this.map) {
						return
					}
					const layer = L.geoJSON(json, opts)
					layer.addTo(this.map)
					this.layerInstances.push(layer)
				})
				.catch((err) => {
					// eslint-disable-next-line no-console
					console.warn('[CnMapWidget] Failed to load layer', url, err)
				})
		},

		/**
		 * The non-empty `markers.popupField` values of the features, in order.
		 *
		 * @param {Array|null} features The features.
		 * @return {string[]}
		 */
		labelsOf(features) {
			const field = this.cfg.markers && this.cfg.markers.popupField
			if (!field || !Array.isArray(features)) {
				return []
			}
			return features
				.map((feature) => (feature && feature.properties ? feature.properties[field] : null))
				.filter((label) => typeof label === 'string' && label.trim() !== '')
				.map((label) => label.trim())
		},

		/**
		 * Mount the configured `markers` onto the Leaflet map. Reads from
		 * `features[]` (inline) OR `dataSource.url` (HTTP fetch). When
		 * `clusteringEnabled`, lazy-loads `leaflet.markercluster` and
		 * groups markers under a single cluster layer.
		 */
		async renderMarkers() {
			const L = this.L
			if (!this.map || !L || !this.cfg.markers) {
				return
			}

			// Tear down previous marker layer
			if (this.markerLayer) {
				this.map.removeLayer(this.markerLayer)
				this.markerLayer = null
			}
			if (this.clusterGroup) {
				this.map.removeLayer(this.clusterGroup)
				this.clusterGroup = null
			}

			if (!this.imageLayer) {
				this.unplottedCount = 0
			}
			this.markersFailed = false
			const features = await this.collectFeatures()
			this.markerCount = Array.isArray(features) ? features.length : 0
			this.markerLabels = this.labelsOf(features)
			this.markersLoaded = true
			if (!features || features.length === 0) {
				return
			}

			const layer = L.geoJSON({ type: 'FeatureCollection', features }, {
				pointToLayer: (feature, latlng) => {
					const color = (feature.properties && feature.properties.markerColor)
						|| (this.cfg.markers && this.cfg.markers.iconColor)
						|| 'var(--color-primary-element, #2196F3)'
					// A numbered pin, the number the list beside the map shows for the
					// same row (an index map with `mapConfig.list`); the active row's
					// pin draws darker.
					const number = feature.properties && Number(feature.properties.markerNumber)
					if (Number.isInteger(number) && number > 0) {
						const active = feature.properties.markerActive === true
						// A colour of the row's own (`markerColor`) fills the pin, except
						// the active one, which keeps the active colour.
						const fill = feature.properties.markerColor
						const style = !active && typeof fill === 'string' && /^[#a-zA-Z0-9(),.%\s_-]+$/.test(fill)
							? ` class="cn-map-widget__pin-fill" style="background:${fill}"`
							: ''
						return L.marker(latlng, {
							icon: L.divIcon({
								className: active ? 'cn-map-widget__pin cn-map-widget__pin--active' : 'cn-map-widget__pin',
								html: `<span${style}>${number}</span>`,
								iconSize: [26, 26],
								iconAnchor: [13, 13],
							}),
						})
					}
					if (this.cfg.markers && this.cfg.markers.iconUrl) {
						return L.marker(latlng, {
							icon: L.icon({ iconUrl: this.cfg.markers.iconUrl, iconSize: [25, 41], iconAnchor: [12, 41] }),
						})
					}
					return L.circleMarker(latlng, {
						radius: 8,
						fillColor: color,
						color: '#fff',
						weight: 2,
						opacity: 1,
						fillOpacity: 0.85,
					})
				},
				onEachFeature: (feature, lyr) => {
					const popupField = this.cfg.markers && this.cfg.markers.popupField
					const popupHtml = popupField && feature.properties ? feature.properties[popupField] : null
					if (popupHtml) {
						// Security: marker data may come from an external URL
						// (markers.dataSource.url) or arbitrary GeoJSON feature
						// properties (often an OR-backed data source). Leaflet's
						// bindPopup renders its string argument as HTML (innerHTML),
						// so sanitize with the shared strict config (C1) before
						// injecting — a `<script>` / `onerror=` payload cannot
						// execute in the Nextcloud origin.
						const safeHtml = DOMPurify.sanitize(String(popupHtml), SAFE_MARKDOWN_DOMPURIFY_CONFIG)
						lyr.bindPopup(safeHtml)
					}

					// Hover tooltip: a marker with no label is a mystery dot. Name it
					// with the object's own display name — the backend already derives
					// one and publishes it as `@self.name`, so a Cow (`name`), a Barn
					// (`title`), and a Case (`reference`) all read correctly without the
					// widget knowing the schema. bindTooltip also renders HTML, so
					// sanitize the same way bindPopup does.
					const label = objectDisplayName(feature.properties || {})
					if (label !== '') {
						const safeLabel = DOMPurify.sanitize(label, SAFE_MARKDOWN_DOMPURIFY_CONFIG)
						lyr.bindTooltip(safeLabel, { direction: 'top' })
					}
					lyr.on('click', (e) => {
						/**
						 * Marker click event. Fired when a marker is clicked.
						 *
						 * @event marker-click
						 * @type {{feature: object, latlng: object}}
						 */
						this.$emit('marker-click', { feature, latlng: e.latlng })
						this.openFeatureDetail(feature)
					})
				},
			})

			if (this.clusteringEnabled) {
				try {
					// TWO THINGS HAVE TO BE TRUE BEFORE THIS PLUGIN CAN RUN, AND
					// NEITHER OF THEM WAS.
					//
					// 1. The import has to reach a file. This line used to carry a
					//    `webpackIgnore: true` magic comment, on the stated
					//    reasoning that it stopped a downstream bundler resolving
					//    the specifier against
					//    `node_modules/@conduction/nextcloud-vue/dist/` and failing
					//    with "Module not found". That reasoning does not hold, and
					//    the marker is what broke it. `webpackIgnore` does not mean
					//    "skip the resolution"; it means "leave this import for the
					//    BROWSER", and a browser on a Nextcloud page cannot resolve
					//    a module specifier. Rollup had already rewritten the
					//    specifier in the published ESM build to
					//    `../../node_modules/leaflet.markercluster/dist/
					//    leaflet.markercluster-src.js` and emitted that file inside
					//    the package, so every consumer requested
					//    `node_modules/leaflet.markercluster/...` off the page URL
					//    and got a 404. Clustering has never run in any app.
					//    Without the marker, webpack resolves the relative path
					//    against the file the package actually ships and emits it
					//    as a lazy chunk, so the import stays lazy and clustering
					//    costs nothing to a consumer that does not ask for it.
					//
					// 2. The plugin has to find Leaflet. leaflet.markercluster is a
					//    CLASSIC Leaflet plugin: it exports nothing and instead
					//    writes `L.MarkerClusterGroup` onto the GLOBAL `L`. This
					//    widget imports Leaflet as an ES module and keeps it on
					//    `this.L`, so there was no global for the plugin to attach
					//    to, and even a plugin that loaded would have left
					//    `L.markerClusterGroup` undefined. Publishing our own
					//    instance on `window.L` first is what makes the plugin
					//    augment the same object this component then reads.
					//
					// An existing `window.L` is left alone: if the page already has
					// Leaflet, the plugin must extend THAT one, and overwriting it
					// would break whatever put it there.
					if (typeof window !== 'undefined' && !window.L) {
						window.L = L
					}
					await import('leaflet.markercluster')
					if (typeof L.markerClusterGroup === 'function') {
						this.clusterGroup = L.markerClusterGroup()
						this.clusterGroup.addLayer(layer)
						this.clusterGroup.addTo(this.map)
					} else {
						layer.addTo(this.map)
						this.markerLayer = layer
					}
				} catch (err) {
					// eslint-disable-next-line no-console
					console.warn('[CnMapWidget] Cluster plugin unavailable', err)
					layer.addTo(this.map)
					this.markerLayer = layer
				}
			} else {
				layer.addTo(this.map)
				this.markerLayer = layer
			}

			// Not once per render: a consumer that reloads its markers (a filter,
			// a poll, a save) re-renders them, and fitting again threw away
			// whatever the user had panned or zoomed to. Their framing wins from
			// the moment they touch the map; the Fit all markers control brings
			// this one back on request.
			if (this.cfg.autoFit && !this.userFramedView && !this.imageLayer) {
				// Wait a tick so the container has its final box — fill-height layouts
				// and the hidden→visible view toggle both settle after render.
				// fitToMarkers() then measures before it fits.
				this.$nextTick(() => this.fitToMarkers())
			}
		},

		/**
		 * Mount the switchable base maps and, when more than one is configured, a
		 * Leaflet layer switcher. Falls back to a single OpenStreetMap base map when
		 * the consumer supplied neither `basemaps` nor a `tile` entry in `layers`, so
		 * a map is never left with a blank background.
		 */
		renderBasemaps() {
			const L = this.L
			if (!this.map || !L || typeof L.tileLayer !== 'function') {
				return
			}

			const basemaps = (this.cfg.basemaps || []).filter((b) => b && typeof b.url === 'string' && b.url.length > 0)
			if (basemaps.length === 0) {
				// No explicit basemaps. Unless the consumer draws its own background
				// via a `tile`/`wms` entry in `layers`, add a single OpenStreetMap
				// base map so the map is never left blank (see DEFAULT_BASEMAP).
				const hasTileLayer = (this.cfg.layers || []).some((l) => l
					&& (l.type === 'tile' || l.type === 'wms')
					&& typeof l.url === 'string' && l.url.length > 0)
				if (!hasTileLayer) {
					const fallback = L.tileLayer(DEFAULT_BASEMAP.url, withTileDefaults({ ...DEFAULT_BASEMAP.options }))
					fallback.addTo(this.map)
					this.layerInstances.push(fallback)
				}
				return
			}

			const baseLayers = {}
			basemaps.forEach((bm, index) => {
				const opts = { ...(bm.options || {}) }
				if (bm.attribution && !opts.attribution) {
					opts.attribution = bm.attribution
				}
				const instance = L.tileLayer(bm.url, withTileDefaults(opts))
				baseLayers[bm.name || `${index + 1}`] = instance
				// Only the first base map is live on load; the switcher swaps in the rest.
				if (index === 0) {
					instance.addTo(this.map)
				}
				this.layerInstances.push(instance)
			})

			if (Object.keys(baseLayers).length > 1 && L.control && typeof L.control.layers === 'function') {
				// The board look keeps the top right for its control column.
				this.layersControl = L.control.layers(baseLayers, {}, { position: this.isBoardLook ? 'topleft' : 'topright' })
				this.layersControl.addTo(this.map)
				this.labelLayersToggle()
			}
		},

		/**
		 * Name the base-map switch in the user's language: Leaflet titles its
		 * toggle "Layers" and gives it no accessible name of its own. In the
		 * board look the toggle also carries the layers icon as an svg.
		 *
		 * @spec openspec/changes/board-map-layers-button/specs/board-map-layers-button/spec.md#requirement-the-base-map-switch-is-a-named-board-button
		 */
		labelLayersToggle() {
			const container = this.layersControl && typeof this.layersControl.getContainer === 'function'
				? this.layersControl.getContainer()
				: null
			const toggle = container ? container.querySelector('.leaflet-control-layers-toggle') : null
			if (!toggle) {
				return
			}
			const label = t('nextcloud-vue', 'Map layers')
			toggle.setAttribute('title', label)
			toggle.setAttribute('aria-label', label)
			// The board look draws the toggle as its edged map button around the
			// layers icon, in place of Leaflet's bitmap.
			if (this.isBoardLook) {
				toggle.style.backgroundImage = 'none'
				toggle.innerHTML = controlIcon(ICON_LAYERS)
			}
		},

		/**
		 * Mount the custom control bar (fit-all / locate / fullscreen). Leaflet's own
		 * zoom + attribution controls are enabled separately in `initMap`; in the
		 * board look the zoom buttons lead this bar instead, in the top right.
		 */
		addControls() {
			const L = this.L
			// L.Control is absent from lightweight Leaflet stubs (tests); the map is
			// still perfectly usable without the extra bar, so degrade quietly.
			if (!this.map || !L || !L.Control || typeof L.Control.extend !== 'function') {
				return
			}

			const buttons = []
			const board = this.isBoardLook
			if (board && (this.imageLayer || this.zoomControl)) {
				buttons.push({ key: 'zoom-in', title: t('nextcloud-vue', 'Zoom in'), icon: ICON_ZOOM_IN, onClick: () => this.map.zoomIn() })
				buttons.push({ key: 'zoom-out', title: t('nextcloud-vue', 'Zoom out'), icon: ICON_ZOOM_OUT, onClick: () => this.map.zoomOut() })
			}
			if (this.fitControl) {
				buttons.push({ key: 'fit', title: t('nextcloud-vue', 'Fit all markers'), icon: board ? ICON_CROSSHAIRS : ICON_FIT, onClick: () => this.fitToMarkers() })
			}
			if (this.locateControl) {
				buttons.push({ key: 'locate', title: t('nextcloud-vue', 'Show my location'), icon: ICON_LOCATE, onClick: () => this.locateMe() })
			}
			if (this.fullscreenControl) {
				buttons.push({ key: 'fullscreen', title: t('nextcloud-vue', 'Toggle fullscreen'), icon: ICON_FULLSCREEN, onClick: () => this.toggleFullscreen() })
			}
			if (buttons.length === 0) {
				return
			}

			// `onAdd()` below is invoked by Leaflet with `this` bound to the
			// L.Control instance, so the component has to be captured here to
			// stash the fullscreen button ref on it.
			// eslint-disable-next-line @typescript-eslint/no-this-alias
			const self = this
			const ControlBar = L.Control.extend({
				onAdd() {
					const bar = L.DomUtil.create('div', 'leaflet-bar cn-map-widget__controls')
					for (const button of buttons) {
						const anchor = L.DomUtil.create('a', `cn-map-widget__control cn-map-widget__control--${button.key}`, bar)
						anchor.href = '#'
						anchor.title = button.title
						anchor.setAttribute('role', 'button')
						anchor.setAttribute('aria-label', button.title)
						anchor.innerHTML = controlIcon(button.icon)
						if (button.key === 'fullscreen') {
							self.fullscreenButton = anchor
						}
						L.DomEvent.on(anchor, 'click', L.DomEvent.stop).on(anchor, 'click', button.onClick)
					}
					// Keep clicks / wheel on the bar from panning or zooming the map.
					L.DomEvent.disableClickPropagation(bar)
					L.DomEvent.disableScrollPropagation(bar)
					return bar
				},
			})

			this.controlBar = new ControlBar({ position: board ? 'topright' : 'topleft' })
			this.controlBar.addTo(this.map)
		},

		/**
		 * Arm the hand-over: the next view change the map reports is the user's.
		 */
		onViewGesture() {
			this.pendingViewGesture = true
		},

		/**
		 * Commit an armed gesture once the view has actually moved — and only
		 * then, so a gesture that framed nothing cannot disable `autoFit`.
		 */
		onViewSettled() {
			if (this.pendingViewGesture) {
				this.pendingViewGesture = false
				this.userFramedView = true
			}
		},

		/**
		 * Re-measure the container. Also drops an armed gesture: a size change is
		 * ours, so the `moveend` it may fire is not the user framing the view.
		 */
		refreshMapSize() {
			if (!this.map || typeof this.map.invalidateSize !== 'function') {
				return
			}
			this.pendingViewGesture = false
			this.map.invalidateSize()
		},

		/**
		 * Re-centre and re-zoom so every marker is back in view — the same frame
		 * `autoFit` lands on at load. Public: consumers MAY call it through `$refs`.
		 */
		fitToMarkers() {
			if (!this.map) {
				return
			}
			if (this.imageLayer) {
				// On a picture, "fit" is the whole picture.
				this.refreshMapSize()
				this.map.fitBounds(imageBounds(this.imageLayer.width, this.imageLayer.height))
				return
			}
			const target = this.clusterGroup || this.markerLayer
			if (!target) {
				return
			}
			try {
				const bounds = target.getBounds()
				if (!bounds || !bounds.isValid()) {
					return
				}
				// Measure first — a stale container size yields a wrong fit.
				this.refreshMapSize()
				this.map.fitBounds(bounds, { padding: [50, 50] })
			} catch {
				// ignore — empty layer set means no bounds to fit
			}
		},

		/**
		 * Centre the map on the visitor's own position. Failures (denied permission,
		 * insecure origin) surface via the `locationerror` handler in `initMap`.
		 */
		locateMe() {
			if (!this.map || typeof this.map.locate !== 'function') {
				return
			}
			this.map.locate({ setView: true, maxZoom: 16 })
		},

		/**
		 * Toggle the CSS fullscreen overlay and re-flow Leaflet into the new box.
		 */
		toggleFullscreen() {
			this.isFullscreen = !this.isFullscreen
			if (this.fullscreenButton) {
				this.fullscreenButton.innerHTML = controlIcon(this.isFullscreen ? ICON_FULLSCREEN_EXIT : ICON_FULLSCREEN)
			}
			this.$nextTick(() => {
				this.refreshMapSize()
			})
		},

		/**
		 * A data source's `filter` with its `@objectId` / `@object.<field>`
		 * tokens resolved against the page's record.
		 *
		 * @param {{filter?: object}} ds The data source.
		 * @return {object} The query parameters.
		 * @spec openspec/changes/dq-abstract-record-widgets/specs/record-widgets/spec.md#requirement-a-map-can-plot-the-objects-that-point-at-a-record
		 */
		sourceFilter(ds) {
			if (!ds || !ds.filter || typeof ds.filter !== 'object') {
				return {}
			}
			return resolveFilterTokens(ds.filter, this.filterContext)
		},

		/**
		 * The `content.refreshOn` event fired: read the markers again. With
		 * `content.refreshMatch` only when the payload's field names this record.
		 *
		 * @param {object} payload The event payload.
		 * @return {void}
		 * @spec openspec/changes/dq-abstract-record-widgets/specs/record-widgets/spec.md#requirement-a-map-can-plot-the-objects-that-point-at-a-record
		 */
		onRefreshEvent(payload) {
			const match = this.content && typeof this.content.refreshMatch === 'string' ? this.content.refreshMatch : ''
			if (match !== '' && String(payload?.[match] ?? '') !== String(this.objectId ?? '')) {
				return
			}
			if (this.map) {
				this.renderMarkers()
			}
		},

		/**
		 * Resolve the features set for the current `markers` config.
		 *
		 * Returns the inline `features[]` when set; otherwise fetches
		 * `dataSource.url` and converts the response into GeoJSON
		 * features. The response MAY be either a GeoJSON
		 * FeatureCollection OR an array of flat rows (in which case
		 * `latField`, `lngField`, `popupField` drive the conversion).
		 *
		 * `dataSource.{register, schema}` plots the objects of an OpenRegister
		 * register/schema (see fetchRegisterFeatures).
		 *
		 * @return {Promise<Array<object>>} GeoJSON Feature array.
		 */
		async collectFeatures() {
			if (!this.cfg.markers) {
				return []
			}
			if (this.imageLayer) {
				return this.imageFeatures(await this.collectSourceRows())
			}
			let features = await this.collectSourceFeatures()
			// Optional pin at the configured centre, plotted alongside the object
			// markers (`markers.centerMarker`). Spread into a new array so an inline
			// `features[]` prop is never mutated.
			if (this.cfg.markers.centerMarker) {
				const centre = this.centreMarkerFeature()
				if (centre) {
					features = [...features, centre]
				}
			}
			return features
		},

		/**
		 * The rows behind an image map's markers: inline features' properties, a
		 * fetched `dataSource.url` (rows, or a FeatureCollection's properties) or an
		 * OpenRegister `dataSource.{register, schema}`.
		 *
		 * @return {Promise<Array<object>>} The rows.
		 */
		async collectSourceRows() {
			const m = this.cfg.markers
			const fromFeatures = (list) => (Array.isArray(list) ? list.map((f) => (f && f.properties ? f.properties : f)) : [])
			if (Array.isArray(m.features)) {
				return fromFeatures(m.features)
			}
			const ds = m.dataSource
			if (!ds) {
				return []
			}
			try {
				if (typeof ds.url === 'string' && ds.url.length > 0) {
					const json = await (await fetch(prefixUrl(ds.url))).json()
					return Array.isArray(json) ? json : fromFeatures(json && json.features)
				}
				if (ds.register && ds.schema) {
					const [{ default: axios }, { generateUrl }] = await Promise.all([import('@nextcloud/axios'), import('@nextcloud/router')])
					const url = generateUrl('/apps/openregister/api/objects/{register}/{schema}', { register: ds.register, schema: ds.schema })
					const res = await axios.get(url, { params: { ...this.sourceFilter(ds), _limit: ds.limit || 500 } })
					return (res && res.data && res.data.results) || []
				}
			} catch (err) {
				this.markersFailed = true
				// eslint-disable-next-line no-console
				console.warn('[CnMapWidget] Failed to load markers', ds, err)
			}
			return []
		},

		/**
		 * Place rows on the picture by `xField` / `yField` (default `x` / `y`).
		 * A row without both numbers is not plotted and is counted in the note.
		 *
		 * @param {Array<object>} rows The rows.
		 * @return {Array<object>} GeoJSON Point features in the flat coordinates.
		 */
		imageFeatures(rows) {
			const xField = (this.cfg.markers && this.cfg.markers.xField) || 'x'
			const yField = (this.cfg.markers && this.cfg.markers.yField) || 'y'
			const features = []
			let skipped = 0
			for (const row of rows) {
				if (!hasImagePosition(row, xField, yField)) {
					skipped += 1
					continue
				}
				const point = toImagePoint(row[xField], row[yField])
				features.push({
					type: 'Feature',
					geometry: { type: 'Point', coordinates: [point.lng, point.lat] },
					properties: { ...row },
				})
			}
			this.unplottedCount = skipped
			return features
		},

		/**
		 * Resolve the marker features from the configured source only —
		 * inline `features[]`, a fetched `dataSource.url`, or an OpenRegister
		 * `dataSource.{register, schema}`. The optional centre pin is layered on
		 * by collectFeatures().
		 *
		 * @return {Promise<Array<object>>} GeoJSON Feature array.
		 */
		async collectSourceFeatures() {
			if (Array.isArray(this.cfg.markers.features)) {
				return this.cfg.markers.features
			}
			const ds = this.cfg.markers.dataSource
			if (!ds) {
				return []
			}
			if (typeof ds.url === 'string' && ds.url.length > 0) {
				try {
					const response = await fetch(prefixUrl(ds.url))
					const json = await response.json()
					return this.normaliseFeatures(json)
				} catch (err) {
					this.markersFailed = true
					// eslint-disable-next-line no-console
					console.warn('[CnMapWidget] Failed to fetch markers', ds.url, err)
					return []
				}
			}
			if (ds.register && ds.schema) {
				return await this.fetchRegisterFeatures(ds)
			}
			return []
		},

		/**
		 * Build a GeoJSON point Feature at the resolved centre, or null when the
		 * centre is not a valid `[lat, lng]` pair. GeoJSON coordinates are
		 * `[lng, lat]`, the reverse of the `center` prop's order.
		 *
		 * @return {object|null} the centre Feature, or null.
		 */
		centreMarkerFeature() {
			const c = this.cfg.center
			if (!Array.isArray(c) || c.length !== 2 || !c.every((n) => Number.isFinite(n))) {
				return null
			}
			return {
				type: 'Feature',
				geometry: { type: 'Point', coordinates: [c[1], c[0]] },
				properties: {},
			}
		},

		/**
		 * Plot the objects of an OpenRegister register/schema.
		 *
		 * Each object's location comes from `@self.geo` (where CnObjectGeoWidget writes
		 * it), falling back to plain `latField` / `lngField` properties so a schema that
		 * models coordinates itself still plots. Objects with no usable location are
		 * skipped rather than dropped at (0, 0) — an invisible wrong marker is worse
		 * than an absent one.
		 *
		 * A `spatialFilter` narrows the objects to an area (see spatialFilter.js).
		 *
		 * @param {{register: string, schema: string, limit?: number, spatialFilter?: object}} ds The data source.
		 * @return {Promise<Array<object>>} GeoJSON Feature array.
		 * @spec openspec/changes/map-spatial-filter-and-detail-link/specs/map-spatial-filter-and-detail-link/spec.md#requirement-a-map-can-narrow-its-objects-to-an-area
		 */
		async fetchRegisterFeatures(ds) {
			try {
				const [{ default: axios }, { generateUrl }] = await Promise.all([
					import('@nextcloud/axios'),
					import('@nextcloud/router'),
				])
				const url = generateUrl(
					'/apps/openregister/api/objects/{register}/{schema}',
					{ register: ds.register, schema: ds.schema },
				)
				const params = { ...this.sourceFilter(ds), _limit: ds.limit || 500 }
				const spatial = spatialFilterRequest(ds.spatialFilter, this.cfg.markers && this.cfg.markers.geoProperty)
				const res = spatial && spatial.body
					? await axios.post(url + '/geo-search', spatial.body, { params })
					: await axios.get(url, { params: { ...params, ...(spatial ? spatial.params : {}) } })
				const rows = (res && res.data && res.data.results) || []

				const latField = this.cfg.markers && this.cfg.markers.latField
				const lngField = this.cfg.markers && this.cfg.markers.lngField
				const geoProperty = this.cfg.markers && this.cfg.markers.geoProperty

				// (0, 0) is where an unset pair of numbers lands, not a place.
				return rows
					.map((row) => objectToGeoFeature(row, { geoProperty, latField, lngField }))
					.filter((feature) => feature && !(feature.geometry.type === 'Point'
						&& feature.geometry.coordinates[0] === 0 && feature.geometry.coordinates[1] === 0))
			} catch (err) {
				this.markersFailed = true
				// eslint-disable-next-line no-console
				console.warn('[CnMapWidget] Failed to load objects for the map', ds, err)
				return []
			}
		},

		/**
		 * Open a clicked object's detail address in a new tab, when it has one.
		 *
		 * @param {object} feature The clicked GeoJSON feature.
		 * @return {void}
		 * @spec openspec/changes/map-spatial-filter-and-detail-link/specs/map-spatial-filter-and-detail-link/spec.md#requirement-a-clicked-object-opens-its-detail-page
		 */
		openFeatureDetail(feature) {
			const href = featureDetailUrl(feature, this.cfg.markers && this.cfg.markers.detailLink)
			if (href !== null) {
				window.open(href, '_blank', 'noopener,noreferrer')
			}
		},

		/**
		 * Normalise a fetched payload into a GeoJSON Feature array.
		 * Accepts FeatureCollection, raw Feature[], or flat rows that
		 * declare `latField` / `lngField` (plus optional `popupField`
		 * for popup HTML).
		 *
		 * @param {object|Array} json The fetched payload.
		 * @return {Array<object>} GeoJSON Feature array.
		 */
		normaliseFeatures(json) {
			if (!json) {
				return []
			}
			if (Array.isArray(json.features)) {
				return json.features
			}
			if (Array.isArray(json)) {
				const latField = (this.cfg.markers && this.cfg.markers.latField) || 'lat'
				const lngField = (this.cfg.markers && this.cfg.markers.lngField) || 'lng'
				return json
					.filter((row) => row !== null && row !== undefined && Number.isFinite(row[latField]) && Number.isFinite(row[lngField]))
					.map((row) => ({
						type: 'Feature',
						geometry: { type: 'Point', coordinates: [row[lngField], row[latField]] },
						properties: { ...row },
					}))
			}
			return []
		},
	},
}
</script>

<style scoped>
.cn-map-widget {
	position: relative;
	/* A column, so the Leaflet pane fills the widget whatever decides its
	   height. The host often passes height="100%" inside a parent whose own
	   height is not definite (CnIndexPage's map view), and a percentage height
	   on the pane then resolved to nothing: the widget stood 200px tall with a
	   0px map in it. */
	display: flex;
	flex-direction: column;
	width: 100%;
	min-height: 200px;
}

.cn-map-widget__leaflet {
	flex: 1 1 auto;
	width: 100%;
	height: 100%;
	min-height: 200px;
	/* Leaflet paints its container #ddd, which reads as a white flash before the
	   tiles arrive — and a bright one in a dark theme. */
	background: var(--color-background-dark);
}

/* With a caption the map keeps its own height and the caption sits under it. */
.cn-map-widget__leaflet--captioned {
	min-height: 200px;
}

.cn-map-widget__caption {
	margin: 12px 0 0;
	font-size: 15px;
	line-height: 1.2;
	color: var(--color-main-text);
}

.cn-map-widget__toggles {
	display: flex;
	flex-wrap: wrap;
	gap: 6px 16px;
	margin: 12px 0 0;
	padding: 0;
	border: 0;
	font-size: 14px;
}

.cn-map-widget__toggles-title {
	width: 100%;
	margin-bottom: 2px;
	padding: 0;
	font-weight: 600;
}

.cn-map-widget__toggle {
	display: inline-flex;
	align-items: center;
	gap: 6px;
}

.cn-map-widget__note {
	margin: 4px 0 0;
	font-size: 13px;
	color: var(--color-text-maxcontrast);
}

/* Why the map shows no markers: the card's own text size, on its inset. */
.cn-map-widget__note--status {
	font-size: 14px;
}

.cn-map-widget__note--error {
	color: var(--color-error-text, var(--color-error));
}

.cn-map-widget__fallback {
	display: flex;
	align-items: center;
	justify-content: center;
	height: 100%;
	min-height: 150px;
	color: var(--color-text-maxcontrast);
}

.cn-map-widget__error {
	font-size: 14px;
	margin: 0;
}

.cn-map-widget__legend {
	position: absolute;
	top: 12px;
	right: 12px;
	z-index: 1000;
	background: var(--color-main-background);
	padding: 8px 12px;
	border-radius: var(--border-radius-large, 8px);
	box-shadow: 0 2px 8px rgba(0, 0, 0, .15);
}

/* Fullscreen overlay. A CSS-fixed box rather than the Fullscreen API, so it needs
   no permission prompt; the z-index clears the Nextcloud header. */
.cn-map-widget--fullscreen {
	position: fixed;
	top: 0;
	left: 0;
	width: 100vw;
	height: 100vh;
	z-index: 3000;
}

/* Custom control bar (fit / locate / fullscreen), themed to Nextcloud rather than
   Leaflet's default white-on-grey buttons.
   ::v-deep is required — Leaflet builds the control DOM via L.DomUtil.create, so
   those nodes never receive this SFC's scoped data-v attribute. */
.cn-map-widget ::v-deep .cn-map-widget__control {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 30px;
	height: 30px;
	color: var(--color-main-text);
	background: var(--color-main-background);
}

.cn-map-widget ::v-deep .cn-map-widget__control:hover,
.cn-map-widget ::v-deep .cn-map-widget__control:focus-visible {
	background: var(--color-background-hover);
}
</style>

<style>
/* A numbered pin (`properties.markerNumber`): a 26px primary circle with its
   number in white, the active one darker. Unscoped, because Leaflet creates
   the marker element outside the template. */
.cn-map-widget__pin {
	display: flex;
	align-items: center;
	justify-content: center;
	border: 2px solid var(--color-main-background);
	border-radius: 50%;
	background: var(--color-primary-element);
	color: var(--color-primary-element-text);
	font-size: 13px;
	font-weight: 700;
	box-sizing: border-box;
}

.cn-map-widget__pin-fill {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 100%;
	height: 100%;
	border-radius: 50%;
}

.cn-map-widget__pin--active {
	background: var(--color-primary-element-light-text);
}
</style>
