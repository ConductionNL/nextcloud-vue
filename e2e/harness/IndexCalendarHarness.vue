<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnIndexPage with the calendar view mode offered (?indexcalendar=1). Two
  appointments: one on the 10th of this month, one on the 12th of next month.
  Not selectable, so a click opens the record (a selectable page toggles
  selection on a click, as its table does). The row the page emits on a
  click is written out below the page, so a spec can read it back.
-->
<template>
	<div style="width: 1100px; padding: 16px;">
		<CnIndexPage
			title="Appointments"
			:schema="schema"
			:objects="rows"
			:loading="false"
			:selectable="false"
			:showRefresh="false"
			viewMode="table"
			:viewModes="['table', 'calendar']"
			:calendar="{ dateField: 'date', titleField: 'title' }"
			@rowClick="onRowClick" />
		<p data-testid="calendar-opened">
			{{ opened }}
		</p>
	</div>
</template>

<script>
import CnIndexPage from '../../src/components/CnIndexPage/CnIndexPage.vue'

import '../../src/css/index.css'

const iso = (d) => d.toISOString().slice(0, 10)
const now = new Date()
const thisMonth = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 10))
const nextMonth = new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 12))

export default {
	name: 'IndexCalendarHarness',

	components: { CnIndexPage },

	data() {
		return {
			opened: '',
			schema: {
				title: 'Appointment',
				properties: {
					title: { type: 'string', title: 'Title' },
					date: { type: 'string', format: 'date', title: 'Date' },
				},
			},

			rows: [
				{ id: 'a1', title: 'Intake Jansen', date: iso(thisMonth) },
				{ id: 'a2', title: 'Hoorzitting De Vries', date: iso(nextMonth) },
			],
		}
	},

	methods: {
		onRowClick(row) {
			this.opened = row && row.title ? row.title : ''
		},
	},
}
</script>
