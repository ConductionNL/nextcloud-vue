<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  A list column that counts related objects per row (?l6=row-count-column,
  screens-relation-pages task 5): three organisations and a "Lopende zaken"
  column with `countFrom`. The spec answers OpenRegister's batch count route.
-->
<template>
	<div style="width: 1100px" data-testid="l6-row-count-column">
		<CnIndexPage
			title="Organisaties"
			:objects="objects"
			:columns="columns"
			:schema="{ properties: {} }" />
	</div>
</template>

<script>
import { provide, ref } from 'vue'
import CnIndexPage from '../../../src/components/CnIndexPage/CnIndexPage.vue'

export default {
	name: 'RowCountColumn',

	components: { CnIndexPage },

	setup() {
		provide('cnWorkspaceContext', ref({}))
	},

	data() {
		return {
			objects: [
				{ id: 'o1', name: 'Bakkerij De Korf' },
				{ id: 'o2', name: 'Garage Molenzicht' },
				{ id: 'o3', name: 'Kapsalon Knip' },
			],

			columns: [
				{ key: 'name', label: 'Naam' },
				{ key: 'openCases', label: 'Lopende zaken', countFrom: { register: 'zaken', schema: 'case', filter: { requester: '@row.id', 'status[ne]': 'closed' } } },
			],
		}
	},
}
</script>
