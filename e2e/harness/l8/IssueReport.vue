<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnIssueReportDialog as Report a bug opens it from a widget
  (?l8=issue-report, `&kind=feature` for Request a feature). The harness
  serves no OpenRegister, so the dialog shows its fallback for an absent
  support endpoint.
-->
<template>
	<CnIssueReportDialog
		v-if="open"
		:kind="kind"
		repo="ConductionNL/pipelinq"
		headline="Open leads"
		:page="page"
		@close="open = false" />
	<p v-else data-testid="issue-report-closed">
		Closed
	</p>
</template>

<script>
import CnIssueReportDialog from '../../../src/dialogs/CnIssueReportDialog.vue'
import { recordBrowserError, recordFailedRequest } from '../../../src/utils/recentErrors.js'

export default {
	name: 'IssueReport',

	components: { CnIssueReportDialog },

	data() {
		recordFailedRequest({ method: 'GET', url: '/apps/openregister/api/objects/pipelinq/lead?_limit=20', status: 500, requestId: 'Xk3pQ9aB2cD4eF6gH8' })
		recordBrowserError('Cannot read properties of undefined (reading \'title\')', 'CnStatsBlock')
		return {
			open: true,
			kind: new URLSearchParams(window.location.search).get('kind') === 'feature' ? 'feature' : 'bug',
			page: {
				appId: 'pipelinq',
				appVersion: '1.4.0',
				route: 'leads-detail (/leads/:id)',
				widgetType: 'stats-block',
				widgetTitle: 'Open leads',
				surface: 'widget:open-leads',
			},
		}
	},
}
</script>
