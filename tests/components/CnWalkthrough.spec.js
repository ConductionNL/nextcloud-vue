/**
 * Tests for CnWalkthrough — abstract product walkthrough overlay (ADR-043).
 */

const { mount } = require('@vue/test-utils')
const CnWalkthrough = require('../../src/components/CnWalkthrough/CnWalkthrough.vue').default
const { __resetWalkthroughCacheForTests } = require('../../src/composables/useWalkthrough.js')

function manifest(steps) {
	return {
		version: '1.0.0',
		walkthrough: { enabled: true, version: 1, tours: [{ id: 'getting-started', trigger: 'first-visit', steps }] },
	}
}

const steps = [
	{ id: 'welcome', sinceVersion: '1.0.0', placement: 'center', title: 'Welcome', body: 'Hi', target: { kind: 'page', ref: 'X' }, advanceOn: { type: 'manual' } },
	{ id: 'click-it', sinceVersion: '1.0.0', title: 'Do it', task: 'Press the button', target: { kind: 'element', ref: 'btn' }, advanceOn: { type: 'click-target' } },
	{ id: 'done', sinceVersion: '1.0.0', title: 'Done', target: { kind: 'page', ref: 'X' }, advanceOn: { type: 'manual' } },
]

function factory() {
	return mount(CnWalkthrough, { propsData: { appId: 'pq', manifest: manifest(steps) } })
}

