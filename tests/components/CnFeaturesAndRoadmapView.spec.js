/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Tests for CnFeaturesAndRoadmapView — the route-level container hosting the
 * Features + Roadmap card-grid views, the header view-toggle, the primary
 * Suggest-feature CTA (a forge issue-form link), and the hoisted
 * sidebar published to `cnIndexSidebarConfig` for CnAppRoot to mount at
 * NcContent level (same mechanism CnIndexPage uses for CnIndexSidebar).
 *
 * @spec openspec/specs/features-roadmap-component/spec.md
 *       (requirement "CnFeaturesAndRoadmapView")
 */

import { mount } from '@vue/test-utils'
import CnFeaturesAndRoadmapView from '../../src/components/CnFeaturesAndRoadmapView/CnFeaturesAndRoadmapView.vue'

const stubs = {
	// `emits: ['click']` is load-bearing under Vue 3. Vue 2 kept component
	// listeners in a separate `$listeners` channel, so the parent's
	// `@click="toggleView"` reached ONLY `$emit('click')`. Vue 3 compiles it to
	// an `onClick` PROP; a stub that does not declare `click` in `emits` leaves
	// it in `$attrs`, where it falls through onto the root `<button>` as a
	// native handler. A single `trigger('click')` then fires `toggleView` twice
	// (native fallthrough + the stub's re-emit) and the view toggles back.
	NcButton: { name: 'NcButton', emits: ['click'], props: ['href', 'target', 'rel'], template: '<button class="btn" :data-href="href" :data-target="target" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>' },
	NcEmptyContent: { name: 'NcEmptyContent', props: ['name', 'description'], template: '<div class="empty"><h2>{{ name }}</h2></div>' },
	NcNoteCard: { name: 'NcNoteCard', props: ['type'], template: '<div class="note-card" :data-type="type"><slot /></div>' },
	FormatListBulleted: true,
	LockOutline: true,
	Plus: true,
	RoadVariant: true,
	CnFeaturesTab: { name: 'CnFeaturesTab', props: ['features'], template: '<div class="features-tab" :data-count="features.length" />' },
	CnRoadmapTab: { name: 'CnRoadmapTab', props: ['repo', 'disabled'], template: '<div class="roadmap-tab" :data-repo="repo" />' },
	CnCapabilityTable: { name: 'CnCapabilityTable', props: ['comparison'], template: '<div class="capability-table" :data-rows="comparison.capabilities.length" />' },
	TableSearch: true,
}

const baseProps = { repo: 'ConductionNL/openregister', features: [{ slug: 'a', title: 'Alpha' }, { slug: 'b', title: 'Beta' }] }

const headerButtons = (wrapper) => wrapper.findAll('.cn-features-and-roadmap-view__actions button.btn')

// Mount with a CnAppRoot-style provide: `cnHostsIndexSidebar=true` +
// a reactive holder mimicking the one CnAppRoot publishes.
function mountWithHost(extraProps = {}) {
	const sidebarHolder = { value: null }
	const wrapper = mount(CnFeaturesAndRoadmapView, {
		stubs,
		propsData: { ...baseProps, ...extraProps },
		provide: {
			cnHostsIndexSidebar: true,
			cnIndexSidebarConfig: sidebarHolder,
		},
	})
	return { wrapper, sidebarHolder }
}

