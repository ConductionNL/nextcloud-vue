/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 */

/**
 * NAMED INDEX SOURCES.
 *
 * The point of this change is that a list which is not an OpenRegister object
 * no longer needs its own page component. What could go wrong quietly is the
 * precedence: a page that names a source AND carries register/schema must not
 * fire an object fetch whose rows it then discards, and must not render the
 * object list while the manifest asked for flows. Both of those produce a
 * plausible table of the WRONG things rather than an error.
 */
describe('resolveIndexSource', () => {
	it('resolves a registered source', async () => {
		const { resolveIndexSource } = await import('../../src/composables/indexSources.js')
		const source = resolveIndexSource('flows')

		expect(source).toBeTruthy()
		expect(typeof source.load).toBe('function')
		expect(typeof source.rows).toBe('function')
		expect(typeof source.loading).toBe('function')
		expect(source.columns.map((c) => c.key)).toContain('name')
	})

	/**
	 * An unknown name must WARN and degrade, not throw and not go quiet.
	 *
	 * Silence here would render an empty index that is indistinguishable from a
	 * source with genuinely no rows — the reader has no way to tell a typo from
	 * an empty list.
	 */
	it('warns and returns null for an unknown source rather than throwing', async () => {
		const { resolveIndexSource } = await import('../../src/composables/indexSources.js')
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})

		const source = resolveIndexSource('flowz')

		expect(source).toBeNull()
		expect(warn).toHaveBeenCalled()
		expect(String(warn.mock.calls[0][0])).toContain('flowz')
		warn.mockRestore()
	})

	it('returns null for an absent source without warning', async () => {
		const { resolveIndexSource } = await import('../../src/composables/indexSources.js')
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})

		expect(resolveIndexSource('')).toBeNull()
		expect(resolveIndexSource(undefined)).toBeNull()
		// Not naming a source is the ordinary case, not a mistake.
		expect(warn).not.toHaveBeenCalled()
		warn.mockRestore()
	})
})

describe('self-fetch precedence', () => {
	/**
	 * THE ONE THAT MATTERS: a named source suppresses the object fetch.
	 *
	 * Without this the page issues an OpenRegister request, succeeds, and then
	 * throws the rows away — so a manifest that names both silently disagrees
	 * with itself and nothing reports it.
	 */
	it('does not self-fetch when a source is named', async () => {
		const { useSelfFetchList } = await import('../../src/components/CnIndexPage/useSelfFetchList.js')

		const withSource = useSelfFetchList(
			{ register: 'dossiq', schema: 'case', entitySource: 'flows', quickFilters: null },
			null,
			() => null,
		)

		expect(withSource.isSelfFetch).toBe(false)
	})

	it('still self-fetches when register and schema are named alone', async () => {
		const { useSelfFetchList } = await import('../../src/components/CnIndexPage/useSelfFetchList.js')

		const withoutSource = useSelfFetchList(
			{ register: 'dossiq', schema: 'case', entitySource: '', quickFilters: null },
			null,
			() => null,
		)

		expect(withoutSource.isSelfFetch).toBe(true)
	})
})

