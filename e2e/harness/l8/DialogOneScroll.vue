<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  A tall CnDialog with a kicker, a tab strip, an inline icon browser and a
  footer (?l8=dialog-one-scroll, `&look=board` for the board look), as the
  launchpad dashboard settings window holds them. The page carries a stand-in
  for thematiq's nldesign button rule (`min-width: max-content`, 8px 16px), the
  rule that widened the icon cells past their columns.
-->
<template>
	<CnDialog
		name="Dashboard settings"
		kicker="My Dashboard"
		size="normal"
		width="wizard"
		data-testid="one-scroll-dialog">
		<template #tabs>
			<ul class="one-scroll__tabs" role="tablist" data-testid="one-scroll-tabs">
				<li v-for="tab in tabs" :key="tab" role="presentation">
					<button type="button" role="tab" :aria-selected="tab === 'Details' ? 'true' : 'false'">
						{{ tab }}
					</button>
				</li>
			</ul>
		</template>
		<div class="one-scroll__body" data-testid="one-scroll-body">
			<NcTextField v-for="field in fields"
				:key="field"
				modelValue=""
				:label="field" />
			<CnIconBrowser v-model="icon" inline label="Icon" />
			<NcTextField v-for="field in fields"
				:key="`after-${field}`"
				modelValue=""
				:label="`${field} (2)`" />
		</div>
		<template #actions>
			<NcButton>Cancel</NcButton>
			<NcButton variant="primary">
				Save
			</NcButton>
		</template>
	</CnDialog>
</template>

<script>
import { NcButton, NcTextField } from '@nextcloud/vue'
import CnDialog from '../../../src/components/CnDialog/CnDialog.vue'
import CnIconBrowser from '../../../src/components/CnIconBrowser/CnIconBrowser.vue'

import '../../../src/css/index.css'

const style = document.createElement('style')
style.textContent = 'button:not(.action-button):not(.cn-look-board *) { padding: 8px 16px; min-width: max-content; white-space: nowrap; }'
document.head.appendChild(style)

const look = new URLSearchParams(window.location.search).get('look') === 'board' ? 'board' : 'nextcloud'

export default {
	name: 'DialogOneScroll',

	components: { CnDialog, CnIconBrowser, NcButton, NcTextField },

	provide: { cnLook: look },

	data() {
		return {
			icon: '',
			tabs: ['Details', 'Languages', 'Sharing', 'Publication', 'Exports', 'Versions'],
			fields: ['Title', 'Description', 'Parent dashboard', 'Web address name', 'Opens in', 'Drill-down levels'],
		}
	},
}
</script>

<style scoped>
.one-scroll__tabs {
	display: flex;
	gap: 8px;
	margin: 0;
	padding: 0;
	list-style: none;
	border-bottom: 1px solid var(--color-border);
}

.one-scroll__body {
	display: flex;
	flex-direction: column;
	gap: 12px;
}
</style>
