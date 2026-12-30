/**
 * Tests for the unified actions dispatcher.
 *
 * Covers REQ-MVR-011 (manifest-v2-renderer):
 * - handler type calls handler fn
 * - missing handler warns
 * - absent type treated as handler
 * - open-modal calls openModal
 * - open-modal unknown target warns
 * - open-page calls router.push with name
 * - navigate calls router.push with target
 * - absent router warns for open-page/navigate
 */

const { dispatchAction, buildOnSuccessRoute, hasActionTargetTokens, savedObjectId, resolveObjectOpType } = require('../../src/utils/actionsDispatcher.js')

describe('dispatchAction — handler type', () => {
	it('calls the handler function with spread args', () => {
		const openDialog = jest.fn()
		dispatchAction(
			{ type: 'handler', handler: 'openDialog', args: ['confirm'] },
			{ handlers: { openDialog } },
		)
		expect(openDialog).toHaveBeenCalledWith('confirm')
	})

	it('calls handler with empty args when args is absent', () => {
		const fn = jest.fn()
		dispatchAction(
			{ type: 'handler', handler: 'fn' },
			{ handlers: { fn } },
		)
		expect(fn).toHaveBeenCalledWith()
	})

	it('missing handler emits console.warn and does NOT throw', () => {
		const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		expect(() => {
			dispatchAction(
				{ handler: 'missingFn' },
				{ handlers: {} },
			)
		}).not.toThrow()
		expect(warnSpy).toHaveBeenCalled()
		warnSpy.mockRestore()
	})

	it('absent type is treated as "handler" (v1 backward compatibility)', () => {
		const fn = jest.fn()
		dispatchAction(
			{ handler: 'fn', args: [1, 2] },
			{ handlers: { fn } },
		)
		expect(fn).toHaveBeenCalledWith(1, 2)
	})
})

describe('dispatchAction — open-modal type', () => {
	it('calls openModal with key and props', () => {
		const openModal = jest.fn()
		dispatchAction(
			{ type: 'open-modal', target: 'confirm-archive', props: { title: 'Archive?' } },
			{
				registry: { 'confirm-archive': { kind: 'modal', component: {} } },
				openModal,
			},
		)
		expect(openModal).toHaveBeenCalledWith('confirm-archive', { title: 'Archive?' })
	})

	it('calls openModal with empty props when props is absent', () => {
		const openModal = jest.fn()
		dispatchAction(
			{ type: 'open-modal', target: 'my-modal' },
			{
				registry: { 'my-modal': { kind: 'modal', component: {} } },
				openModal,
			},
		)
		expect(openModal).toHaveBeenCalledWith('my-modal', {})
	})

	it('warns and does NOT call openModal when target not in registry', () => {
		const openModal = jest.fn()
		const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		dispatchAction(
			{ type: 'open-modal', target: 'does-not-exist' },
			{ registry: {}, openModal },
		)
		expect(openModal).not.toHaveBeenCalled()
		expect(warnSpy).toHaveBeenCalled()
		warnSpy.mockRestore()
	})

	it('warns when target entry has wrong kind', () => {
		const openModal = jest.fn()
		const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		dispatchAction(
			{ type: 'open-modal', target: 'my-page' },
			{
				registry: { 'my-page': { kind: 'page', component: {} } },
				openModal,
			},
		)
		expect(openModal).not.toHaveBeenCalled()
		expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('modal'))
		warnSpy.mockRestore()
	})
})

describe('dispatchAction — open-page type', () => {
	it('calls router.push with { name: target }', () => {
		const push = jest.fn()
		dispatchAction(
			{ type: 'open-page', target: 'meetings-index' },
			{ router: { push } },
		)
		expect(push).toHaveBeenCalledWith({ name: 'meetings-index' })
	})

	it('warns and does NOT throw when router is absent', () => {
		const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		expect(() => {
			dispatchAction({ type: 'open-page', target: 'home' }, {})
		}).not.toThrow()
		expect(warnSpy).toHaveBeenCalled()
		warnSpy.mockRestore()
	})
})

