<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnIndexPage with `scan` on the serial number (?indexscan=1), behind a real
  router as an app has one: the page puts the code in the address, this
  harness filters its rows on it the way an app's list store re-reads, and the
  record the page opens is written out below it. Under it, the opened record's
  code widget (CnCodeWidget, Code 128 from the field) as a detail page draws it.
-->
<template>
	<div style="width: 1100px; padding: 16px;">
		<CnIndexPage
			title="Devices"
			:schema="schema"
			:objects="shown"
			:loading="loading"
			:selectable="false"
			:showRefresh="false"
			:scan="{ enabled: true, field: 'serial', onMatch: 'open', formats: ['qr', 'code128'] }"
			@view="onView" />
		<p data-testid="scan-opened">
			{{ opened ? opened.title : '' }}
		</p>
		<div v-if="opened" data-testid="scan-detail">
			<CnCodeWidget
				:content="{ format: 'code128', source: 'field', field: 'serial' }"
				:objectId="opened.id"
				:objectData="opened" />
		</div>
	</div>
</template>

<script>
import CnCodeWidget from '../../src/components/CnCodeWidget/CnCodeWidget.vue'
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

import '../../src/css/index.css'

const ROWS = [
	{ id: 'd1', title: 'Laptop Jansen', serial: 'SN-0041' },
	{ id: 'd2', title: 'Scanner balie', serial: 'SN-0042' },
	{ id: 'd3', title: 'Printer kantoor', serial: 'SN-0043' },
]

export default {
	name: 'IndexScanHarness',

	components: { CnIndexPage, CnCodeWidget },

	data() {
		return {
			loading: false,
			opened: null,
			schema: {
				title: 'Device',
				properties: {
					title: { type: 'string', title: 'Name' },
					serial: { type: 'string', title: 'Serial number' },
				},
			},
		}
	},

	computed: {
		code() {
			return (this.$route && this.$route.query && this.$route.query.serial) || ''
		},

		shown() {
			return this.code ? ROWS.filter((row) => row.serial === this.code) : ROWS
		},
	},

	watch: {
		// The list re-reads when the address changes, as an app's store does.
		code() {
			this.loading = true
			setTimeout(() => {
				this.loading = false
			}, 50)
		},
	},

	methods: {
		onView(row) {
			this.opened = row || null
		},
	},
}
</script>
