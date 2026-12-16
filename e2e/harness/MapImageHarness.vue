<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnMapWidget on an image layer (?mapimage=1): a 400 x 200 picture at `/img/valley.svg`,
  one place at pixel (300, 50) from `/api/places` (the spec answers it), and the
  last `click` payload printed so the spec can read it.
-->
<template>
	<div class="map-image-harness" style="width: 640px">
		<CnMapWidget
			:layers="layers"
			:markers="markers"
			height="400px"
			@click="lastClick = $event" />
		<pre data-testid="map-image-click">{{ lastClick ? JSON.stringify(lastClick) : '' }}</pre>
	</div>
</template>

<script>
import CnMapWidget from '../../src/components/CnMapWidget/CnMapWidget.vue'

// Served by the spec (page.route), so the widget's safe-URL rule applies as in an app.
const PICTURE = '/img/valley.svg'

export default {
	name: 'MapImageHarness',
	components: { CnMapWidget },
	data() {
		return {
			layers: [{ type: 'image', url: PICTURE, width: 400, height: 200 }],
			markers: { dataSource: { url: '/api/places' } },
			lastClick: null,
		}
	},
}
</script>
