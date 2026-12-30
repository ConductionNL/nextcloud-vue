/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * A page component that reaches for a Nextcloud global, so the globals-free
 * boot test can prove it names the component that did.
 */
import { h } from 'vue'

export default {
	name: 'CnGlobalReader',
	setup() {
		const token = typeof window !== 'undefined' && window.OC ? window.OC.requestToken : ''
		return () => h('p', { class: 'cn-global-reader' }, String(token || 'no token'))
	},
}
