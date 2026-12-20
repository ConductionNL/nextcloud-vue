<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  The support dialog as the apps draw it (?l8=support-dialog-board, `&look=board`
  for the board look), to measure its title, close button and footer strip.
-->
<template>
	<CnSupportDialog
		appName="Pipelinq"
		appSlug="pipelinq"
		appStoreUrl="https://apps.nextcloud.com/apps/pipelinq"
		featureRequestUrl="https://github.com/ConductionNL/pipelinq/issues/new" />
</template>

<script>
import CnSupportDialog from '../../../src/components/CnSupportDialog/CnSupportDialog.vue'

const look = new URLSearchParams(window.location.search).get('look') === 'board' ? 'board' : 'nextcloud'

export default {
	name: 'SupportDialogBoard',
	components: { CnSupportDialog },
	provide: { cnLook: look },
}
</script>
