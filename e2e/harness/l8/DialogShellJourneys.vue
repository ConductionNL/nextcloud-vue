<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  The dialog shell's browser journeys (?l8=dialog-shell-journeys, `&look=board`
  for the board look): a widget dialog with the dashboard's name as kicker, a
  long body and the built-in Cancel and Save, and a danger confirm that deletes
  a dashboard. Each opens from its own trigger button, so the focus can return.
-->
<template>
	<div class="dialog-shell-journeys">
		<button type="button" data-testid="open-widget-dialog" @click="widgetOpen = true">
			Configure widget
		</button>
		<button type="button" data-testid="open-delete-dialog" @click="deleteOpen = true">
			Delete dashboard
		</button>

		<CnDialog v-if="widgetOpen"
			name="Configure widget"
			kicker="My Dashboard"
			showClose
			primaryLabel="Save"
			data-testid="widget-dialog"
			@close="widgetOpen = false"
			@primary="widgetOpen = false"
			@closing="widgetOpen = false">
			<div class="dialog-shell-journeys__body">
				<NcTextField v-for="field in fields"
					:key="field"
					modelValue=""
					:label="field" />
			</div>
		</CnDialog>

		<CnDialog v-if="deleteOpen"
			name="Delete dashboard"
			variant="danger"
			width="confirm"
			showClose
			primaryLabel="Delete dashboard"
			data-testid="delete-dialog"
			@close="deleteOpen = false"
			@primary="deleteOpen = false"
			@closing="deleteOpen = false">
			<p>The dashboard and its widgets are removed for everyone.</p>
		</CnDialog>
	</div>
</template>

<script>
import { NcTextField } from '@nextcloud/vue'
import CnDialog from '../../../src/components/CnDialog/CnDialog.vue'

import '../../../src/css/index.css'

const look = new URLSearchParams(window.location.search).get('look') === 'board' ? 'board' : 'nextcloud'

export default {
	name: 'DialogShellJourneys',

	components: { CnDialog, NcTextField },

	provide: { cnLook: look },

	data() {
		return {
			widgetOpen: false,
			deleteOpen: false,
			fields: ['Title', 'Description', 'Register', 'Schema', 'Columns', 'Sort by', 'Rows per page', 'Empty text', 'Link to', 'Refresh every', 'Height', 'Width'],
		}
	},
}
</script>

<style scoped>
.dialog-shell-journeys__body {
	display: flex;
	flex-direction: column;
	gap: 16px;
}
</style>