describe('dispatchAction — navigate type', () => {
	it('calls router.push with target string', () => {
		const push = jest.fn()
		dispatchAction(
			{ type: 'navigate', target: '/apps/decidesk/settings' },
			{ router: { push } },
		)
		expect(push).toHaveBeenCalledWith('/apps/decidesk/settings')
	})

	// REGRESSION. A target is a URL exactly as `url` is, and it was the only
	// one that did not run the token grammar — so dossiq's flow-runs button
	// navigated to `?subjectUuid={objectId}`, those characters literally.
	it('interpolates the token grammar into the target', () => {
		const push = jest.fn()
		const tokenCtx = { objectId: 'abc-123', object: { status: 'open' } }

		dispatchAction(
			{ type: 'navigate', target: '/flows/runs?subjectUuid={objectId}' },
			{ router: { push }, tokenCtx },
		)
		expect(push).toHaveBeenCalledWith('/flows/runs?subjectUuid=abc-123')

		dispatchAction(
			{ type: 'navigate', target: '/flows/runs?subjectUuid=@objectId' },
			{ router: { push }, tokenCtx },
		)
		expect(push).toHaveBeenCalledWith('/flows/runs?subjectUuid=abc-123')
	})

	it('leaves a target alone when it carries no token, object form included', () => {
		const push = jest.fn()
		dispatchAction({ type: 'navigate', target: '/plain' }, { router: { push }, tokenCtx: { objectId: 'x' } })
		expect(push).toHaveBeenCalledWith('/plain')
	})

	it('calls router.push with route location object', () => {
		const push = jest.fn()
		const location = { path: '/custom', query: { tab: 'general' } }
		dispatchAction(
			{ type: 'navigate', target: location },
			{ router: { push } },
		)
		expect(push).toHaveBeenCalledWith(location)
	})

	it('warns and does NOT throw when router is absent', () => {
		const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		expect(() => {
			dispatchAction({ type: 'navigate', target: '/foo' }, {})
		}).not.toThrow()
		expect(warnSpy).toHaveBeenCalled()
		warnSpy.mockRestore()
	})

	// REGRESSION. vue-router accepts an absolute URL as a PATH, so pushing
	// `https://www.youtube.com/watch?v=X` matched no route and landed on the
	// app's fallback page carrying the URL's own query string — which reads as
	// the app swallowing the link.
	describe('an external target never reaches the router', () => {
		let openSpy

		beforeEach(() => {
			openSpy = jest.spyOn(window, 'open').mockImplementation(() => {})
		})

		afterEach(() => openSpy.mockRestore())

		it.each([
			['https://www.youtube.com/watch?v=MM60juTPkSM'],
			['http://example.test/a'],
			['//example.test/a'],
			['mailto:someone@example.test'],
			['tel:+3110000000'],
		])('opens %s in a new tab instead of pushing it', (target) => {
			const push = jest.fn()
			dispatchAction({ type: 'navigate', target }, { router: { push } })
			expect(push).not.toHaveBeenCalled()
			expect(openSpy).toHaveBeenCalledWith(target, '_blank', 'noopener,noreferrer')
		})

		it('still routes an in-app path, including one holding a query', () => {
			const push = jest.fn()
			dispatchAction({ type: 'navigate', target: '/dogs?v=1' }, { router: { push } })
			expect(push).toHaveBeenCalledWith('/dogs?v=1')
			expect(openSpy).not.toHaveBeenCalled()
		})

		it('needs no router at all for an external target', () => {
			const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
			dispatchAction({ type: 'navigate', target: 'https://example.test' }, {})
			expect(openSpy).toHaveBeenCalled()
			expect(warnSpy).not.toHaveBeenCalled()
			warnSpy.mockRestore()
		})
	})
})

describe('isExternalActionTarget', () => {
	const { isExternalActionTarget } = require('../../src/utils/actionsDispatcher.js')

	it.each([
		['https://example.test', true],
		['HTTP://EXAMPLE.TEST', true],
		['//example.test', true],
		['mailto:a@b.test', true],
		['tel:+31', true],
		['geo:0,0?q=Dorpsstraat%201', true],
		['/dogs', false],
		['dogs/1', false],
		['', false],
		[undefined, false],
		[{ path: '/dogs' }, false],
		// Allowlisted schemes only — a generic `<scheme>://` match would also
		// classify javascript: as external, landing it in an anchor href.
		['javascript://%0aalert(1)', false],
		['javascript:alert(1)', false],
		['ftp://example.test', false],
	])('%s → %s', (target, expected) => {
		expect(isExternalActionTarget(target)).toBe(expected)
	})
})

