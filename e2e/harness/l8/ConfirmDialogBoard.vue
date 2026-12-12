<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  A default (not danger) CnConfirmDialog as board LpRestoreVersion draws it
  (?l8=confirm-dialog-board, `&look=board` for the board look), for the
  dialog-shell 5.2 measurement.
-->
<template>
	<CnConfirmDialog
		dialogTitle="Versie terugzetten"
		kicker="Mijn werkplek"
		message="Je dashboard krijgt de indeling van deze versie terug."
		confirmLabel="Terugzetten"
		cancelLabel="Annuleren"
		variant="primary"
		data-testid="confirm-board" />
</template>

<script>
import CnConfirmDialog from '../../../src/dialogs/CnConfirmDialog.vue'

const look = new URLSearchParams(window.location.search).get('look') === 'board' ? 'board' : 'nextcloud'

export default {
	name: 'ConfirmDialogBoard',
	components: { CnConfirmDialog },
	provide: { cnLook: look },
}
</script>
