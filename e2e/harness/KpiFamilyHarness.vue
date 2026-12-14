<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2
  -
  - The four "one number" widgets side by side (?kpifamily=1): CnDeltaWidget,
  - CnGaugeWidget, CnStatWidget and CnStatsBlockWidget, each in a 461x272 cell
  - with the dashboard's card-fit padding, as Launchpad draws them at their
  - default 4x4 size (nextcloud-vue#3225). Board look by default (Launchpad's
  - manifest look); `&plain=1` mounts them in the Nextcloud look.
-->
<template>
	<div class="kpi-family" data-testid="kpi-family">
		<div class="kpi-family__cell" data-testid="kpi-family-cell" data-kind="delta">
			<CnDeltaWidget :content="{ label: 'Comparison', sampleValue: 15, samplePrevious: 12 }" preview />
		</div>
		<div class="kpi-family__cell" data-testid="kpi-family-cell" data-kind="gauge">
			<CnGaugeWidget :content="{ label: 'Utilization', sampleValue: 15, sampleTarget: 100 }" preview />
		</div>
		<div class="kpi-family__cell" data-testid="kpi-family-cell" data-kind="stat">
			<CnStatWidget :content="{ label: 'Statistic', sampleValue: 15 }" preview />
		</div>
		<div class="kpi-family__cell" data-testid="kpi-family-cell" data-kind="stats-block">
			<CnStatsBlockWidget title="Statistic card" :dataSource="{ register: 'r', schema: 's' }" />
		</div>
	</div>
</template>

<script>
import CnDeltaWidget from '../../src/components/CnDeltaWidget/CnDeltaWidget.vue'
import CnGaugeWidget from '../../src/components/CnGaugeWidget/CnGaugeWidget.vue'
import CnStatsBlockWidget from '../../src/components/CnStatsBlockWidget/CnStatsBlockWidget.vue'
import CnStatWidget from '../../src/components/CnStatWidget/CnStatWidget.vue'

const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams()

export default {
	name: 'KpiFamilyHarness',

	components: { CnDeltaWidget, CnGaugeWidget, CnStatsBlockWidget, CnStatWidget },

	provide() {
		return { cnLook: params.get('plain') === '1' ? 'nextcloud' : 'board' }
	},
}
</script>

<style scoped>
.kpi-family {
	display: flex;
	flex-direction: column;
	gap: 16px;
	padding: 16px;
	background: var(--color-main-background);
}

.kpi-family__cell {
	display: flex;
	box-sizing: border-box;
	width: 461px;
	height: 272px;
	/* The dashboard's card-fit padding (CnDashboardPage) around a KPI tile. */
	padding: 8px 14px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large, 10px);
	background: var(--color-main-background);
}
</style>