/**
 * object-op — declarative OpenRegister mutation dispatch (ADR-049 /
 * list-widget-enrichment "Declarative row actions include an object-op
 * mutation type"). All verbs dispatch via the shared object store
 * (saveObject for patch/create, deleteObject for delete); the manifest
 * declares INTENT only — authorization-shaped fields have no effect and
 * a rejected write surfaces without local mutation (the store only
 * writes caches on success).
 */
describe('dispatchAction — object-op type', () => {
	/**
	 * Fake useObjectStore-shaped store for dispatch assertions.
	 *
	 * @param {object} [overrides] Method/state overrides.
	 * @return {object} The fake store.
	 */
	function makeStore(overrides = {}) {
		return {
			objectTypeRegistry: {},
			errors: {},
			registerObjectType: jest.fn(function(slug, schemaId, registerId) {
				this.objectTypeRegistry[slug] = {
					schema: schemaId,
					register: registerId,
					registerSlug: null,
					schemaSlug: null,
				}
			}),
			saveObject: jest.fn().mockResolvedValue({ id: '42' }),
			deleteObject: jest.fn().mockResolvedValue(true),
			...overrides,
		}
	}

	const source = { register: 'pipelinq', schema: 'case' }

	it('patch calls saveObject with the row object merged with values against the source type', async () => {
		const store = makeStore()
		const row = { id: '42', title: 'A case', status: 'open' }
		const result = await dispatchAction(
			{ type: 'object-op', op: 'patch', values: { status: 'accepted' } },
			{ objectStore: store, source, row },
		)
		expect(store.registerObjectType).toHaveBeenCalledWith('pipelinq/case', 'case', 'pipelinq')
		expect(store.saveObject).toHaveBeenCalledWith('pipelinq/case', {
			id: '42',
			title: 'A case',
			status: 'accepted',
		})
		expect(result).toEqual({ id: '42' })
	})

	it('patch fills the dynamic tokens in its values (`@now` stamps the moment)', async () => {
		const store = makeStore({ patchObject: jest.fn().mockResolvedValue({ id: '42' }) })
		const before = Date.now()
		await dispatchAction(
			{ type: 'object-op', op: 'patch', values: { checkedInAt: '@now', note: 'at the door' } },
			{ objectStore: store, source, row: { id: '42' } },
		)
		const [, id, values] = store.patchObject.mock.calls[0]
		expect(id).toBe('42')
		expect(values.note).toBe('at the door')
		expect(values.checkedInAt).not.toBe('@now')
		expect(Date.parse(values.checkedInAt)).toBeGreaterThanOrEqual(before - 1000)
	})

	it('the patch type saves its `set` fields as an object-op patch, `@user` as the signed-in user', async () => {
		window.OC = { ...(window.OC || {}), currentUser: 'jan' }
		const store = makeStore({ patchObject: jest.fn().mockResolvedValue({ id: '42' }) })
		await dispatchAction(
			{ type: 'patch', set: { status: 'open', assignee: '@user' } },
			{ objectStore: store, source, row: { id: '42', status: 'new' } },
		)
		const [type, id, values] = store.patchObject.mock.calls[0]
		expect(type).toBe('pipelinq/case')
		expect(id).toBe('42')
		expect(values.status).toBe('open')
		expect(values.assignee).toBe('jan')
	})

	it('patch reuses an already-registered type whose config matches the source', async () => {
		const store = makeStore()
		store.objectTypeRegistry = {
			case: { schema: 'case', register: 'pipelinq', registerSlug: null, schemaSlug: null },
		}
		await dispatchAction(
			{ type: 'object-op', op: 'patch', values: { status: 'won' } },
			{ objectStore: store, source, row: { id: '7' } },
		)
		expect(store.registerObjectType).not.toHaveBeenCalled()
		expect(store.saveObject).toHaveBeenCalledWith('case', { id: '7', status: 'won' })
	})

	it('delete calls deleteObject with the row id (with @self.id fallback)', async () => {
		const store = makeStore()
		const ok = await dispatchAction(
			{ type: 'object-op', op: 'delete' },
			{ objectStore: store, source, row: { '@self': { id: 'uuid-9' }, title: 'x' } },
		)
		expect(store.deleteObject).toHaveBeenCalledWith('pipelinq/case', 'uuid-9')
		expect(store.saveObject).not.toHaveBeenCalled()
		expect(ok).toBe(true)
	})

	it('create calls saveObject with values as a new object (no row required)', async () => {
		const store = makeStore()
		await dispatchAction(
			{ type: 'object-op', op: 'create', values: { title: 'New case', status: 'open' } },
			{ objectStore: store, source },
		)
		expect(store.saveObject).toHaveBeenCalledWith('pipelinq/case', { title: 'New case', status: 'open' })
	})

	it('a rejected (RBAC) write resolves to the store failure value and mutates NO local state', async () => {
		const store = makeStore({ saveObject: jest.fn().mockResolvedValue(null) })
		const row = { id: '42', status: 'open' }
		const before = JSON.parse(JSON.stringify(row))
		const result = await dispatchAction(
			{ type: 'object-op', op: 'patch', values: { status: 'accepted' } },
			{ objectStore: store, source, row },
		)
		expect(result).toBeNull()
		// The dispatcher builds a NEW payload — the caller's row is untouched.
		expect(row).toEqual(before)
	})

	it('authorization-shaped fields (role / allow) have NO effect on dispatch', async () => {
		const store = makeStore()
		await dispatchAction(
			{ type: 'object-op', op: 'patch', values: { status: 'accepted' }, role: 'admin', allow: false },
			{ objectStore: store, source, row: { id: '1', status: 'open' } },
		)
		// Dispatched exactly as without the fields — and none of them leak
		// into the payload.
		expect(store.saveObject).toHaveBeenCalledWith('pipelinq/case', { id: '1', status: 'accepted' })
	})

	it('invalid op warns and calls no store method', async () => {
		const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		const store = makeStore()
		const result = dispatchAction(
			{ type: 'object-op', op: 'truncate' },
			{ objectStore: store, source, row: { id: '1' } },
		)
		expect(result).toBeUndefined()
		expect(store.saveObject).not.toHaveBeenCalled()
		expect(store.deleteObject).not.toHaveBeenCalled()
		expect(warnSpy).toHaveBeenCalled()
		warnSpy.mockRestore()
	})

	it('warns and does NOT throw when objectStore / source / row are missing', () => {
		const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		expect(() => {
			dispatchAction({ type: 'object-op', op: 'patch', values: {} }, {})
		}).not.toThrow()
		expect(() => {
			dispatchAction({ type: 'object-op', op: 'patch', values: {} }, { objectStore: makeStore() })
		}).not.toThrow()
		expect(() => {
			dispatchAction({ type: 'object-op', op: 'patch', values: {} }, { objectStore: makeStore(), source })
		}).not.toThrow()
		expect(warnSpy).toHaveBeenCalledTimes(3)
		warnSpy.mockRestore()
	})
})

