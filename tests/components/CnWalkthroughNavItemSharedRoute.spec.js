/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * A nav-item step finds the entry it names when several entries share a route.
 *
 * dossiq's menu has four entries that open the `Cases` route (Queue, Assigned
 * to me, All cases, Workflow board), each with its own query. The tour step
 * "All cases" targets `{ kind: "nav-item", ref: "Cases" }`, and
 * `[data-cn-route="Cases"]` matched Queue first, so the spotlight sat on the
 * wrong entry. Measured live on dossiq development 8af0af36, 30 Nov 2026.
 *
 * @spec openspec/changes/cn-walkthrough-engine/specs/manifest-walkthrough/spec.md#requirement-req-walk-man-002-step-targeting-is-declarative-and-stable
 */

const CnWalkthrough = require('../../src/components/CnWalkthrough/CnWalkthrough.vue').default

const resolveTarget = (step) => CnWalkthrough.methods.resolveTarget.call({}, step)

describe('CnWalkthrough.resolveTarget — nav-item on a shared route', () => {
	afterEach(() => {
		document.body.innerHTML = ''
	})

	it('picks the entry whose menu id is the ref, not the first entry for the route', () => {
		document.body.innerHTML = `
			<li data-testid="cn-nav-entry-Queue" data-cn-route="Cases">Queue</li>
			<li data-testid="cn-nav-entry-MyWork" data-cn-route="Cases">Assigned to me</li>
			<li data-testid="cn-nav-entry-Cases" data-cn-route="Cases">All cases</li>
			<li data-testid="cn-nav-entry-WorkflowBoard" data-cn-route="Cases">Workflow board</li>`
		const el = resolveTarget({ target: { kind: 'nav-item', ref: 'Cases' } })
		expect(el.textContent).toBe('All cases')
	})

	it('still finds a settings entry by route when its menu id differs', () => {
		// CaseTypesMenu opens CaseTypes: the ref is the route, as REQ-WALK-MAN-002 says.
		document.body.innerHTML = `
			<li data-testid="cn-nav-entry-Cases" data-cn-route="Cases">All cases</li>
			<li data-testid="cn-nav-entry-CaseTypesMenu" data-cn-route="CaseTypes">Case types</li>`
		const el = resolveTarget({ target: { kind: 'nav-item', ref: 'CaseTypes' } })
		expect(el.textContent).toBe('Case types')
	})

	it('does not take a menu id that opens another route', () => {
		// The narrowing only chooses among the route's own entries.
		document.body.innerHTML = `
			<li data-testid="cn-nav-entry-Tasks" data-cn-route="MyTasks">My tasks</li>
			<li data-testid="cn-nav-entry-TasksMenu" data-cn-route="Tasks">Tasks</li>`
		const el = resolveTarget({ target: { kind: 'nav-item', ref: 'Tasks' } })
		expect(el.textContent).toBe('Tasks')
	})
})