describe('CnWalkthrough', () => {
	beforeEach(() => __resetWalkthroughCacheForTests())

	it('auto-starts the first-visit tour and renders the centered welcome coachmark', async () => {
		const w = factory()
		await w.vm.$nextTick()
		expect(w.vm.active).toBe(true)
		expect(w.vm.step.id).toBe('welcome')
		expect(w.find('.cn-walkthrough__dim--full').exists()).toBe(true) // centered → full dimmer, no cutout
		expect(w.text()).toContain('Welcome')
		expect(w.text()).toContain('1 / 3')
	})

	it('is a dialog that is not modal, so the spotlit page stays reachable', async () => {
		const w = factory()
		await w.vm.$nextTick()
		const root = w.find('.cn-walkthrough')
		expect(root.attributes('role')).toBe('dialog')
		expect(root.attributes('aria-modal')).toBe('false')
	})

	it('computes four framing strips around a target rect (cutout, not z-index)', () => {
		const w = factory()
		w.vm.wt.next() // → click-it (anchored)
		w.vm.rect = { top: 100, left: 100, width: 50, height: 20 }
		const s = w.vm.strip
		expect(s.top.height).toBe('94px') // 100 - 6 pad
		expect(s.left.width).toBe('94px')
		expect(s.right.left).toBe('156px') // 100 + 50 + 6
	})

	it('hides Next on an enforced action step (task + non-manual advance)', async () => {
		const w = factory()
		w.vm.wt.next() // → click-it: has task + click-target advance, no allowManualNext
		await w.vm.$nextTick()
		expect(w.vm.showNext).toBe(false)
		expect(w.text()).toContain('Press the button')
	})

	it('runs the task line through the translate prop, like title and body', async () => {
		// The task used to render raw (`{{ step.task }}`), so it shipped English
		// even in locales whose catalogue translates every tour string.
		const dict = {
			'Do it': 'Doe het',
			'Press the button': 'Druk op de knop',
		}
		const w = mount(CnWalkthrough, {
			propsData: {
				appId: 'pq-tr',
				manifest: manifest(steps),
				translate: (k) => dict[k] || k,
			},
		})
		w.vm.wt.next() // → click-it: has a task
		await w.vm.$nextTick()
		expect(w.text()).toContain('Druk op de knop')
		expect(w.text()).not.toContain('Press the button')
	})

	it('shows the manual Next escape hatch when allowManualNext is set', async () => {
		const custom = manifest([{ ...steps[1], allowManualNext: true }])
		const w = mount(CnWalkthrough, { propsData: { appId: 'pq-esc', manifest: custom } })
		await w.vm.$nextTick()
		expect(w.vm.showNext).toBe(true)
	})

	it('a click-target signal advances the tour', () => {
		const w = factory()
		w.vm.wt.next() // → click-it
		w.vm.wt.notify({ kind: 'click' })
		expect(w.vm.step.id).toBe('done')
	})

	it('pauses (does not end) the tour on backdrop/ESC', () => {
		const w = factory()
		w.vm.onBackdrop()
		expect(w.emitted('pause')).toBeTruthy()
		expect(w.emitted('dismiss')).toBeFalsy()
		expect(w.vm.wt.running.value).toBe(false)
		expect(w.vm.wt.paused.value).toBe(true)
	})

	// Ruben, 7 October 2026: the corner X pauses and keeps the step; only
	// finishing the last step completes the tour.
	it('renders a corner close button that pauses the tour and keeps its step', async () => {
		const w = factory()
		await w.vm.$nextTick()
		const closeBtn = w.find('.cn-walkthrough__close')
		expect(closeBtn.exists()).toBe(true)
		w.vm.advance()
		const stepId = w.vm.step.id
		await closeBtn.trigger('click')
		expect(w.emitted('complete')).toBeFalsy()
		expect(w.emitted('pause')).toBeTruthy()
		expect(w.vm.wt.running.value).toBe(false)
		expect(w.vm.wt.paused.value).toBe(true)
		expect(w.vm.wt.resumePaused()).toBe(true)
		expect(w.vm.step.id).toBe(stepId)
	})

	it('exposes an aria-live step announcement', async () => {
		const w = factory()
		await w.vm.$nextTick()
		expect(w.find('.cn-walkthrough__live').attributes('aria-live')).toBe('polite')
		expect(w.find('.cn-walkthrough__live').text()).toContain('Welcome')
	})

	it('re-places and re-focuses the card when the next step targets identical geometry (regression)', async () => {
		// computeRect() bails when the measured rect is unchanged, to stop
		// trackTargetLayout()'s remeasure from stealing focus mid-step. Without
		// clearing `rect` in teardownStep(), that bail also fired on a step
		// change to same-geometry target, so placeCard() (and its focusCard())
		// never ran for the new step.
		const rect = { top: 100, left: 100, width: 50, height: 20 }
		const elA = document.createElement('button')
		elA.setAttribute('data-walkthrough-id', 'a')
		elA.getBoundingClientRect = () => ({ ...rect })
		const elB = document.createElement('button')
		elB.setAttribute('data-walkthrough-id', 'b')
		elB.getBoundingClientRect = () => ({ ...rect })
		document.body.appendChild(elA)
		document.body.appendChild(elB)

		const custom = manifest([
			{ id: 'step-a', title: 'A', target: { kind: 'element', ref: 'a' }, advanceOn: { type: 'manual' } },
			{ id: 'step-b', title: 'B', target: { kind: 'element', ref: 'b' }, advanceOn: { type: 'manual' } },
		])
		const flush = () => new Promise((r) => setTimeout(r, 0))
		const w = mount(CnWalkthrough, { propsData: { appId: 'pq-regress', manifest: custom }, attachTo: document.body })
		// Drain every nested nextTick from the initial locateTarget() (the settle
		// remeasures re-schedule their own placeCard) before arming the spy below.
		await flush()
		await flush()
		await flush()
		expect(w.vm.step.id).toBe('step-a')
		expect(w.vm.targetEl).toBe(elA)

		const placeCardSpy = jest.spyOn(w.vm, 'placeCard')
		w.vm.wt.next()
		await flush()

		expect(w.vm.step.id).toBe('step-b')
		expect(w.vm.targetEl).toBe(elB)
		expect(placeCardSpy).toHaveBeenCalled()

		w.unmount()
		document.body.removeChild(elA)
		document.body.removeChild(elB)
	})

	it('falls back to a centered coachmark when the target is present but zero-size (collapsed nav)', () => {
		const w = factory()
		w.vm.wt.next() // → click-it (anchored)
		w.vm.targetEl = { getBoundingClientRect: () => ({ top: 0, left: 0, width: 0, height: 0 }) }
		w.vm.computeRect()
		expect(w.vm.rect).toBeNull() // no point-sized cutout
		w.vm.targetEl = { getBoundingClientRect: () => ({ top: 50, left: 60, width: 120, height: 30 }) }
		w.vm.computeRect()
		expect(w.vm.rect).toEqual({ top: 50, left: 60, width: 120, height: 30 })
	})

	it('reveals a target hidden in a collapsed nav group by clicking its expand toggle', async () => {
		// Build a minimal collapsed NcAppNavigation group: the child link the step
		// targets is rendered in the DOM but inside a collapsed (display:none)
		// group, so it resolves with a zero-size rect — the shape revealTarget()
		// walks up from.
		const nav = document.createElement('div')
		nav.className = 'app-navigation'
		nav.innerHTML = `
			<ul>
				<li class="app-navigation-entry--collapsible">
					<a class="app-navigation-entry-link" aria-expanded="false" href="#">Bookkeeping</a>
					<button class="icon-collapse" aria-label="Open menu"></button>
					<ul class="app-navigation-entry__children" style="display:none">
						<li><a data-cn-route="accounts-receivable" href="#">Accounts Receivable</a></li>
					</ul>
				</li>
			</ul>`
		document.body.appendChild(nav)
		const toggle = nav.querySelector('button.icon-collapse')
		let clicks = 0
		toggle.addEventListener('click', () => {
			clicks++
		})

		const navSteps = [
			{ id: 'open-ar', sinceVersion: '1.0.0', title: 'Open it', task: 'Click Accounts Receivable', target: { kind: 'nav-item', ref: 'accounts-receivable' }, advanceOn: { type: 'click-target' } },
		]
		const w = mount(CnWalkthrough, { propsData: { appId: 'pq-collapsed', manifest: manifest(navSteps) } })
		await w.vm.$nextTick()
		// Each fresh locate of an absent nav target gets one reveal attempt; assert
		// the guard within a single attempt cycle. Reset the per-step flag + counter.
		w.vm._revealAttempted = false
		clicks = 0
		w.vm.revealTarget()
		expect(clicks).toBe(1) // expand toggle clicked exactly once
		// Guarded once per attempt: a redundant reveal before teardown is a no-op.
		w.vm.revealTarget()
		expect(clicks).toBe(1)

		w.unmount()
		document.body.removeChild(nav)
	})

	it('a handoff step shows "Continue in {app}" and navigates with a resume token', () => {
		const manifestH = {
			version: '1.0.0',
			walkthrough: {
				enabled: true,
				version: 1,
				tours: [{
					id: 'pq:lead-to-bill',
					trigger: 'first-visit',
					steps: [
						{ id: 'bill', sinceVersion: '1.0.0', placement: 'center', title: 'Bill it', target: { kind: 'page', ref: 'X' }, advanceOn: { type: 'manual' }, handoff: { app: 'Shillinq', url: '/index.php/apps/shillinq/', tour: 'shillinq:bill' } },
					],
				}],
			},
		}
		const w = mount(CnWalkthrough, { propsData: { appId: 'pq', manifest: manifestH } })
		expect(w.vm.isHandoff).toBe(true)
		// Vue 3 removed the instance event API (`$on`/`$off`/`$once`); read the
		// emitted payload from the wrapper's recorded events instead. (The engine
		// also sets window.location, which is why the payload is asserted here.)
		w.vm.doHandoff()
		const built = w.emitted('handoff').map(([p]) => p)
		expect(built[0].app).toBe('Shillinq')
		expect(built[0].url).toContain('cn_resume_tour=shillinq%3Abill')
	})

	it('does not render when the manifest has no walkthrough', () => {
		const w = mount(CnWalkthrough, { propsData: { appId: 'empty', manifest: { version: '1.0.0' } } })
		expect(w.vm.active).toBe(false)
		expect(w.find('.cn-walkthrough').exists()).toBe(false)
	})
})
