/**
 * Built-in `tasks` integration registration.
 *
 * Maps the always-available tasks integration onto `CnTasksTab` and a thin
 * adapter around `CnTasksCard`, both reading OpenRegister's flow tasks by
 * object (`GET /api/flow-tasks?objectUuid=`): the six CMMN states, the
 * server's own `overdue`, the assignee as an identity, a pooled task without
 * an assignee that offers claim, and only the verbs in a row's `can` list.
 * The VTODO sub-resource stays available to a direct mounter through
 * `source="vtodo"`; the registry no longer reads it.
 *
 * Adapter rationale: same as `notes` — `CnTasksCard` takes
 * `registerId` / `schemaId`; the adapter renames `register` /
 * `schema` so the existing card works unchanged in the registry.
 *
 * @module integrations/builtin/tasks
 */

import { translate as t } from '@nextcloud/l10n'
import { h } from 'vue'
import { lazyComponent } from '../../utils/lazyComponent.js'

const CnTasksTab = lazyComponent(() => import('../../components/CnObjectSidebar/CnTasksTab.vue'), 'CnTasksTab')
const CnTasksCard = lazyComponent(() => import('../../components/CnTasksCard/CnTasksCard.vue'), 'CnTasksCard')

/**
 * Adapter component: forwards `register` → `registerId`,
 * `schema` → `schemaId` so `CnTasksCard` slots into the registry.
 */
const CnTasksTabAdapter = {
	name: 'CnTasksTabAdapter',
	components: { CnTasksTab },
	props: {
		register: { type: String, default: '' },
		schema: { type: String, default: '' },
		objectId: { type: [String, Number], default: '' },
		apiBase: { type: String, default: '/apps/openregister/api' },
		objectType: { type: String, default: '' },
	},
	emits: ['count'],
	render() {
		return h(CnTasksTab, {
			source: 'flow-tasks',
			register: this.register,
			schema: this.schema,
			objectId: this.objectId ? String(this.objectId) : '',
			apiBase: this.apiBase,
			onCount: (n) => this.$emit('count', n),
		})
	},
}

/**
 * Adapter component: forwards `register` → `registerId`,
 * `schema` → `schemaId` so `CnTasksCard` slots into the registry, and reads
 * the flow tasks of the object.
 */
const CnTasksCardAdapter = {
	name: 'CnTasksCardAdapter',
	components: { CnTasksCard },
	props: {
		register: { type: String, default: '' },
		schema: { type: String, default: '' },
		objectId: { type: [String, Number], default: '' },
		apiBase: { type: String, default: '/apps/openregister/api' },
		surface: { type: String, default: 'detail-page' },
		objectType: { type: String, default: '' },
	},
	render() {
		return h(CnTasksCard, {
			source: 'flow-tasks',
			registerId: this.register,
			schemaId: this.schema,
			objectId: this.objectId ? String(this.objectId) : '',
			apiBase: this.apiBase,
		})
	},
}

/**
 * `tasks` integration descriptor.
 *
 * @type {object}
 */
export const tasksIntegration = {
	id: 'tasks',
	label: t('nextcloud-vue', 'Tasks'),
	icon: 'CheckboxMarkedOutline',
	requiredApp: null,
	order: 4,
	group: 'core',
	referenceType: 'tasks',
	tab: CnTasksTabAdapter,
	widget: CnTasksCardAdapter,
	defaultSize: { w: 4, h: 3 },
}

export default tasksIntegration