describe('CnFeaturesAndRoadmapView', () => {
	it('renders the Features view by default', () => {
		const wrapper = mount(CnFeaturesAndRoadmapView, { stubs, propsData: baseProps })
		expect(wrapper.findComponent({ name: 'CnFeaturesTab' }).exists()).toBe(true)
		expect(wrapper.findComponent({ name: 'CnRoadmapTab' }).exists()).toBe(false)
		expect(wrapper.find('.cn-features-and-roadmap-view__title').text()).toBe('Features')
		// Header carries exactly two buttons: view-toggle + Suggest.
		expect(headerButtons(wrapper)).toHaveLength(2)
	})

	it('toggles to the Roadmap view when the view-toggle button is clicked', async () => {
		const wrapper = mount(CnFeaturesAndRoadmapView, { stubs, propsData: baseProps })
		await headerButtons(wrapper).at(0).trigger('click')
		expect(wrapper.findComponent({ name: 'CnRoadmapTab' }).exists()).toBe(true)
		expect(wrapper.findComponent({ name: 'CnRoadmapTab' }).props('repo')).toBe('ConductionNL/openregister')
		expect(wrapper.findComponent({ name: 'CnFeaturesTab' }).exists()).toBe(false)
		expect(wrapper.find('.cn-features-and-roadmap-view__title').text()).toBe('Roadmap')
	})

	it('view-toggle label flips based on the active view', async () => {
		const wrapper = mount(CnFeaturesAndRoadmapView, { stubs, propsData: baseProps })
		const toggle = headerButtons(wrapper).at(0)
		expect(toggle.text()).toContain('Show roadmap')
		await toggle.trigger('click')
		expect(headerButtons(wrapper).at(0).text()).toContain('Show features')
	})

	// Team decision 2026-09-04: the in-product suggestion modal is gone —
	// the header CTA links straight to the forge's feature-request issue
	// form, exactly like Report a bug. The modal-lifecycle tests (@close,
	// @submitted) died with it.
	it('links the header CTA to the forge feature-request issue form', () => {
		const wrapper = mount(CnFeaturesAndRoadmapView, { stubs, propsData: baseProps })
		const cta = headerButtons(wrapper).at(1)
		const u = new URL(cta.attributes('data-href'))
		expect(u.origin + u.pathname).toBe('https://github.com/ConductionNL/openregister/issues/new')
		expect(u.searchParams.get('template')).toBe('feature-request.yml')
		expect(cta.attributes('data-target')).toBe('_blank')
	})

	it('prefers the suggestUrl override for the header CTA', () => {
		const wrapper = mount(CnFeaturesAndRoadmapView, {
			stubs,
			propsData: { ...baseProps, suggestUrl: 'https://example.com/feedback' },
		})
		expect(headerButtons(wrapper).at(1).attributes('data-href')).toBe('https://example.com/feedback')
	})

	it('publishes the hoisted sidebar config to cnIndexSidebarConfig on mount', () => {
		const { sidebarHolder } = mountWithHost()
		expect(sidebarHolder.value).not.toBe(null)
		expect(sidebarHolder.value.component.name).toBe('CnFeaturesAndRoadmapSidebar')
		// dossiq#6036/#6037: the page builder is buildiq; no AI-skills page by default.
		expect(sidebarHolder.value.props.openbuiltUrl).toContain('/apps/buildiq')
		expect(sidebarHolder.value.props.llmSkillsUrl).toBe('')
		// The sidebar CTA always gets a URL now (the forge issue form by
		// default) — no suggest listener is published any more.
		expect(new URL(sidebarHolder.value.props.suggestUrl).searchParams.get('template')).toBe('feature-request.yml')
		expect(sidebarHolder.value.listeners.suggest).toBeUndefined()
	})

	it('honors openbuiltUrl + llmSkillsUrl prop overrides in the published config', () => {
		const { sidebarHolder } = mountWithHost({
			openbuiltUrl: 'https://example.com/builder',
			llmSkillsUrl: 'https://example.com/ai',
		})
		expect(sidebarHolder.value.props.openbuiltUrl).toBe('https://example.com/builder')
		expect(sidebarHolder.value.props.llmSkillsUrl).toBe('https://example.com/ai')
	})

	it('clears the sidebar holder on beforeDestroy', () => {
		const { wrapper, sidebarHolder } = mountWithHost()
		expect(sidebarHolder.value).not.toBe(null)
		wrapper.unmount()
		expect(sidebarHolder.value).toBe(null)
	})

	it('publishes nothing when no CnAppRoot ancestor (cnHostsIndexSidebar=false)', () => {
		const sidebarHolder = { value: null }
		mount(CnFeaturesAndRoadmapView, {
			stubs,
			propsData: baseProps,
			provide: {
				cnHostsIndexSidebar: false,
				cnIndexSidebarConfig: sidebarHolder,
			},
		})
		// View renders the same way but no hoist happens — host gets the
		// untouched holder it provided.
		expect(sidebarHolder.value).toBe(null)
	})

	it('does NOT publish the hoisted sidebar when disabled', () => {
		const { sidebarHolder } = mountWithHost({ disabled: true })
		expect(sidebarHolder.value).toBe(null)
	})

	it('renders the admin-disabled empty state when disabled is true', () => {
		const wrapper = mount(CnFeaturesAndRoadmapView, { stubs, propsData: { ...baseProps, disabled: true } })
		expect(wrapper.findComponent({ name: 'NcEmptyContent' }).exists()).toBe(true)
		expect(wrapper.findAll('.cn-features-and-roadmap-view__actions')).toHaveLength(0)
		expect(wrapper.findComponent({ name: 'CnFeaturesTab' }).exists()).toBe(false)
		expect(wrapper.text().toLowerCase()).toContain('disabled by your administrator')
	})

	it('uses Nextcloud CSS variables only (no --nldesign- references)', () => {
		const wrapper = mount(CnFeaturesAndRoadmapView, { stubs, propsData: baseProps })
		expect(wrapper.html()).not.toContain('--nldesign-')
	})

	it('does NOT render the docs note when documentationUrl is unset', () => {
		const wrapper = mount(CnFeaturesAndRoadmapView, { stubs, propsData: baseProps })
		expect(wrapper.find('.cn-features-and-roadmap-view__docs-note').exists()).toBe(false)
	})

	it('renders the docs note above the card grid when documentationUrl is set', () => {
		const wrapper = mount(CnFeaturesAndRoadmapView, {
			stubs,
			propsData: { ...baseProps, documentationUrl: 'https://pipelinq.conduction.nl' },
		})
		const note = wrapper.find('.cn-features-and-roadmap-view__docs-note')
		expect(note.exists()).toBe(true)
		expect(note.attributes('data-type')).toBe('info')
		// Link shows the URL without the scheme prefix for a cleaner label.
		const anchor = note.find('a')
		expect(anchor.attributes('href')).toBe('https://pipelinq.conduction.nl')
		expect(anchor.text()).toBe('pipelinq.conduction.nl')
		expect(anchor.attributes('target')).toBe('_blank')
	})

	it('passes suggestUrl through to the hoisted sidebar config', () => {
		const { sidebarHolder } = mountWithHost({ suggestUrl: 'https://example.com/feedback' })
		expect(sidebarHolder.value.props.suggestUrl).toBe('https://example.com/feedback')
	})
})

