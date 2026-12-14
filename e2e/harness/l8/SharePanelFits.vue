<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnFlowSharePanel in a sidebar-wide column (?l8=share-panel-fits): the add
  row (who, what may they do, Add) stays inside the column at the width the
  flow sidebar gives it, in both looks. The share list is stubbed by the spec.
-->
<template>
	<div :class="lookClass" data-testid="share-panel-fits">
		<div v-for="width in widths"
			:key="width"
			:style="{ width: width + 'px', padding: '0 10px', boxSizing: 'border-box', marginBottom: '24px' }"
			:data-width="width"
			data-testid="share-panel-fits-column">
			<CnFlowSharePanel />
		</div>
	</div>
</template>

<script>
import CnFlowSharePanel from '../../../src/components/CnFlowDetail/CnFlowSharePanel.vue'
import { useFlowStore } from '../../../src/composables/useFlowStore.js'

import '../../../src/css/index.css'

const look = typeof window !== 'undefined' ? (new URLSearchParams(window.location.search).get('look') || 'nextcloud') : 'nextcloud'

export default {
	name: 'SharePanelFits',

	components: { CnFlowSharePanel },

	provide() {
		return { cnLook: look }
	},

	data() {
		const store = useFlowStore()
		store.flow = { ...store.flow, id: 'flow-1', owner: 'admin' }
		return {
			lookClass: look === 'board' ? 'cn-look-board' : '',
			widths: [300, 360, 420],
		}
	},
}
</script>