describe('dispatchAction — export (export launcher, Wave 1)', () => {
	it('opens the export launcher via context.openExport with the full action', () => {
		const openExport = jest.fn()
		const action = {
			id: 'report-export',
			label: 'Export report',
			type: 'export',
			entities: [{ id: 'leads', label: 'Leads' }],
			formats: ['excel', 'csv', 'json'],
			handler: 'exportReport',
		}
		dispatchAction(action, { openExport })
		expect(openExport).toHaveBeenCalledWith(action)
	})

	it('warns and no-ops when context.openExport is missing', () => {
		const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
		expect(() => {
			dispatchAction({ type: 'export', entities: [], formats: [] }, {})
		}).not.toThrow()
		expect(warnSpy).toHaveBeenCalled()
		warnSpy.mockRestore()
	})
})

describe('hasActionTargetTokens', () => {
	it.each([
		['/items/@objectId', true],
		['/items/{objectId}', true],
		['/p/@object.slug', true],
		['/q?period=@workspace.period', true],
		['/q?x=@page.x', true],
		['/q?c=@config.key', true],
		['/q?f=@range.from', true],
		['mailto:info@example.nl', false],
		['https://social.example/@handle', false],
		['/docs/{section}', false],
		['', false],
		[undefined, false],
	])('%s → %s', (target, expected) => {
		expect(hasActionTargetTokens(target)).toBe(expected)
	})
})

describe('savedObjectId', () => {
	it('prefers top-level id, then uuid, then @self.id', () => {
		expect(savedObjectId({ id: '1', uuid: 'u', '@self': { id: 's' } })).toBe('1')
		expect(savedObjectId({ uuid: 'u', '@self': { id: 's' } })).toBe('u')
		expect(savedObjectId({ '@self': { id: 's' } })).toBe('s')
	})

	it('returns null when no id is present or the input is not an object', () => {
		expect(savedObjectId({})).toBeNull()
		expect(savedObjectId(null)).toBeNull()
		expect(savedObjectId('nope')).toBeNull()
	})
})

