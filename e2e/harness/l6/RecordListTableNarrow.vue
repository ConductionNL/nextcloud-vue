<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  A record list drawn as a table in a narrow side card, with a long case type
  in its first column (?l6=record-list-table-narrow, dossiq#5309). The list
  request is stubbed by the spec.
-->
<template>
	<div data-testid="l6-record-list-table-narrow" style="width: 280px; padding: 16px; border: 1px solid #ccc; overflow: hidden;">
		<CnRecordListWidget :content="content" />
	</div>
</template>

<script>
import { provide, ref } from 'vue'
import CnRecordListWidget from '../../../src/components/CnRecordListWidget/CnRecordListWidget.vue'

export default {
	name: 'RecordListTableNarrow',

	components: { CnRecordListWidget },

	setup() {
		provide('cnWorkspaceContext', ref({}))
	},

	data() {
		return {
			content: {
				register: 'dossiq',
				schema: 'caseType',
				presentation: 'table',
				columns: [
					{ label: 'Case type', value: '{title}' },
					{ label: 'Open', value: '{open}', align: 'end' },
					{ label: 'Overdue', value: '{late}', align: 'end' },
				],
			},
		}
	},
}
</script>
