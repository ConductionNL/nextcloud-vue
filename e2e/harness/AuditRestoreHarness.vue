<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  The History tab of a record with restore on (?auditrestore=1). The spec
  answers the audit-trail list and OpenRegister's revert route; the record the
  restore returns is shown as the page would show it.
-->
<template>
	<div class="audit-restore-harness" style="width: 420px">
		<p data-testid="ar-title">
			{{ record.title }}
		</p>
		<CnAuditTrailTab
			register="adressen"
			schema="adres"
			objectId="adr-1"
			:objectData="record"
			allowRestore
			@restored="onRestored" />
	</div>
</template>

<script>
import CnAuditTrailTab from '../../src/components/CnObjectSidebar/CnAuditTrailTab.vue'

export default {
	name: 'AuditRestoreHarness',
	components: { CnAuditTrailTab },
	data() {
		return {
			record: { id: 'adr-1', title: 'Kerkstraat 2', '@self': { id: 'adr-1', actions: ['read', 'update'] } },
		}
	},

	methods: {
		onRestored(record) {
			if (record) {
				this.record = record
			}
		},
	},
}
</script>