describe('buildOnSuccessRoute (#91)', () => {
	it('string form → { name, params: { id } } from the saved id', () => {
		expect(buildOnSuccessRoute('Leads', { id: 'lead-9' })).toEqual({
			name: 'Leads',
			params: { id: 'lead-9' },
		})
	})

	it('string form with a route that has no :id param still works (extra param ignored by vue-router)', () => {
		// The bare-name/no-id-in-record case yields an empty params bag —
		// identical to the pre-#91 `{ name }` push (backward compatible).
		expect(buildOnSuccessRoute('Leads', {})).toEqual({ name: 'Leads', params: {} })
	})

	it('object form names the id param via paramField (default id)', () => {
		expect(buildOnSuccessRoute({ name: 'CaseDetail', paramField: 'caseId' }, { id: 'c-1' })).toEqual({
			name: 'CaseDetail',
			params: { caseId: 'c-1' },
		})
		expect(buildOnSuccessRoute({ name: 'CaseDetail' }, { id: 'c-1' })).toEqual({
			name: 'CaseDetail',
			params: { id: 'c-1' },
		})
	})

	it('object form with objectParam also passes the whole saved object', () => {
		const saved = { id: 'c-1', title: 'Case' }
		expect(buildOnSuccessRoute({ name: 'CaseDetail', objectParam: 'object' }, saved)).toEqual({
			name: 'CaseDetail',
			params: { id: 'c-1', object: saved },
		})
	})

	it('reads the id from uuid / @self.id when there is no top-level id', () => {
		expect(buildOnSuccessRoute('Leads', { uuid: 'u-2' })).toEqual({ name: 'Leads', params: { id: 'u-2' } })
		expect(buildOnSuccessRoute('Leads', { '@self': { id: 's-3' } })).toEqual({ name: 'Leads', params: { id: 's-3' } })
	})

	it('returns null when no route name is resolvable', () => {
		expect(buildOnSuccessRoute('', { id: '1' })).toBeNull()
		expect(buildOnSuccessRoute({}, { id: '1' })).toBeNull()
		expect(buildOnSuccessRoute(null, { id: '1' })).toBeNull()
	})
})

describe('resolveObjectOpType — schema-title-to-slug (defect 7)', () => {
	function fakeStore(registry = {}) {
		return {
			objectTypeRegistry: registry,
			registerObjectType: jest.fn(function(slug, schema, register) {
				this.objectTypeRegistry[slug] = { schema, register }
			}),
		}
	}

	it('kebab-cases a PascalCase $ref schema title before registering/resolving', () => {
		const store = fakeStore()
		const type = resolveObjectOpType(store, { register: 'learniq', schema: 'ReportPeriod' })
		expect(type).toBe('learniq/report-period')
		expect(store.registerObjectType).toHaveBeenCalledWith('learniq/report-period', 'report-period', 'learniq')
	})

	it('leaves an already-kebab schema slug untouched', () => {
		const store = fakeStore()
		const type = resolveObjectOpType(store, { register: 'crm', schema: 'lead' })
		expect(type).toBe('crm/lead')
	})

	it('matches an existing registration keyed by the raw register/schema pair', () => {
		const store = fakeStore({ 'crm/lead': { register: 'crm', schema: 'lead' } })
		const type = resolveObjectOpType(store, { register: 'crm', schema: 'lead' })
		expect(type).toBe('crm/lead')
		expect(store.registerObjectType).not.toHaveBeenCalled()
	})

	it('matches an existing registration via the canonical registerSlug/schemaSlug hint', () => {
		const store = fakeStore({
			'my-alias': { register: 99, schema: 42, registerSlug: 'learniq', schemaSlug: 'report-period' },
		})
		const type = resolveObjectOpType(store, { register: 'learniq', schema: 'ReportPeriod' })
		expect(type).toBe('my-alias')
		expect(store.registerObjectType).not.toHaveBeenCalled()
	})

	it('passes a numeric schema id through unchanged', () => {
		const store = fakeStore()
		const type = resolveObjectOpType(store, { register: 'learniq', schema: 85 })
		expect(type).toBe('learniq/85')
	})
})
