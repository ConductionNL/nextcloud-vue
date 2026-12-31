/**
 * #1265: a `detail` / `dashboard` page whose body comes from ADR-036
 * page-level `widgets[]` keeps its typed component (header, actions,
 * sidebar, states). The widgets render in the typed page's `body` slot,
 * still fed by the renderer's live-context holder, and the auto Data +
 * Related body (whose integrations fan out to endpoints) stays off.
 */

const { reactive, h } = require('vue')

const mockState = reactive({ objects: {}, schemas: {} })

const mockStore = {
	objectTypeRegistry: {},
	registerObjectType: jest.fn((slug) => {
		mockStore.objectTypeRegistry = { ...mockStore.objectTypeRegistry, [slug]: {} }
	}),
	getObject: (type, id) => mockState.objects[type]?.[id] || null,
	getSchema: (type) => mockState.schemas[type] || null,
	fetchObject: jest.fn(async (type, id) => {
		const data = { id, title: 'Hello', '@self': { id } }
		mockState.objects = { ...mockState.objects, [type]: { ...(mockState.objects[type] || {}), [id]: data } }
		return data
	}),
	fetchSchema: jest.fn(async (type) => {
		const schema = { title: 'Publication', properties: { title: { type: 'string' } } }
		mockState.schemas = { ...mockState.schemas, [type]: schema }
		return schema
	}),
	subscribe: jest.fn(async (type, id) => ({ _livePlugin: true, type, id })),
	unsubscribe: jest.fn(),
}

jest.mock('../../src/store/index.js', () => ({
	__esModule: true,
	useObjectStore: () => mockStore,
	createObjectStore: () => () => mockStore,
}))

const { mount } = require('@vue/test-utils')
const CnPageRenderer = require('../../src/components/CnPageRenderer/CnPageRenderer.vue').default
const { defaultPageTypes } = require('../../src/components/CnPageRenderer/pageTypes.js')

/**
 * Wait until `ready()` holds: the typed page loads as an async component.
 *
 * @param {() => boolean} ready Condition to wait for.
 * @return {Promise<void>}
 */
async function settle(ready) {
	for (let i = 0; i < 400 && !ready(); i++) {
		await new Promise((resolve) => setTimeout(resolve, 10))
	}
}

const LiveStub = {
	name: 'LiveStub',
	props: { objectData: { type: Object, default: null } },
	render() {
		return h('div', { class: 'live-stub' }, this.objectData ? this.objectData.title : 'none')
	},
}

const BODY = [{ widgetKey: 'live-stub', slot: 'body', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 2 }]

function manifest(page) {
	return {
		$schema: 'https://example/app-manifest-v2.schema.json',
		pages: [page],
	}
}

function mountRenderer(m, routeName, props = {}) {
	return mount(CnPageRenderer, {
		propsData: { manifest: m, ...props },
		provide: {
			cnRegistry: { 'live-stub': { kind: 'widget', component: LiveStub } },
			cnTranslate: (k) => k,
		},
		mocks: {
			$route: reactive({ name: routeName, params: { id: 'pub-1' } }),
			$router: { push: jest.fn() },
		},
	})
}

beforeEach(() => {
	jest.clearAllMocks()
	mockState.objects = {}
	mockState.schemas = {}
	mockStore.objectTypeRegistry = {}
})

