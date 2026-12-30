<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnBrandBar in a Nextcloud-like header (?brandbar=1, screens-brand-block-top-bar
  task 4): a 50px flex `#header` with Nextcloud 34's own logo, app menu and
  user menu as nodes the block must leave in place. `&emblem=theme` draws the theme emblem.
-->
<template>
	<div class="brand-bar-harness">
		<header id="header" class="brand-bar-harness__header">
			<!-- Nextcloud 34's own header start (core/templates/layout.user.php, AppMenu.vue): the logo link, then the app menu with the waffle and the current app's icon and name. -->
			<div class="header-start" data-testid="nc-header-start">
				<a id="nextcloud" href="#" data-testid="nc-logo"><span class="logo logo-icon">NC</span></a>
				<nav id="header-start__appmenu">
					<nav class="app-menu" data-testid="nc-app-menu">
						<button type="button" class="app-menu__waffle" data-testid="nc-waffle">
							Apps
						</button>
						<button type="button" class="app-menu__current-app" data-testid="nc-current-app">
							<span class="app-menu__current-app-name">Zaken</span>
						</button>
					</nav>
				</nav>
			</div>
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

.brand-bar-harness__header .header-start {
	display: inline-flex;
	align-items: center;
	flex: 1 0;
}

.brand-bar-harness__header #nextcloud {
	display: flex;
	align-items: center;
	padding: 5px 0 5px 86px;
}

.brand-bar-harness__header .app-menu {
	display: flex;
	align-items: center;
	gap: 8px;
}

.brand-bar-harness__header .header-end {
	margin-inline-start: auto;
	padding: 0 12px;
}
</style>
