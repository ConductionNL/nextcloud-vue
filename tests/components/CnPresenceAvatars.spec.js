/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnPresenceAvatars names the other reader by display name, in the reader's
 * language, and leaves its sentence out where the page already says it
 * (showLabel false): the Zuiddrecht case page read
 * "lars.dekoning also has this open" next to "Lars de Koning kijkt nu ook naar
 * deze zaak".
 */
import { mount } from '@vue/test-utils'

jest.mock('../../src/utils/userDisplayName.js', () => ({
	userDisplayName: (uid) => ({ 'lars.dekoning': 'Lars de Koning' }[uid] || ''),
}))

import { translate as t } from '@nextcloud/l10n'
import CnPresenceAvatars from '../../src/components/CnPresenceAvatars/CnPresenceAvatars.vue'
import { registerTranslations } from '../../src/l10n/index.js'

const stubs = { NcAvatar: { props: ['user', 'tooltipMessage'], template: '<i class="avatar" :title="tooltipMessage" />' } }

describe('CnPresenceAvatars', () => {
	afterEach(() => {
		globalThis._nc_l10n_language = 'en'
		registerTranslations()
	})

	it('names one other reader by display name', () => {
		const w = mount(CnPresenceAvatars, { props: { present: [{ user: 'lars.dekoning' }] }, global: { stubs } })
		expect(w.find('[data-testid="cn-presence-label"]').text()).toBe('Lars de Koning also has this open')
		expect(w.find('.avatar').attributes('title')).toBe('Lars de Koning')
	})

	it('falls back to the user id when no name is known', () => {
		const w = mount(CnPresenceAvatars, { props: { present: [{ user: 'x.unknown' }] }, global: { stubs } })
		expect(w.find('[data-testid="cn-presence-label"]').text()).toBe('x.unknown also has this open')
	})

	it('draws the faces without a sentence when showLabel is false', () => {
		const w = mount(CnPresenceAvatars, { props: { present: [{ user: 'lars.dekoning' }, { user: 'b' }], showLabel: false }, global: { stubs } })
		expect(w.findAll('.avatar')).toHaveLength(2)
		expect(w.find('[data-testid="cn-presence-label"]').exists()).toBe(false)
		expect(w.attributes('aria-label')).toBe('2 others also have this open')
	})

	it('speaks Dutch', () => {
		globalThis._nc_l10n_language = 'nl'
		registerTranslations()
		expect(t('nextcloud-vue', '{user} also has this open', { user: 'Lars de Koning' })).toBe('Lars de Koning heeft dit ook open')
		expect(t('nextcloud-vue', '{count} others also have this open', { count: 2 })).toBe('2 anderen hebben dit ook open')
		expect(t('nextcloud-vue', '{user}, since {time}', { user: 'Lars de Koning', time: '09:15' })).toBe('Lars de Koning, sinds 09:15')
	})
})
