/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The icons the built-in widget types name in their registry entry (`icon`)
 * that neither the dashboard set nor CnIcon's vocabulary holds. Without them
 * the Add widget gallery drew a question mark on those cards in every app that
 * had not registered the icon itself (board BqAddWidget pass, 9 Dec 2026).
 * tests/components/widgetTypeIcons.spec.js keeps every built-in type covered.
 */

import { mdiIcon } from '../CnIcon/mdiIcon.js'

export const WIDGET_TYPE_ICONS = Object.freeze({
	AccountAlertOutline: mdiIcon('AccountAlertOutline'),
	AccountMultiple: mdiIcon('AccountMultiple'),
	AccountSearch: mdiIcon('AccountSearch'),
	AccountVoice: mdiIcon('AccountVoice'),
	AlertOctagonOutline: mdiIcon('AlertOctagonOutline'),
	ArchiveOutline: mdiIcon('ArchiveOutline'),
	CalendarClock: mdiIcon('CalendarClock'),
	CalendarMonthOutline: mdiIcon('CalendarMonthOutline'),
	Camera: mdiIcon('Camera'),
	CardAccountPhoneOutline: mdiIcon('CardAccountPhoneOutline'),
	CellphoneText: mdiIcon('CellphoneText'),
	FileDocumentCheckOutline: mdiIcon('FileDocumentCheckOutline'),
	FlagOutline: mdiIcon('FlagOutline'),
	FormSelect: mdiIcon('FormSelect'),
	FormTextbox: mdiIcon('FormTextbox'),
	FormatListBulleted: mdiIcon('FormatListBulleted'),
	FormatText: mdiIcon('FormatText'),
	FormatTitle: mdiIcon('FormatTitle'),
	GestureTapButton: mdiIcon('GestureTapButton'),
	LinkBoxVariant: mdiIcon('LinkBoxVariant'),
	Minus: mdiIcon('Minus'),
	NoteEditOutline: mdiIcon('NoteEditOutline'),
	Palette: mdiIcon('Palette'),
	PlayBoxMultipleOutline: mdiIcon('PlayBoxMultipleOutline'),
	QrcodeScan: mdiIcon('QrcodeScan'),
	RadioboxMarked: mdiIcon('RadioboxMarked'),
	SendOutline: mdiIcon('SendOutline'),
	TabPlus: mdiIcon('TabPlus'),
	TableCheck: mdiIcon('TableCheck'),
	TableLarge: mdiIcon('TableLarge'),
	TagMultiple: mdiIcon('TagMultiple'),
	TimelineClockOutline: mdiIcon('TimelineClockOutline'),
	ToggleSwitch: mdiIcon('ToggleSwitch'),
	Video: mdiIcon('Video'),
	ViewGrid: mdiIcon('ViewGrid'),
	ViewHeadline: mdiIcon('ViewHeadline'),
	ViewList: mdiIcon('ViewList'),
	ViewSequential: mdiIcon('ViewSequential'),
})
