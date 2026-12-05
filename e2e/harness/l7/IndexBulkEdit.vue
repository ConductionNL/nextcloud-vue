<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  An index page with the built-in Change a field on its selection strip
  (?l7=index-bulk-edit): three publications, `bulkEdit.fields: ["owner"]`.
  OpenRegister's bulk job is answered by the spec's routes.
-->
<template>
	<div style="width: 1100px" data-testid="index-bulk-edit">
		<CnIndexPage
			title="Publicaties"
			:schema="schema"
			:columns="columns"
			:objects="rows"
			:loading="false"
			:selectable="true"
			:bulkEdit="{ fields: ['owner'] }"
			:pagination="{ total: 3, page: 1, pages: 1, limit: 20 }" />
	</div>
</template>

<script>
import CnIndexPage from '../../../src/components/CnIndexPage/CnIndexPage.vue'

import '../../../src/css/index.css'

export default {
	name: 'IndexBulkEdit',

	components: { CnIndexPage },

	data() {
		return {
			schema: { id: 21, title: 'Publicatie', titlePlural: 'Publicaties', properties: { title: { type: 'string', title: 'Titel' }, owner: { type: 'string', title: 'Eigenaar' } } },
			columns: [{ key: 'title', label: 'Titel' }, { key: 'owner', label: 'Eigenaar' }],
			rows: [
				{ id: 'p-1', '@self': { register: 4, schema: 21 }, title: 'Parkeerbeleid 2026', owner: 'Team Wonen' },
				{ id: 'p-2', '@self': { register: 4, schema: 21 }, title: 'Woonvisie', owner: 'Team Wonen' },
				{ id: 'p-3', '@self': { register: 4, schema: 21 }, title: 'Groenplan', owner: 'Team Groen' },
			],
		}
	},
}
</script>