describe('a named source supplies its columns to the table', () => {
	/**
	 * THE GAP THIS CLOSES. The adapter advertised `columns`, and nothing read
	 * them. An `entitySource` page with no explicit `columns` fell through to
	 * `governedColumns`, which derives from a SCHEMA — and a named source has
	 * none. The table rendered its rows with no columns at all.
	 *
	 * That failure is invisible in the worst way: a columnless table reads as
	 * an empty list, so the page looks like it is working and simply has no
	 * data. The original spec asserted the source EXPOSES columns, which was
	 * true throughout and said nothing about whether the page used them.
	 *
	 * These call the component's OWN computed rather than a copy of its logic.
	 * A test that restates the implementation passes whether or not the
	 * component was ever wired, which is the mistake that let this ship.
	 *
	 * @param {object} ctx Fields merged over the default `this` for the computed.
	 * @return {Array<object>} The resolved columns.
	 */
	const tableColumns = (ctx) => {
		const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default
		// `tableColumns` reads two sibling computeds, so this stands them up
		// from the component too rather than hardcoding what they return: a
		// stub that answers for them would go on passing after the real ones
		// changed, which is the failure this whole block exists to catch.
		// `activeScopeLayout` is what the component itself returns when no
		// folder sidebar is present, which is the case every test here sets up.
		const self = {
			register: null,
			effectiveVisibleColumns: null,
			folderSidebar: null,
			...ctx,
		}
		self.activeScopeLayout = CnIndexPage.computed.activeScopeLayout.call(self)
		self.declaredColumns = CnIndexPage.computed.declaredColumns.call(self)
		return CnIndexPage.computed.tableColumns.call(self)
	}

	it('falls back to the source columns when the manifest sets none', () => {
		const { indexSources } = require('../../src/composables/indexSources.js')
		const source = indexSources.flows()

		const cols = tableColumns({
			columns: [],
			isNamedSource: true,
			namedSource: source,
		})

		expect(cols.length).toBeGreaterThan(0)
		expect(cols.map((c) => c.key)).toContain('name')
	})

	it('lets an explicit manifest column list win over the source', () => {
		const { indexSources } = require('../../src/composables/indexSources.js')
		const mine = [{ key: 'app', label: 'App' }]

		const cols = tableColumns({
			columns: mine,
			isNamedSource: true,
			namedSource: indexSources.flows(),
		})

		// openregister's cross-app flow list needs an `app` column the shared
		// default does not carry; overriding has to remain possible or that
		// surface loses information when it migrates.
		expect(cols).toEqual(mine)
	})

	it('is empty for an ordinary index with neither columns nor a source', () => {
		expect(tableColumns({ columns: [], isNamedSource: false, namedSource: null })).toEqual([])
	})
})

describe('a page without a schema offers its own columns in the Columns tab', () => {
	/**
	 * dossiq Tasks (entitySource tasks) drew six columns while its Columns tab
	 * said "No columns available": the tab built its switches from a schema
	 * only (REQ-CSL-COL-01 asks for a switch per shown column). These call the
	 * component's own computeds, like the block above.
	 *
	 * @param {object} ctx Fields merged over the default `this`.
	 * @return {object} The page `this` with the column computeds filled in.
	 */
	const page = (ctx) => {
		const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default
		const self = {
			register: null,
			effectiveVisibleColumns: null,
			folderSidebar: null,
			effectiveSchema: null,
			resolvedSidebar: {},
			shownTitle: 'Tasks',
			columns: [],
			isNamedSource: false,
			namedSource: null,
			...ctx,
		}
		self.activeScopeLayout = CnIndexPage.computed.activeScopeLayout.call(self)
		self.declaredColumns = CnIndexPage.computed.declaredColumns.call(self)
		self.sidebarColumnGroups = CnIndexPage.computed.sidebarColumnGroups.call(self)
		self.governedColumns = CnIndexPage.computed.governedColumns.call(self)
		self.sidebarGovernedColumnKeys = CnIndexPage.computed.sidebarGovernedColumnKeys.call(self)
		self.tableColumns = CnIndexPage.computed.tableColumns.call(self)
		return self
	}

	it('hands the named source columns to the sidebar as the first group', () => {
		const { indexSources } = require('../../src/composables/indexSources.js')
		const source = indexSources.tasks()
		const self = page({ isNamedSource: true, namedSource: source })

		expect(self.sidebarColumnGroups).toHaveLength(1)
		expect(self.sidebarColumnGroups[0].id).toBe('page-columns')
		expect(self.sidebarColumnGroups[0].label).toBe('Tasks')
		expect(self.sidebarColumnGroups[0].columns.map((c) => c.key)).toEqual(source.columns.map((c) => c.key))
	})

	it('hides a declared column the reader switched off, and keeps the others', () => {
		const columns = [{ key: 'title', label: 'Task' }, { key: 'state', label: 'State' }, { key: 'dueAt', label: 'Due' }]
		const self = page({ columns, effectiveVisibleColumns: ['title', 'dueAt'] })

		expect(self.tableColumns.map((c) => c.key)).toEqual(['title', 'dueAt'])
	})

	it('does not offer a column twice when a manifest group already names it', () => {
		const columns = [{ key: 'title', label: 'Task' }, 'state']
		const self = page({
			columns,
			resolvedSidebar: { columnGroups: [{ id: 'extra', label: 'Extra', columns: [{ key: 'state', label: 'State' }] }] },
		})

		expect(self.sidebarColumnGroups.map((g) => g.id)).toEqual(['page-columns', 'extra'])
		expect(self.sidebarColumnGroups[0].columns).toEqual([{ key: 'title', label: 'Task' }])
	})

	it('leaves a schema page to the schema properties', () => {
		const groups = [{ id: 'extra', label: 'Extra', columns: [{ key: 'x', label: 'X' }] }]
		const self = page({
			effectiveSchema: { properties: { title: { type: 'string' } } },
			columns: [{ key: 'title', label: 'Title' }],
			resolvedSidebar: { columnGroups: groups },
		})

		expect(self.sidebarColumnGroups).toBe(groups)
	})

	it('offers nothing extra for a page with neither schema nor columns', () => {
		expect(page({}).sidebarColumnGroups).toEqual([])
	})
})

