/**
 * Tests for CnCollectivesTab — bespoke sidebar tab for the `collectives`
 * integration.
 *
 * Covers:
 *  - empty-state with "Open Knowledge" CTA when the provider returns no rows;
 *  - row rendering: title, emoji, collective group header;
 *  - markdown preview (safe subset) that folds when long (Show more / Show less);
 *  - the `[or:{uuid}]` marker is stripped from a slug-as-title fallback;
 *  - graceful degradation when the provider returns 503;
 *  - generic-error path when fetch throws.
 */

const { flushPromises, mount } = require('@vue/test-utils')
const CnCollectivesTab = require('../CnCollectivesTab.vue').default

const DEFAULT_PROPS = {
	objectId: 'obj-1',
	register: 'reg',
	schema: 'schema',
}

function makePage(overrides = {}) {
	return {
		id: 1,
		title: 'Onboarding handbook',
		url: '/index.php/apps/collectives/team/onboarding-handbook',
		data: {
			id: 1,
			slug: 'onboarding-handbook',
			emoji: '📘',
			last_user_id: 'alice',
		},
		...overrides,
	}
}

describe('CnCollectivesTab', () => {
	beforeEach(() => {
		global.fetch = jest.fn()
	})

	afterEach(() => {
		delete global.fetch
	})

	it('renders the empty state with an "Open Knowledge" CTA when no pages', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: [] }) })
		const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()
		expect(wrapper.text()).toContain('No Knowledge pages linked yet')
		expect(wrapper.text()).toContain('Open Knowledge')
		wrapper.unmount()
	})

	it('renders one row per page with title and emoji', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({
			ok: true,
			status: 200,
			json: () => Promise.resolve({
				results: [
					makePage({ id: 1, title: 'Alpha page', data: { id: 1, slug: 'alpha', emoji: '📘' } }),
					makePage({ id: 2, title: 'Bravo page', data: { id: 2, slug: 'bravo', emoji: '🗂️' } }),
				],
			}),
		})
		const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()
		const rows = wrapper.findAll('.cn-collectives-tab__row')
		expect(rows).toHaveLength(2)
		// Page titles are bound to the NcListItem `name` attribute.
		const names = rows.map((r) => r.attributes('name'))
		expect(names).toContain('Alpha page')
		expect(names).toContain('Bravo page')
		expect(wrapper.text()).toContain('📘')
		expect(wrapper.text()).toContain('🗂️')
		wrapper.unmount()
	})

	it('groups pages by collective name when the field is present', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({
			ok: true,
			status: 200,
			json: () => Promise.resolve({
				results: [
					makePage({ id: 1, title: 'Alpha', collectiveId: 'team', collectiveName: 'Team Wiki' }),
					makePage({ id: 2, title: 'Bravo', collectiveId: 'team', collectiveName: 'Team Wiki' }),
					makePage({ id: 3, title: 'Charlie', collectiveId: 'ops', collectiveName: 'Ops Runbook' }),
				],
			}),
		})
		const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()
		const groups = wrapper.findAll('.cn-collectives-tab__group')
		expect(groups).toHaveLength(2)
		const headers = wrapper.findAll('.cn-collectives-tab__group-header').map((h) => h.text())
		expect(headers).toContain('Team Wiki')
		expect(headers).toContain('Ops Runbook')
		wrapper.unmount()
	})

	it('strips the [or:{uuid}] marker from a slug-as-title fallback', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({
			ok: true,
			status: 200,
			json: () => Promise.resolve({
				results: [
					// provider returned slug-as-title with the marker
					{ id: 42, title: 'release-notes [or:obj-1]', url: '/index.php/apps/collectives/42', data: { id: 42 } },
				],
			}),
		})
		const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()
		const row = wrapper.find('.cn-collectives-tab__row')
		expect(row.exists()).toBe(true)
		expect(row.attributes('name')).toBe('release-notes')
		expect(row.attributes('name')).not.toContain('[or:')
		wrapper.unmount()
	})

	it('trims a dangling slug separator left behind after marker strip (D-1 fixture)', async () => {
		// Phase D-1 fixture: slug = 'phase-d1-page-[or:UUID]'. After
		// the marker is stripped what remains is 'phase-d1-page-' with
		// a trailing hyphen — the bug. Fix trims dangling -, _, .
		global.fetch = jest.fn().mockResolvedValueOnce({
			ok: true,
			status: 200,
			json: () => Promise.resolve({
				results: [
					{
						id: 42,
						title: 'phase-d1-page-[or:a270fe68-df45-4427-8cb9-3c33eefc2e88]',
						url: '/index.php/apps/collectives/42',
						data: { id: 42 },
					},
				],
			}),
		})
		const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()
		const row = wrapper.find('.cn-collectives-tab__row')
		expect(row.exists()).toBe(true)
		expect(row.attributes('name')).toBe('phase-d1-page')
		expect(row.attributes('name')).not.toContain('[or:')
		expect(row.attributes('name')).not.toMatch(/-$/)
		wrapper.unmount()
	})

	it('shows the unavailable banner when the provider returns 503', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({ ok: false, status: 503, json: () => Promise.resolve({}) })
		const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()
		expect(wrapper.text()).toContain('NC Knowledge is currently unavailable.')
		expect(wrapper.find('.cn-collectives-tab__row').exists()).toBe(false)
		wrapper.unmount()
	})

	it('shows the generic error label when fetch throws', async () => {
		const spy = jest.spyOn(console, 'error').mockImplementation(() => {})
		global.fetch = jest.fn().mockRejectedValueOnce(new Error('boom'))
		const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()
		expect(wrapper.text()).toContain('Could not load Knowledge pages.')
		wrapper.unmount()
		spy.mockRestore()
	})

	it('renders the Tier-2 link/create action buttons', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: [] }) })
		const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()
		expect(wrapper.text()).toContain('Link existing page')
		expect(wrapper.text()).toContain('Create new page')
		wrapper.unmount()
	})

	it('POSTs the picked page to the Tier-2 collectives endpoint on link', async () => {
		global.fetch = jest.fn()
			.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: [] }) })
			.mockResolvedValueOnce({ ok: true, status: 201, json: () => Promise.resolve({}) })
			.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: [] }) })

		const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()

		await wrapper.vm.onLinkPick({ pageId: 77 })
		await wrapper.vm.$nextTick()

		const postCall = global.fetch.mock.calls[1]
		expect(postCall[0]).toBe('/apps/openregister/api/objects/reg/schema/obj-1/collectives')
		expect(postCall[1].method).toBe('POST')
		expect(JSON.parse(postCall[1].body)).toEqual({ pageId: 77 })
		wrapper.unmount()
	})

	it('POSTs the create payload to the /new endpoint on create', async () => {
		global.fetch = jest.fn()
			.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: [] }) })
			.mockResolvedValueOnce({ ok: true, status: 201, json: () => Promise.resolve({}) })
			.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: [] }) })

		const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()

		await wrapper.vm.onCreatePick({ collectiveId: 3, title: 'New page' })
		await wrapper.vm.$nextTick()

		const postCall = global.fetch.mock.calls[1]
		expect(postCall[0]).toBe('/apps/openregister/api/objects/reg/schema/obj-1/collectives/new')
		expect(postCall[1].method).toBe('POST')
		expect(JSON.parse(postCall[1].body)).toEqual({ collectiveId: 3, title: 'New page' })
		wrapper.unmount()
	})

	it('DELETEs the page on unlink', async () => {
		global.fetch = jest.fn()
			.mockResolvedValueOnce({
				ok: true,
				status: 200,
				json: () => Promise.resolve({ results: [{ pageId: 55, pageTitle: 'Runbook', collectiveName: 'Ops' }] }),
			})
			.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ success: true }) })
			.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: [] }) })

		const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()

		await wrapper.vm.unlinkPage({ pageId: 55 })
		await wrapper.vm.$nextTick()

		const delCall = global.fetch.mock.calls[1]
		expect(delCall[0]).toBe('/apps/openregister/api/objects/reg/schema/obj-1/collectives/55')
		expect(delCall[1].method).toBe('DELETE')
		wrapper.unmount()
	})

	it('renders the Tier-2 link-row shape (pageTitle + collectiveName)', async () => {
		global.fetch = jest.fn().mockResolvedValueOnce({
			ok: true,
			status: 200,
			json: () => Promise.resolve({
				results: [
					{ pageId: 10, pageTitle: 'Runbook', collectiveId: 1, collectiveName: 'Ops', emoji: '📕', url: '/index.php/apps/collectives/?fileId=10' },
				],
			}),
		})
		const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
		await flushPromises()
		expect(wrapper.find('.cn-collectives-tab__row').attributes('name')).toBe('Runbook')
		expect(wrapper.text()).toContain('Ops')
		wrapper.unmount()
	})

	describe('markdown preview with collapsible overflow (integration-collectives: Markdown Preview in Tab)', () => {
		function mockPages(pages) {
			global.fetch = jest.fn().mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ results: pages }) })
		}

		it('renders the page content as markdown, not as plain text', async () => {
			mockPages([makePage({ content: '## Steps\n\n- **Badge** at the desk\n- Laptop' })])
			const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
			await flushPromises()
			const preview = wrapper.find('[data-testid="cn-collectives-tab-preview"]')
			expect(preview.exists()).toBe(true)
			expect(preview.find('h2').text()).toBe('Steps')
			expect(preview.findAll('li')).toHaveLength(2)
			expect(preview.find('strong').text()).toBe('Badge')
			expect(preview.text()).not.toContain('**')
			wrapper.unmount()
		})

		it('renders a safe subset: script and event handlers are stripped', async () => {
			mockPages([makePage({ content: 'Hello <img src="x" onerror="alert(1)"><script>alert(2)</script>' })])
			const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
			await flushPromises()
			const html = wrapper.find('[data-testid="cn-collectives-tab-preview"]').html()
			expect(html).not.toContain('onerror')
			expect(html).not.toContain('<script')
			wrapper.unmount()
		})

		it('a short page shows in full, with no Show more', async () => {
			mockPages([makePage({ content: 'One short line.' })])
			const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
			await flushPromises()
			const preview = wrapper.find('[data-testid="cn-collectives-tab-preview"]')
			expect(preview.classes()).not.toContain('cn-collectives-tab__preview--collapsed')
			expect(wrapper.find('[data-testid="cn-collectives-tab-toggle"]').exists()).toBe(false)
			wrapper.unmount()
		})

		it('a long page starts folded; Show more unfolds it and Show less folds it again', async () => {
			const long = Array.from({ length: 8 }, (_, i) => `Paragraph ${i + 1} of the handbook.`).join('\n\n')
			mockPages([makePage({ content: long })])
			const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
			await flushPromises()
			const preview = () => wrapper.find('[data-testid="cn-collectives-tab-preview"]')
			const toggle = () => wrapper.find('[data-testid="cn-collectives-tab-toggle"]')
			expect(preview().classes()).toContain('cn-collectives-tab__preview--collapsed')
			expect(toggle().text()).toBe('Show more')
			expect(toggle().attributes('aria-expanded')).toBe('false')
			expect(toggle().attributes('aria-controls')).toBe(preview().attributes('id'))
			// The whole page is in the preview; folding only clips it.
			expect(preview().text()).toContain('Paragraph 8 of the handbook.')

			await toggle().trigger('click')
			expect(preview().classes()).not.toContain('cn-collectives-tab__preview--collapsed')
			expect(toggle().text()).toBe('Show less')
			expect(toggle().attributes('aria-expanded')).toBe('true')

			await toggle().trigger('click')
			expect(preview().classes()).toContain('cn-collectives-tab__preview--collapsed')
			wrapper.unmount()
		})

		it('folding is per page', async () => {
			const long = 'x '.repeat(200)
			mockPages([
				makePage({ id: 1, content: long, data: { id: 1, slug: 'a' } }),
				makePage({ id: 2, content: long, data: { id: 2, slug: 'b' } }),
			])
			const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
			await flushPromises()
			await wrapper.findAll('[data-testid="cn-collectives-tab-toggle"]')[0].trigger('click')
			const previews = wrapper.findAll('[data-testid="cn-collectives-tab-preview"]')
			expect(previews[0].classes()).not.toContain('cn-collectives-tab__preview--collapsed')
			expect(previews[1].classes()).toContain('cn-collectives-tab__preview--collapsed')
			wrapper.unmount()
		})

		it('a page without content shows no preview', async () => {
			mockPages([makePage()])
			const wrapper = mount(CnCollectivesTab, { propsData: { ...DEFAULT_PROPS } })
			await flushPromises()
			expect(wrapper.find('[data-testid="cn-collectives-tab-preview"]').exists()).toBe(false)
			wrapper.unmount()
		})
	})
})
