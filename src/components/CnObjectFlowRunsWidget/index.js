/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnObjectFlowRunsWidget self-registers the `object-flow-runs` widget type: the
 * flow runs that changed one object, from its audit rows. Importing this module
 * also registers the widget type (dashboardRegistration.js).
 */

import CnObjectFlowRunsWidget from './CnObjectFlowRunsWidget.vue'

import './dashboardRegistration.js'

export { CnObjectFlowRunsWidget }
export default CnObjectFlowRunsWidget