describe('a named source supplies its row actions', () => {
	/**
	 * THE THIRD FIELD OF THIS ADAPTER TO BE WIRED LATE. `columns` was unread,
	 * then `addLabel` and the routes were unread, and `rowActions` was unread
	 * after both were fixed. The source declared an Edit action for every flow
	 * list in the fleet and no page ever showed it.
	 *
	 * Same shape as the columns test, for the same reason: this calls the
	 * component's OWN computed. Asserting that the SOURCE exposes `rowActions`
	 * would have passed at every point in that history.
	 *
	 * @param {object} ctx Fields merged over the default `this` for the computed.
	 * @return {Array<object>} The resolved row actions.
	 */
	const mergedActions = (ctx) => {
		const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default
		return CnIndexPage.computed.mergedActions.call({
			$router: null,
			rowKey: 'id',
			effectiveCustomComponents: {},
			defaultActions: [],
			actions: [],
			isNamedSource: false,
			namedSource: null,
			...ctx,
		})
	}

	it('falls back to the source row actions when the manifest declares none', () => {
		const { indexSources } = require('../../src/composables/indexSources.js')
		const source = indexSources.flows()

		const acts = mergedActions({ isNamedSource: true, namedSource: source })

		// No `effectiveRegistry` in this context: 'runFlowHandler' resolves to
		// nothing, so the source's "Force run" entry is dropped (see "a
		// source-declared action with an unresolvable handler" below) and
		// only its one function-handler action (Edit) survives.
		expect(acts.length).toBe(1)
		expect(acts[0].label).toBe('Edit')
	})

	it('lets an explicit manifest action list win over the source', () => {
		const { indexSources } = require('../../src/composables/indexSources.js')
		const mine = [{ id: 'archive', label: 'Archive' }]

		const acts = mergedActions({
			actions: mine,
			isNamedSource: true,
			namedSource: indexSources.flows(),
		})

		expect(acts.map((a) => a.label)).toEqual(['Archive'])
	})

	it('adds nothing for an ordinary index with neither actions nor a source', () => {
		expect(mergedActions({})).toEqual([])
	})

	/**
	 * Pinned because it is the reason hermiq's "exactly one row action" test
	 * stays fixme: a source can ADD an action but cannot say "these and no
	 * others". The built-ins arrive through `defaultActions` and are suppressed
	 * with the `show*Action` toggles, not from here.
	 */
	it('merges with the built-ins rather than replacing them', () => {
		const { indexSources } = require('../../src/composables/indexSources.js')

		const acts = mergedActions({
			isNamedSource: true,
			namedSource: indexSources.flows(),
			defaultActions: [{ id: 'view', label: 'View' }],
		})

		expect(acts.map((a) => a.label)).toEqual(['Edit', 'View'])
	})
})

