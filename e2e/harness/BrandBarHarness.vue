<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnBrandBar in a Nextcloud-like header (?brandbar=1, screens-brand-block-top-bar
  task 4): a 50px flex `#header` with Nextcloud's own app menu and user menu as
  nodes the block must leave alone. `&emblem=theme` draws the theme emblem.
-->
<template>
	<div class="brand-bar-harness">
		<header id="header" class="brand-bar-harness__header">
			<nav class="app-menu" data-testid="nc-app-menu">
				Apps
			</nav>
			<div class="header-end" data-testid="nc-user-menu">
				User
			</div>
		</header>
		<CnBrandBar :brand="brand" @unavailable="unavailable = true" />
		<p data-testid="brand-bar-unavailable">
			{{ unavailable ? 'unavailable' : 'mounted' }}
		</p>
	</div>
</template>

<script>
import CnBrandBar from '../../src/components/CnBrandBar/CnBrandBar.vue'

const EMBLEM = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#154273"/></svg>')

export default {
	name: 'BrandBarHarness',
	components: { CnBrandBar },
	data() {
		const theme = typeof window !== 'undefined' && window.location.search.includes('emblem=theme')
		return {
			unavailable: false,
			brand: { emblem: theme ? true : EMBLEM, caption: 'Gemeente Zuiddrecht', name: 'Zaken', alt: 'Zuiddrecht' },
		}
	},
}
</script>

<style>
.brand-bar-harness__header {
	display: flex;
	align-items: center;
	height: 50px;
	background: #154273;
	color: #fff;
	--color-background-plain-text: #fff;
	--nldesign-emblem-url: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10'%3E%3Crect width='10' height='10' fill='%23fff'/%3E%3C/svg%3E");
}

.brand-bar-harness__header .header-end {
	margin-inline-start: auto;
	padding: 0 12px;
}
</style>
