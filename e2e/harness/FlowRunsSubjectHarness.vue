<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  A case detail page's Flow runs widget (?flowrunssubject=1): the placement
  binds `subject: '@objectId'` and the page provides the case as its object
  context, as CnDetailPage does. The spec answers OpenRegister's active and
  completed run reads and filters by the subject the request carries.
-->
<template>
	<div class="flow-runs-subject-harness" style="width: 420px" data-testid="frs-widget">
		<CnFlowRunsWidget :content="content" widgetId="case-runs" />
	</div>
</template>

<script>
import CnFlowRunsWidget from '../../src/components/CnFlowRunsWidget/CnFlowRunsWidget.vue'

export default {
	name: 'FlowRunsSubjectHarness',
	components: { CnFlowRunsWidget },
	provide() {
		return {
			cnObjectContext: { objectId: 'case-0412', object: { id: 'case-0412', title: 'Bezwaar Lindelaan 4' }, register: 'zaken', schema: 'zaak' },
		}
	},

	data() {
		return {
			content: { subject: '@objectId', pollSeconds: 0, limit: 6 },
		}
	},
}
</script>