describe('a source-declared action with an unresolvable handler is dropped', () => {
	/**
	 * `flowsSource()`'s "Force run" entry names `handler: 'runFlowHandler'` —
	 * a registry entry the CONSUMING APP supplies, since this source is
	 * shared across apps and cannot import one app's handler. An app that
	 * never registers it must not get a menu item that silently does nothing
	 * on click: unlike a manifest action's `handler: 'emit'`/`'none'`, there is
	 * no page listening for a bare `@action` event here.
	 */
	const mergedActions = (ctx) => {
		const CnIndexPage = require('../../src/components/CnIndexPage/CnIndexPage.vue').default
		return CnIndexPage.computed.mergedActions.call({
			$router: null,
			rowKey: 'id',
			effectiveCustomComponents: {},
			effectiveRegistry: {},
			defaultActions: [],
			actions: [],
			isNamedSource: true,
			...ctx,
		})
	}

	it('hides the action when the app registers nothing', () => {
		const { indexSources } = require('../../src/composables/indexSources.js')

		const acts = mergedActions({ namedSource: indexSources.flows() })

		expect(acts.map((a) => a.id)).not.toContain('run')
		expect(acts.map((a) => a.label)).not.toContain('Force run')
	})

	it('calls the registered function with { actionId, item } once the app supplies one', () => {
		const { indexSources } = require('../../src/composables/indexSources.js')
		const runFlowHandler = jest.fn()

		const acts = mergedActions({
			namedSource: indexSources.flows(),
			effectiveRegistry: { runFlowHandler },
		})

		const run = acts.find((a) => a.id === 'run')
		expect(run.label).toBe('Force run')
		expect(typeof run.handler).toBe('function')

		const row = { id: 'f1' }
		run.handler(row)
		expect(runFlowHandler).toHaveBeenCalledWith({ actionId: 'run', item: row })
	})
})

