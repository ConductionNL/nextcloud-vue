/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * `@nextcloud/vue/components/NcRichText`, the entry that carries the
 * reference widget and the link picker: the same stub the `@nextcloud/vue`
 * mock exports, and a picker that is closed without a choice.
 */
export { NcReferenceWidget } from './nextcloud-vue.js'

export const getLinkWithPicker = () => Promise.reject(new Error('closed'))
