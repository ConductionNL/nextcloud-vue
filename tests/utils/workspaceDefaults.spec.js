/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The workspace values a page's filters will hold, known before its widgets mount.
 *
 * @spec openspec/changes/workspace-defaults-before-widgets/specs/dashboard-page/spec.md#requirement-a-pages-workspace-filters-hold-their-values-before-its-widgets-read
 */

import { workspaceDefaults } from '../../src/utils/workspaceDefaults.js'

const lens = { id: 'lens', type: 'workspace-filter', content: { style: 'chips', writes: '@workspace.lens', urlKey: 'lens', default: 'all', options: [{ value: 'all' }, { value: 'tickets' }] } }

describe('workspaceDefaults', () => {
	it('seeds a filter default under its key', () => {
		expect(workspaceDefaults([lens])).toEqual({ lens: 'all' })
	})

	it('takes an address value that names a configured option, and no other', () => {
		expect(workspaceDefaults([lens], { lens: 'tickets' })).toEqual({ lens: 'tickets' })
		expect(workspaceDefaults([lens], { lens: 'nope' })).toEqual({})
	})

	it('leaves an address value it cannot check to the filter', () => {
		const sourced = { type: 'workspace-filter', content: { writes: '@workspace.client', urlKey: 'client', default: 'x', endpointSource: { url: '/x' } } }
		expect(workspaceDefaults([sourced], { client: 'c-1' })).toEqual({})
		expect(workspaceDefaults([sourced], {})).toEqual({ client: 'x' })
	})

	it('seeds every control of a bar', () => {
		const bar = { type: 'workspace-filter', content: { layout: 'bar', controls: [{ style: 'chips', writes: '@workspace.lens', default: 'all' }, { style: 'select', writes: '@page.sort', default: 'deadline' }, { style: 'input', writes: '@workspace.q', default: 'x' }] } }
		expect(workspaceDefaults([bar])).toEqual({ lens: 'all', sort: 'deadline' })
	})

	it('seeds a filter gated by visibleWhen only with seedDefault', () => {
		const gated = { type: 'workspace-filter', visibleWhen: { endpoint: '/team', field: 'scopes', op: 'notEmpty' }, content: { style: 'chips', writes: '@workspace.scope', default: 'mine' } }
		expect(workspaceDefaults([gated])).toEqual({})
		expect(workspaceDefaults([{ ...gated, content: { ...gated.content, seedDefault: true } }])).toEqual({ scope: 'mine' })
	})

	it('seeds a switch with the value it starts with: the address, else its default, else off', () => {
		const toggle = { type: 'workspace-filter', content: { style: 'toggle', control: 'checkbox', writes: '@workspace.showDone', urlKey: 'done' } }
		expect(workspaceDefaults([toggle])).toEqual({ showDone: false })
		expect(workspaceDefaults([toggle], { done: 'true' })).toEqual({ showDone: true })
		expect(workspaceDefaults([toggle], { done: 'maybe' })).toEqual({ showDone: false })
		expect(workspaceDefaults([{ type: 'workspace-filter', content: { style: 'toggle', writes: '@workspace.a', default: 'on' } }])).toEqual({ a: 'on' })
		expect(workspaceDefaults([{ type: 'workspace-filter', content: { style: 'toggle', writes: '@workspace.a', onValue: 'yes', offValue: 'no', urlKey: 'a' } }], { a: 'yes' })).toEqual({ a: 'yes' })
		expect(workspaceDefaults([{ type: 'workspace-filter', content: { layout: 'bar', controls: [toggle.content] } }])).toEqual({ showDone: false })
	})

	it('skips multiple choices, other widgets, no default, and the first writer of a key wins', () => {
		expect(workspaceDefaults([
			{ type: 'workspace-filter', content: { writes: '@workspace.b', multiple: true, default: 'x' } },
			{ type: 'workspace-filter', content: { writes: '@workspace.c' } },
			{ type: 'workspace-filter', content: { writes: '@workspace.d', default: 'previous' } },
			{ type: 'object-list', content: { writes: '@workspace.e', default: 'x' } },
			{ type: 'workspace-filter', content: { writes: '@workspace.f', default: 3 } },
			{ type: 'workspace-filter', content: { writes: '@workspace.f', default: 4 } },
		])).toEqual({ f: 3 })
		expect(workspaceDefaults(undefined)).toEqual({})
		expect(workspaceDefaults([null, {}])).toEqual({})
	})
})