describe('a named source supplies its create and navigation actions', () => {
	/**
	 * THE GAP THIS CLOSES, and it is the same one twice. #810 wired the
	 * source's `columns` and stopped there, leaving `addLabel` and the routes
	 * defined-and-never-read. Two apps' E2E caught it in the same way: after
	 * migrating their flow list off a custom page, `getByRole('button', {name:
	 * 'New flow'})` found nothing.
	 *
	 * A missing create button is not a crash. The list still renders, so the
	 * page looks finished and is simply unusable — which is why the adapter
	 * advertising a field is worth nothing until something reads it.
	 */
	const CnIndexPage = () => require('../../src/components/CnIndexPage/CnIndexPage.vue').default
	const flows = () => require('../../src/composables/indexSources.js').indexSources.flows()

	it('labels the create button from the source', () => {
		const label = CnIndexPage().computed.resolvedAddLabel.call({
			addLabel: '',
			cnTranslate: (s) => s,
			isNamedSource: true,
			namedSource: flows(),
			effectiveSchema: null,
		})
		expect(label).toBe('New flow')
	})

	it('creates by navigating to the editor, not by opening the object form dialog', () => {
		const pushed = []
		CnIndexPage().methods.onAddClick.call({
			$: { vnode: { props: {} } },
			isNamedSource: true,
			namedSource: flows(),
			$router: { push: (r) => pushed.push(r) },
			showFormDialog: true,
			$emit: () => {},
		})
		// The form dialog builds an OpenRegister object from a schema. A flow is
		// not one, so reaching it here would be the regression.
		expect(pushed).toEqual(['/flows/new'])
	})

	/**
	 * Call a row-click method against a stand-in `this` that also carries the
	 * shared routeClickedRow it delegates to.
	 *
	 * @param {string} name The method name.
	 * @param {object} self The stand-in instance fields.
	 * @param {...unknown} args The method's arguments.
	 * @return {unknown} What the method returns.
	 */
	function callRowMethod(name, self, ...args) {
		const methods = CnIndexPage().methods
		return methods[name].call({ routeClickedRow: methods.routeClickedRow, ...self }, ...args)
	}

	it('opens a clicked row in the source detail route', () => {
		const pushed = []
		callRowMethod('onRowClick', {
			selectable: false,
			rowClickToView: true,
			isNamedSource: true,
			namedSource: flows(),
			$router: { push: (r) => pushed.push(r) },
			$emit: () => {},
		})
		expect(pushed).toEqual([])

		callRowMethod('onRowClick', {
			selectable: false,
			rowClickToView: true,
			isNamedSource: true,
			namedSource: flows(),
			$router: { push: (r) => pushed.push(r) },
			$emit: () => {},
		}, { id: 'abc' })
		expect(pushed).toEqual(['/flows/abc'])
	})

	describe('a modified or middle click opens the row in a new tab', () => {
		let openSpy

		beforeEach(() => {
			openSpy = jest.spyOn(window, 'open').mockImplementation(() => null)
		})

		afterEach(() => openSpy.mockRestore())

		/**
		 * Click a row on a minimal named-source page: onRowClick for a click,
		 * onRowAuxClick for an auxclick, as the page's children wire them.
		 *
		 * @param {object} source The named source.
		 * @param {Event} event The click or auxclick event.
		 * @param {object} [extra] Extra instance fields.
		 * @return {{ pushed: Array, emitted: Array }} Router pushes and emits.
		 */
		function clickRow(source, event, extra = {}) {
			const pushed = []
			const emitted = []
			callRowMethod(event.type === 'auxclick' ? 'onRowAuxClick' : 'onRowClick', {
				selectable: false,
				isNamedSource: true,
				namedSource: source,
				rowRoute: '',
				$router: {
					push: (r) => pushed.push(r),
					resolve: (loc) => ({ href: `/apps/x${loc.path || `/${loc.name}/${loc.params.id}`}` }),
				},
				$emit: (...args) => emitted.push(args),
				...extra,
			}, { id: 'abc' }, event)
			return { pushed, emitted }
		}

		it('opens the source detailRoute in a new tab on a ctrl-click', () => {
			const event = new MouseEvent('click', { ctrlKey: true, cancelable: true })
			const { pushed, emitted } = clickRow(flows(), event)
			expect(openSpy).toHaveBeenCalledWith('/apps/x/flows/abc', '_blank', 'noopener,noreferrer')
			expect(pushed).toEqual([])
			// Marked, so the host hearing row-click does not open a second tab.
			expect(event.defaultPrevented).toBe(true)
			expect(emitted).toEqual([['row-click', { id: 'abc' }, event]])
		})

		it('opens rowRoute in a new tab on a middle click, emitting row-aux-click', () => {
			const event = new MouseEvent('auxclick', { button: 1, cancelable: true })
			const { pushed, emitted } = clickRow(flows(), event, { rowRoute: 'FlowDetail' })
			expect(openSpy).toHaveBeenCalledWith('/apps/x/FlowDetail/abc', '_blank', 'noopener,noreferrer')
			expect(pushed).toEqual([])
			expect(emitted).toEqual([['row-aux-click', { id: 'abc' }, event]])
		})

		it('uses the source rowTarget for a new tab, and openRow for a plain click', () => {
			const openRow = jest.fn()
			const source = { openRow, rowTarget: (row) => `https://example.test/tasks/${row.id}` }
			clickRow(source, new MouseEvent('click', { metaKey: true }))
			expect(openSpy).toHaveBeenCalledWith('https://example.test/tasks/abc', '_blank', 'noopener,noreferrer')
			expect(openRow).not.toHaveBeenCalled()

			clickRow(source, new MouseEvent('click'))
			expect(openRow).toHaveBeenCalledWith({ id: 'abc' })
			expect(openSpy).toHaveBeenCalledTimes(1)
		})

		it('opens the row in place on a modified click when the source can only openRow', () => {
			const openRow = jest.fn()
			clickRow({ openRow, detailRoute: '/flows' }, new MouseEvent('click', { ctrlKey: true }))
			expect(openRow).toHaveBeenCalledWith({ id: 'abc' })
			expect(openSpy).not.toHaveBeenCalled()
		})

		it('ignores a middle click when the source can only openRow', () => {
			const openRow = jest.fn()
			clickRow({ openRow }, new MouseEvent('auxclick', { button: 1 }))
			expect(openRow).not.toHaveBeenCalled()
			expect(openSpy).not.toHaveBeenCalled()
		})
	})

	it('leaves an explicit @add listener in charge', () => {
		const pushed = []
		let emitted = null
		CnIndexPage().methods.onAddClick.call({
			$: { vnode: { props: { onAdd: () => {} } } },
			isNamedSource: true,
			namedSource: flows(),
			$router: { push: (r) => pushed.push(r) },
			showFormDialog: true,
			$emit: (e) => {
				emitted = e
			},
		})
		expect(emitted).toBe('add')
		expect(pushed).toEqual([])
	})
})

