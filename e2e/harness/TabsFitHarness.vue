<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  A board-look tab strip with pipelinq's nine organisation tabs (?tabsfit=board),
  in a box as wide as `?w=` (default 820). The spec injects the look's
  stylesheets, as for TabsBoardHarness.vue.
-->
<template>
	<div class="cn-look-board tabs-fit" :style="{ width: width + 'px' }">
		<CnTabs aria-label="Organisation">
			<CnTab v-for="tab in tabs"
				:key="tab.title"
				:title="tab.title"
				:count="tab.count">
				<p class="tabs-fit__panel">
					{{ tab.title }} panel
				</p>
			</CnTab>
		</CnTabs>
	</div>
</template>

<script>
import CnTab from '../../src/components/CnTabs/CnTab.vue'
import CnTabs from '../../src/components/CnTabs/CnTabs.vue'

export default {
	name: 'TabsFitHarness',

	components: { CnTab, CnTabs },

	provide() {
		return { cnLook: 'board' }
	},

	data() {
		const match = typeof window !== 'undefined' ? /[?&]w=(\d+)/.exec(window.location.search) : null
		return {
			width: match ? Number(match[1]) : 820,
			tabs: [
				{ title: 'Overzicht' },
				{ title: 'Vestigingen', count: 3 },
				{ title: 'Functionarissen', count: 4 },
				{ title: 'UBO\'s', count: 2 },
				{ title: 'Zaken', count: 5 },
				{ title: 'Contactmomenten', count: 12 },
				{ title: 'Contactpersonen', count: 3 },
				{ title: 'Bestanden' },
				{ title: 'Historie' },
			],
		}
	},
}
</script>

<style scoped>
.tabs-fit {
	padding: 24px;
	background: var(--color-main-background);
	box-sizing: border-box;
}
</style>
