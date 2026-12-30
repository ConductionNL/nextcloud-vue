<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  The case sidebar's tab strip (?sidebartabs=1): the real CnObjectSidebar with
  seven custom tabs and no content, open at its own width. dossiq#5376: the
  labels were cut off and the hover highlight drifted once the strip scrolled.
-->
<template>
	<div class="sidebar-tabs-harness">
		<CnObjectSidebar
			:open="true"
			objectType="case"
			objectId="h-1"
			title="Case Z-2026-0001"
			:tabs="tabs" />
	</div>
</template>

<script>
import CnObjectSidebar from '../../src/components/CnObjectSidebar/CnObjectSidebar.vue'

export default {
	name: 'SidebarTabsHarness',

	components: { CnObjectSidebar },

	data() {
		return {
			tabs: ['Details', 'Documents', 'Contacts', 'Tasks', 'Decisions', 'Correspondence', 'History']
				.map((label) => ({ id: label.toLowerCase(), label, icon: 'Folder', widgets: [] })),
		}
	},
}
</script>
