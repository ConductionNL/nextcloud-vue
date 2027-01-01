/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 */

import { workspacePathValues } from '../../src/components/CnIndexPage/useNamedSource.js'

const page = (url, extra = {}) => ({ entitySource: 'endpoint', sourceConfig: { url, ...extra } })

describe('workspacePathValues', () => {
	it('fills a path token from the workspace', () => {
		const props = page('/api/administrations/{administrationId}/report')
		expect(workspacePathValues(props, { workspace: { administrationId: 'a1' }, config: {} })).toEqual({ administrationId: 'a1' })
	})

	it('reads the active value the administration switcher writes', () => {
		const props = page('/api/administrations/{administrationId}/report')
		expect(workspacePathValues(props, { workspace: { activeAdministrationId: 'a2' }, config: {} })).toEqual({ administrationId: 'a2' })
	})

	it('falls back to the app config', () => {
		const props = page('/api/{administrationId}/report')
		expect(workspacePathValues(props, { workspace: {}, config: { administrationId: 'c3' } })).toEqual({ administrationId: 'c3' })
	})

	it('leaves a token the sourceConfig already names', () => {
		const props = page('/api/{administrationId}/report', { administrationId: 'own' })
		expect(workspacePathValues(props, { workspace: { administrationId: 'a1' }, config: {} })).toEqual({})
	})

	it('gives nothing when no bag has the token, so the url stays unfillable', () => {
		const props = page('/api/{administrationId}/report')
		expect(workspacePathValues(props, { workspace: {}, config: {} })).toEqual({})
	})

	it('ignores a page that is not an endpoint source', () => {
		expect(workspacePathValues({ entitySource: 'tasks', sourceConfig: {} }, { workspace: { x: 1 } })).toEqual({})
	})
})
