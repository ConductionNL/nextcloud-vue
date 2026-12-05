<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnFormDialog over a schema whose `category` names a concept scheme
  (?conceptopts=1). The spec answers OpenRegister's vocabulary options route
  as a seeded scheme would; the confirmed payload is echoed.
-->
<template>
	<div class="concept-options-harness">
		<CnFormDialog
			:schema="schema"
			:item="null"
			@confirm="result = $event"
			@close="() => {}" />
		<pre data-testid="co-result">{{ result ? JSON.stringify(result) : 'none' }}</pre>
	</div>
</template>

<script>
import CnFormDialog from '../../src/components/CnFormDialog/CnFormDialog.vue'

export default {
	name: 'ConceptOptionsHarness',
	components: { CnFormDialog },
	data() {
		return {
			schema: {
				id: 42,
				slug: 'publicatie',
				title: 'Publicatie',
				properties: {
					title: { type: 'string', title: 'Titel' },
					category: { type: 'string', title: 'Categorie', conceptScheme: 'woo-categorieen' },
				},
			},

			result: null,
		}
	},
}
</script>