describe('CnFeaturesAndRoadmapView with a capability comparison', () => {
	const comparison = {
		systems: [{ key: 'dossiq', name: 'Dossiq', isSelf: true }],
		areas: [{ key: 'intake', name: 'Intake' }],
		capabilities: [{ id: '1.1', area: 'intake', name: 'Citizen web form', dossiq: 'partial' }],
	}

	const withComparison = () => mount(CnFeaturesAndRoadmapView, {
		stubs,
		propsData: { ...baseProps, capabilityComparison: comparison },
	})

	it('adds a third stop to the toggle and reaches it from features', async () => {
		const wrapper = withComparison()
		expect(headerButtons(wrapper).at(0).text()).toContain('Show capabilities')
		await headerButtons(wrapper).at(0).trigger('click')
		expect(wrapper.findComponent({ name: 'CnCapabilityTable' }).exists()).toBe(true)
		expect(wrapper.find('.cn-features-and-roadmap-view__title').text()).toBe('Capabilities')
	})

	it('cycles capabilities to roadmap and back to features', async () => {
		const wrapper = withComparison()
		await headerButtons(wrapper).at(0).trigger('click')
		await headerButtons(wrapper).at(0).trigger('click')
		expect(wrapper.findComponent({ name: 'CnRoadmapTab' }).exists()).toBe(true)
		await headerButtons(wrapper).at(0).trigger('click')
		expect(wrapper.findComponent({ name: 'CnFeaturesTab' }).exists()).toBe(true)
	})

	it('hands the whole document to the table rather than pre-filtering it', async () => {
		const wrapper = withComparison()
		await headerButtons(wrapper).at(0).trigger('click')
		expect(wrapper.findComponent({ name: 'CnCapabilityTable' }).props('comparison')).toStrictEqual(comparison)
	})

	it('keeps the two-stop toggle when no comparison is supplied', async () => {
		const wrapper = mount(CnFeaturesAndRoadmapView, { stubs, propsData: baseProps })
		expect(headerButtons(wrapper).at(0).text()).toContain('Show roadmap')
		await headerButtons(wrapper).at(0).trigger('click')
		expect(wrapper.findComponent({ name: 'CnRoadmapTab' }).exists()).toBe(true)
		expect(wrapper.findComponent({ name: 'CnCapabilityTable' }).exists()).toBe(false)
	})

	/*
	 * 🔴 The stop can be taken away while the reader is standing on it — a host
	 * that loads the document late, or clears it. The panel's `v-else-if` only
	 * asks what `activeView` says, so it went on rendering the table over a
	 * null document: an empty table under a "Capabilities" heading, on a
	 * toggle that no longer admits the stop exists.
	 */
	it('moves the reader off the capabilities stop when the comparison goes away', async () => {
		const wrapper = withComparison()
		await headerButtons(wrapper).at(0).trigger('click')
		expect(wrapper.findComponent({ name: 'CnCapabilityTable' }).exists()).toBe(true)

		await wrapper.setProps({ capabilityComparison: null })

		expect(wrapper.findComponent({ name: 'CnCapabilityTable' }).exists()).toBe(false)
		expect(wrapper.findComponent({ name: 'CnFeaturesTab' }).exists()).toBe(true)
		expect(wrapper.find('.cn-features-and-roadmap-view__title').text()).toBe('Features')
	})

	it('leaves a reader on roadmap where they are, since that stop survives', async () => {
		const wrapper = withComparison()
		await headerButtons(wrapper).at(0).trigger('click')
		await headerButtons(wrapper).at(0).trigger('click')
		expect(wrapper.findComponent({ name: 'CnRoadmapTab' }).exists()).toBe(true)

		await wrapper.setProps({ capabilityComparison: null })

		expect(wrapper.findComponent({ name: 'CnRoadmapTab' }).exists()).toBe(true)
	})
})
