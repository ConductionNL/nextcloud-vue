<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnWidgetPicker as board LpChooseWidget draws it (?l8=widget-picker-board,
  `&look=board` for the board look): the kicker over the title, the search,
  the kinds and two sections of cards, for the dialog-shell 5.2 measurement.
-->
<template>
	<CnWidgetPicker
		:open="true"
		kicker="Mijn werkplek"
		:catalogue="catalogue"
		:kinds="kinds"
		:sections="sections" />
</template>

<script>
import CnWidgetPicker from '../../../src/dialogs/CnWidgetPicker.vue'

const look = new URLSearchParams(window.location.search).get('look') === 'board' ? 'board' : 'nextcloud'

const card = (type, title, kind, section) => ({ type, title, line: 'Eén regel uitleg onder de kop', kind, section, icon: 'ViewDashboard', size: { w: 4, h: 3 } })

export default {
	name: 'WidgetPickerBoard',
	components: { CnWidgetPicker },
	provide: { cnLook: look },
	data() {
		return {
			kinds: [
				{ id: 'content', label: 'Inhoud' },
				{ id: 'layout', label: 'Indeling' },
				{ id: 'apps', label: 'Uit andere apps' },
			],

			sections: [
				{ id: 'own', label: 'Widgets van Launchpad', hint: 'Met het pictogram van de widget en een miniatuur' },
				{ id: 'nc', label: 'Uit andere Nextcloud-apps', hint: 'Widgets die een andere app levert' },
			],

			catalogue: [
				card('text', 'Tekst', 'content', 'own'),
				card('apps', 'Mijn apps', 'content', 'own'),
				card('image', 'Afbeelding', 'content', 'own'),
				card('news', 'Nieuws', 'content', 'own'),
				card('container', 'Container', 'layout', 'own'),
				card('files', 'Bestanden', 'apps', 'nc'),
				card('calendar', 'Agenda vandaag', 'apps', 'nc'),
			],
		}
	},
}
</script>

<style>
/* The harness page caps every <section> at 480 px (App.vue); an app page does not. */
.cn-widget-picker section {
	max-width: none;
	margin-bottom: 0;
}
</style>
