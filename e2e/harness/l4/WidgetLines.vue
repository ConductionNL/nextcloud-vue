<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  Three list widgets in dashboard cards (?l4=widget-lines): the Nextcloud mail
  widget, the tasks list and a record list, each `flush` with a footer link,
  as a board dashboard renders them. The spec measures the header divider,
  the footer divider and the row separators against the card's edges.
-->
<template>
	<div class="widget-lines-harness" data-testid="widget-lines-harness">
		<div class="widget-lines-harness__cell" data-testid="wl-mail">
			<CnWidgetWrapper title="E-mail" flush :headerLink="{ label: 'Alle mail', href: '/mail', placement: 'footer' }">
				<CnNcWidgetWidget :content="{ widgetId: 'mail', displayMode: 'vertical', showHeader: false }" />
			</CnWidgetWrapper>
		</div>
		<div class="widget-lines-harness__cell" data-testid="wl-tasks">
			<CnWidgetWrapper title="Mijn taken" flush :headerLink="{ label: 'Alle taken', href: '/tasks', placement: 'footer' }">
				<CnTasksWidget :content="{ variant: 'list', limit: 5, pollSeconds: 0 }" />
			</CnWidgetWrapper>
		</div>
	</div>
</template>

<script>
import { provide, ref } from 'vue'
import CnNcWidgetWidget from '../../../src/components/CnNcWidgetWidget/CnNcWidgetWidget.vue'
import CnTasksWidget from '../../../src/components/CnTasksWidget/CnTasksWidget.vue'
import CnWidgetWrapper from '../../../src/components/CnWidgetWrapper/CnWidgetWrapper.vue'

export default {
	name: 'WidgetLines',

	components: { CnNcWidgetWidget, CnTasksWidget, CnWidgetWrapper },

	setup() {
		provide('cnLook', 'board')
		provide('cnWorkspaceContext', ref({}))
	},
}
</script>

<style>
.widget-lines-harness {
	display: grid;
	grid-template-columns: repeat(2, 360px);
	gap: 16px;
	padding: 16px;
}

.widget-lines-harness__cell {
	height: 360px;
	display: flex;
}

.widget-lines-harness__cell > * {
	flex: 1;
}
</style>
