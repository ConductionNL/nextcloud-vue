/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Personal settings dialog fixes (DOSSIQ-FIXES batch 15): Nextcloud links say
 * they leave the app (#5335), a chosen section keeps the pane's top space
 * (#5341), the navigation follows scrolling (#5342) and focus starts on the
 * app's first section (#5347).
 */
import { mount } from '@vue/test-utils'
import fs from 'fs'
import path from 'path'
import { h, inject, onMounted } from 'vue'
import CnUserSettingsDialog from '../../src/components/CnUserSettingsDialog/CnUserSettingsDialog.vue'

jest.mock('@nextcloud/router', () => ({ generateUrl: (p, params = {}) => p.replace(/\{(\w+)\}/g, (_, k) => params[k]) }))

/**
 * @param {string} id Section id.
 * @param {string} name Section name.
 * @return {object} Component.
 */
function section(id, name) {
	return {
		setup() {
			const registration = inject(Symbol.for('NcAppSettingsDialog:registration'))
			onMounted(() => registration.registerSection(id, name))
			return () => h('section', { id: `settings-section_${id}` }, [h('h3', { id: `settings-section_${id}--label` }, name)])
		},
	}
}

const MENU = section('menu', 'Menu')
const NOTICES = section('notices', 'Notices')

/**
 * @param {object} props Dialog props.
 * @return {object} Wrapper.
 */
function mountDialog(props = {}) {
	return mount(CnUserSettingsDialog, {
		props: { open: true, title: 'User settings', appName: 'Dossiq', ...props },
		slots: { default: () => [h(MENU), h(NOTICES)] },
		attachTo: document.body,
	})
}

/**
 * @param {object} w Wrapper.
 */
async function flush(w) {
	await w.vm.$nextTick()
	await w.vm.$nextTick()
	await new Promise((resolve) => setTimeout(resolve, 0))
}

describe('CnUserSettingsDialog batch 15', () => {
	it('marks a Nextcloud link as leaving the app (#5335)', async () => {
		const w = mountDialog({ nextcloudLinks: [{ label: 'Privacy', section: 'privacy', icon: 'ShieldOutline' }] })
		await flush(w)
		const link = w.find('[data-testid="cn-user-settings-nc-link"]')
		expect(link.attributes('aria-label')).toBe('Privacy, opens Nextcloud settings')
		expect(link.find('.cn-user-settings-dialog__nav-external').exists()).toBe(true)
		w.unmount()
	})

	it('keeps 20px above a chosen section (#5341)', () => {
		const source = fs.readFileSync(path.resolve(__dirname, '../../src/components/CnUserSettingsDialog/CnUserSettingsDialog.vue'), 'utf8')
		const rule = source.match(/\.cn-user-settings-dialog__sections \{[^}]*\}/)[0]
		expect(rule).toMatch(/scroll-padding-top: 20px;/)
	})

	it('follows scrolling with the current section (#5342)', async () => {
		const w = mountDialog()
		await flush(w)
		expect(w.vm.selected).toBe('menu')
		const pane = w.vm.$refs.pane
		pane.getBoundingClientRect = () => ({ top: 100 })
		document.getElementById('settings-section_menu').getBoundingClientRect = () => ({ top: -300 })
		document.getElementById('settings-section_notices').getBoundingClientRect = () => ({ top: 110 })
		Object.defineProperty(pane, 'scrollHeight', { value: 2000, configurable: true })
		Object.defineProperty(pane, 'clientHeight', { value: 400, configurable: true })

		w.vm.onPaneScroll()
		expect(w.vm.selected).toBe('notices')
		w.unmount()
	})

	it('leaves a click\'s own scrolling alone (#5342)', async () => {
		const w = mountDialog()
		await flush(w)
		w.vm.selectSection('notices')
		w.vm.onPaneScroll()
		expect(w.vm.selected).toBe('notices')
		w.unmount()
	})

	it('starts focus on the app\'s first section, not a Nextcloud link (#5347)', async () => {
		const w = mountDialog({ nextcloudLinks: [{ label: 'Privacy', section: 'privacy' }] })
		await flush(w)
		await flush(w)
		expect(document.activeElement && document.activeElement.id).toBe('settings-section_menu--label')
		w.unmount()
	})
})