describe('a named-source page renders only the actions that can work', () => {
	/**
	 * THE FIVE-ACTION MENU. On dossiq's /flows the row menu carried Edit /
	 * View / Edit / Copy / Delete, and three of the five were broken: the
	 * source's Edit had an `action` key nothing read, View emitted into a
	 * page with nowhere to go, and the second Edit opened the schema form
	 * modal — which a schemaless source can only ever render EMPTY. Copy and
	 * Delete confirmed into an emit nobody listened to.
	 *
	 * The contract now: the source declares ONE Edit that navigates, and the
	 * built-ins default to what the source implements — no View (the detail
	 * page IS the view), no form Edit, Copy/Delete only over a source hook.
	 */
	const CnIndexPage = () => require('../../src/components/CnIndexPage/CnIndexPage.vue').default
	const flows = () => require('../../src/composables/indexSources.js').indexSources.flows()
	const tasks = () => require('../../src/composables/indexSources.js').indexSources.tasks()

	const defaultActions = (ctx) => CnIndexPage().computed.defaultActions.call({
		hasExplicitProp: () => false,
		showViewAction: true,
		showEditAction: true,
		showCopyAction: true,
		showDeleteAction: true,
		editOpensDetail: false,
		isNamedSource: false,
		namedSource: null,
		...ctx,
	})

	it('suppresses View and the form Edit, and keeps Copy/Delete over the source hooks', () => {
		const labels = defaultActions({ isNamedSource: true, namedSource: flows() })
			.map((a) => a.label)
		// The flows source implements copyRow and deleteRow, so with its own
		// Edit merged in front the full menu is exactly Edit / Copy / Delete.
		expect(labels).toEqual(['Copy', 'Delete'])
	})

	it('renders no built-in Copy/Delete for a source without the hooks', () => {
		const labels = defaultActions({ isNamedSource: true, namedSource: tasks() })
			.map((a) => a.label)
		expect(labels).toEqual([])
	})

	it('lets an explicitly passed prop win over the contract, both ways', () => {
		const explicit = (name) => (asked) => asked === name
		expect(defaultActions({
			isNamedSource: true,
			namedSource: flows(),
			hasExplicitProp: explicit('showViewAction'),
		}).map((a) => a.label)).toEqual(['View', 'Copy', 'Delete'])

		expect(defaultActions({
			isNamedSource: true,
			namedSource: flows(),
			hasExplicitProp: explicit('showDeleteAction'),
			showDeleteAction: false,
		}).map((a) => a.label)).toEqual(['Copy'])
	})

	it('keeps every built-in on an ordinary object index', () => {
		const labels = defaultActions({}).map((a) => a.label)
		expect(labels).toEqual(['View', 'Edit', 'Copy', 'Delete'])
	})
})

