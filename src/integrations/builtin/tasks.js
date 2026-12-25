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
import { lazyLoader, withLazyComponents } from '../../utils/lazyLoader.js'

const CnTasksTabAdapter = lazyLoader(() => import('./tasks/CnTasksTabAdapter.js'), 'CnTasksTabAdapter')
const CnTasksCardAdapter = lazyLoader(() => import('./tasks/CnTasksCardAdapter.js'), 'CnTasksCardAdapter')

/**
 * `tasks` integration descriptor.
 *
 * @type {object}
 */
export const tasksIntegration = withLazyComponents({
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
})

export default tasksIntegration
