/**
 * Built-in `email` integration registration (bespoke).
 *
 * Maps NC Mail's message surface (PHP-side:
 * `OCA\OpenRegister\Service\Integration\Providers\EmailProvider`,
 * storage strategy `link-table`) onto bespoke `CnEmailTab` and
 * `CnEmailCard` components that surface Mail-specific signals
 * (subject, sender, received-at, conversation thread) the generic
 * `CnIntegrationTab` / `CnIntegrationCard` strip away.
 *
 * Registration ordering: `registerBuiltinIntegrations()` runs before
 * `registerLeafIntegrations()` in OpenRegister's bootstrap (see
 * `openregister/src/main.js`), so registering `email` here makes
 * the bespoke pair win over the generic leaf-factory descriptor in
 * `leaves.js` via the AD-13 first-wins collision policy.
 *
 * id / label / icon / group / requiredApp / order mirror the leaf entry
 * in `leaves.js` exactly so the descriptor stays interchangeable should
 * the bespoke pair ever need to fall back to the generic components.
 *
 * @module integrations/builtin/email
 */

import { translate as t } from '@nextcloud/l10n'
import { lazyLoader, withLazyComponents } from '../../utils/lazyLoader.js'

const CnEmailCard = lazyLoader(() => import('./email/CnEmailCard.vue'), 'CnEmailCard')
const CnEmailTab = lazyLoader(() => import('./email/CnEmailTab.vue'), 'CnEmailTab')

/**
 * `email` integration descriptor.
 *
 * @type {object}
 */
export const emailIntegration = withLazyComponents({
	id: 'email',
	label: t('nextcloud-vue', 'Emails'),
	appName: t('nextcloud-vue', 'Mail'),
	icon: 'Email',
	requiredApp: 'mail',
	order: 22,
	group: 'comms',
	referenceType: 'email',
	// NC Mail's app-icon blue — the standard Nextcloud envelope tint.
	accentColor: '#0082c9',
	tab: CnEmailTab,
	widget: CnEmailCard,
	defaultSize: { w: 3, h: 3 },
})

export default emailIntegration