describe('the source Edit action navigates', () => {
	const CnIndexPage = () => require('../../src/components/CnIndexPage/CnIndexPage.vue').default
	const flows = () => require('../../src/composables/indexSources.js').indexSources.flows()

	it('resolves the source\'s `action: "open"` to a live handler', () => {
		const opened = []
		const acts = CnIndexPage().computed.mergedActions.call({
			$router: null,
			rowKey: 'id',
			effectiveCustomComponents: {},
			defaultActions: [],
			actions: [],
			isNamedSource: true,
			namedSource: flows(),
			openSourceRow: (row) => opened.push(row),
		})

		// No `effectiveRegistry` in this context: 'runFlowHandler' resolves to
		// nothing, so "Force run" is dropped and only Edit survives.
		expect(acts.map((a) => a.label)).toEqual(['Edit'])
		// The defect this pins: the action carried `action: 'open'`, dispatch
		// read only `handler`/`type`, and the entry rendered dead in the menu.
		expect(typeof acts[0].handler).toBe('function')
		acts[0].handler({ id: 'f1' })
		expect(opened).toEqual([{ id: 'f1' }])
	})

	it('opens through the source detail route and hands the host the last word', () => {
		const pushed = []
		const emitted = []
		CnIndexPage().methods.openSourceRow.call({
			isNamedSource: true,
			namedSource: flows(),
			$router: { push: (r) => pushed.push(r) },
			$emit: (event, payload) => emitted.push([event, payload]),
		}, { id: 'f1' })

		// The source's fallback navigation fires first...
		expect(pushed).toEqual(['/flows/f1'])
		// ...and `edit-open` is emitted AFTER it, so a host that configured a
		// row target (config.rowRoute via CnPageRenderer.onRowOpen) pushes
		// last and wins.
		expect(emitted).toEqual([['edit-open', { id: 'f1' }]])
	})
})

describe('the built-in dialogs confirm through the source hooks', () => {
	const CnIndexPage = () => require('../../src/components/CnIndexPage/CnIndexPage.vue').default

	it('routes a confirmed delete to the source, in the page scope', async () => {
		const deleteRow = jest.fn().mockResolvedValue()
		const results = []
		const emitted = []
		await CnIndexPage().methods.onSingleDeleteConfirm.call({
			isNamedSource: true,
			namedSource: { deleteRow },
			actionTargetItem: { id: 'f1', name: 'Intake' },
			sourceConfig: { app: 'dossiq' },
			setSingleDeleteResult: (r) => results.push(r),
			$emit: (event, payload) => emitted.push([event, payload]),
		}, 'f1')

		expect(deleteRow).toHaveBeenCalledWith({ id: 'f1', name: 'Intake' }, { app: 'dossiq' })
		expect(results).toEqual([{ success: true }])
		expect(emitted).toEqual([['delete', 'f1']])
	})

	it('surfaces a failed delete in the dialog instead of reporting success', async () => {
		const results = []
		await CnIndexPage().methods.onSingleDeleteConfirm.call({
			isNamedSource: true,
			namedSource: { deleteRow: jest.fn().mockRejectedValue(new Error('Forbidden')) },
			actionTargetItem: { id: 'f1' },
			sourceConfig: {},
			setSingleDeleteResult: (r) => results.push(r),
			$emit: () => {},
		}, 'f1')

		expect(results).toEqual([{ error: 'Forbidden' }])
	})

	it('routes a confirmed copy to the source with the chosen name', async () => {
		const copyRow = jest.fn().mockResolvedValue({ id: 'copy-1' })
		const results = []
		const emitted = []
		await CnIndexPage().methods.onSingleCopyConfirm.call({
			isNamedSource: true,
			namedSource: { copyRow },
			actionTargetItem: { id: 'f1', name: 'Intake' },
			sourceConfig: { app: 'dossiq' },
			setSingleCopyResult: (r) => results.push(r),
			$emit: (event, payload) => emitted.push([event, payload]),
		}, { id: 'f1', newName: 'Intake (copy)' })

		expect(copyRow).toHaveBeenCalledWith({ id: 'f1', name: 'Intake' }, 'Intake (copy)', { app: 'dossiq' })
		expect(results).toEqual([{ success: true }])
		expect(emitted).toEqual([['copy', { id: 'f1', newName: 'Intake (copy)' }]])
	})

	it('still emits for a source without hooks, so a listening host keeps working', async () => {
		const emitted = []
		await CnIndexPage().methods.onSingleDeleteConfirm.call({
			isNamedSource: true,
			namedSource: {},
			selfActions: { handleSingleDelete: async () => false },
			$emit: (event, payload) => emitted.push([event, payload]),
		}, 't1')

		expect(emitted).toEqual([['delete', 't1']])
	})
})
