<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  Record-list rows that end in one action and whose title is a link
  (?l6=record-list-action-row-hover, dossiq#5297). The list request is
  stubbed by the spec.
-->
<template>
	<div data-testid="l6-record-list-action-row-hover" style="width: 640px; padding: 16px;">
		<CnRecordListWidget :content="content" />
	</div>
</template>

<script>
import { provide, ref } from 'vue'
import CnRecordListWidget from '../../../src/components/CnRecordListWidget/CnRecordListWidget.vue'

export default {
	name: 'RecordListActionRowHover',

	components: { CnRecordListWidget },

	setup() {
		provide('cnWorkspaceContext', ref({}))
	},

	data() {
		return {
			content: {
				register: 'dossiq',
				schema: 'queue',
				title: '{title}',
				meta: '{team}',
				rowHrefField: 'url',
				rowAction: { type: 'handler', handler: 'pick', label: 'Pick up' },
			},
		}
	},
}
</script>
