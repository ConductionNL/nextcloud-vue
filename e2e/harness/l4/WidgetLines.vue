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
		<div class="widget-lines-harness__cell" data-testid="wl-object-tasks">
			<CnWidgetWrapper title="Mijn taken" flush :headerLink="{ label: 'Alle taken', href: '/tasks', placement: 'footer' }">
				<CnObjectListWidget :content="objectTasks" />
			</CnWidgetWrapper>
		</div>
	</div>
</template>

<script>
import { provide, ref } from 'vue'
import CnNcWidgetWidget from '../../../src/components/CnNcWidgetWidget/CnNcWidgetWidget.vue'
import CnObjectListWidget from '../../../src/components/CnObjectListWidget/CnObjectListWidget.vue'
import CnTasksWidget from '../../../src/components/CnTasksWidget/CnTasksWidget.vue'
import CnWidgetWrapper from '../../../src/components/CnWidgetWrapper/CnWidgetWrapper.vue'

export default {
	name: 'WidgetLines',

	components: { CnObjectListWidget, CnNcWidgetWidget, CnTasksWidget, CnWidgetWrapper },

	setup() {
		provide('cnLook', 'board')
		provide('cnWorkspaceContext', ref({}))
	},

	data() {
		// Launchpad's conduction/LpToday "Mijn taken" placement, as seeded.
		return {
			objectTasks: {
				register: 'tasks',
				schema: 'nc-task',
				filter: { status: ['needs-action', 'in-process'] },
				sort: { field: 'dueDate', dir: 'asc' },
				attentionWhen: [{ field: 'dueDate', before: 'now' }],
				limit: 5,
				allowCreate: true,
				addPlacement: 'menu',
				addLabel: 'Nieuwe taak',
				columns: [
					{ key: 'title', label: 'Taak', secondary: '{description}' },
					{ key: 'dueDate', label: 'Wanneer', widget: 'date', align: 'end', widgetProps: { due: { todayLabel: 'vandaag', tomorrowLabel: 'morgen', overdueLabel: { one: '{count} dag te laat', other: '{count} dagen te laat' } }, variantWhen: [{ op: 'lt', value: 1, variant: 'error' }] } },
				],

				rowCheck: { field: 'status', doneValue: 'completed', undoneValue: 'needs-action', undo: true, endpoint: '/apps/openregister/api/tasks/{id}' },
				rowTitle: 'plain',
				hideHeader: true,
				hideWhenUnavailable: true,
				showActions: false,
				pager: false,
				sizeToContent: true,
			},
		}
	},
}
</script>

<style>
.widget-lines-harness {
	display: grid;
	grid-template-columns: repeat(3, 360px);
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