describe('CnPageRenderer: page-level body widgets inside the typed page (#1265)', () => {
	it('a detail page mounts CnDetailPage and hosts the body widgets in its body slot', async () => {
		const w = mountRenderer(manifest({
			id: 'publication-detail',
			route: '/publications/:id',
			type: 'detail',
			title: 'Publication',
			config: { register: 'publication', schema: 'publication' },
			widgets: BODY,
		}), 'publication-detail')
		await settle(() => w.find('[data-testid="cn-detail-page-body-slot"] .live-stub').exists() && w.find('.live-stub').text() === 'Hello')

		const page = w.find('.cn-detail-page')
		expect(page.exists()).toBe(true)
		const body = page.find('[data-testid="cn-detail-page-body-slot"]')
		expect(body.exists()).toBe(true)
		// Still fed by the renderer's live-context holder.
		expect(body.find('.live-stub').text()).toBe('Hello')
		expect(w.findAll('.live-stub')).toHaveLength(1)
		// The body slot owns the body: no auto Data + Related grid beside it.
		expect(page.find('.cn-detail-page__grid').exists()).toBe(false)
		expect(w.findComponent({ name: 'CnRelatedObjectsWidget' }).exists()).toBe(false)
		// The typed page gets no slot-shaped entries as its own widgets.
		expect(w.findComponent({ name: 'CnDetailPage' }).props('widgets')).toEqual([])
		w.unmount()
	})

	it('a dashboard page mounts CnDashboardPage with its header and the body widgets', async () => {
		const w = mountRenderer(manifest({
			id: 'dashboard',
			route: '/',
			type: 'dashboard',
			title: 'Overview',
			config: {},
			widgets: BODY,
		}), 'dashboard')
		await settle(() => w.find('[data-testid="cn-dashboard-page-body-slot"] .live-stub').exists())

		const page = w.findComponent({ name: 'CnDashboardPage' })
		expect(page.exists()).toBe(true)
		expect(page.text()).toContain('Overview')
		const body = page.find('[data-testid="cn-dashboard-page-body-slot"]')
		expect(body.exists()).toBe(true)
		expect(body.find('.live-stub').exists()).toBe(true)
		// No "No widgets configured" empty state next to the hosted body.
		expect(page.find('.cn-dashboard-page__empty').exists()).toBe(false)
		w.unmount()
	})

	it('an app-replaced detail page type keeps the widgets as the body', async () => {
		const Replacement = { name: 'MyDetail', render: () => h('div', { class: 'my-detail' }, 'mine') }
		const w = mountRenderer(manifest({
			id: 'publication-detail',
			route: '/publications/:id',
			type: 'detail',
			title: 'Publication',
			config: { register: 'publication', schema: 'publication' },
			widgets: BODY,
		}), 'publication-detail', { pageTypes: { ...defaultPageTypes, detail: Replacement } })
		await settle(() => w.find('.live-stub').exists())

		expect(w.find('.my-detail').exists()).toBe(false)
		expect(w.find('.live-stub').exists()).toBe(true)
		w.unmount()
	})

	it('a converted page keeps the widgets its side column names, out of the body grid (#3734)', async () => {
		const side = { id: 'side-note', type: 'live-stub', title: 'Note' }
		const w = mountRenderer(manifest({
			id: 'publication-detail',
			route: '/publications/:id',
			type: 'detail',
			title: 'Publication',
			config: { register: 'publication', schema: 'publication', sideColumn: ['side-note'], widgets: [side] },
			widgets: BODY,
		}), 'publication-detail')
		await settle(() => w.find('[data-testid="cn-detail-page-body-slot"] .live-stub').exists())

		const detail = w.findComponent({ name: 'CnDetailPage' })
		// The side column's definitions reach the typed page, so it finds them by id.
		expect(detail.props('widgets')).toEqual([side])
		expect(detail.vm.declaredSideWidgets.map((widget) => widget.id)).toEqual(['side-note'])
		// The body grid still draws only the page-level body widget.
		const body = w.find('[data-testid="cn-detail-page-body-slot"]')
		expect(body.findAll('.live-stub')).toHaveLength(1)
		w.unmount()
	})

	it('a page without body widgets still mounts CnDetailPage without a body slot', async () => {
		const w = mountRenderer(manifest({
			id: 'publication-detail',
			route: '/publications/:id',
			type: 'detail',
			title: 'Publication',
			config: { register: 'publication', schema: 'publication' },
		}), 'publication-detail')
		await settle(() => w.find('.cn-detail-page').exists())

		expect(w.find('.cn-detail-page').exists()).toBe(true)
		expect(w.find('[data-testid="cn-detail-page-body-slot"]').exists()).toBe(false)
		w.unmount()
	})
})
