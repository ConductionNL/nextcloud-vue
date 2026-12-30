/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/journey-payment-step/tasks.md#task-5
 * @spec openspec/changes/journey-payment-step/tasks.md#task-7
 */
import { mount } from '@vue/test-utils'
import CnJourney from '../../src/components/CnJourney/CnJourney.vue'
import { journeyPaymentLetsThrough, journeyShapeErrors, journeyWriteNames } from '../../src/components/CnJourney/journeyModel.js'
import { createJourneyRunStore } from '../../src/store/journeyRun.js'
import { isJourneyPaymentMountRenderer, JOURNEY_PAYMENT_RENDERERS_KEY, journeyPaymentRenderer, registerJourneyPaymentRenderer } from '../../src/utils/journeyPaymentRenderers.js'
import { currentTitle, fakeRunApi, fillAndNext, flush, stubs } from '../support/journeyHarness.js'

jest.mock('../../src/utils/cnFetch.js', () => ({
	cnFetchJson: (...args) => global.__runApi(...args),
}))

const seen = []
const FakePayment = {
	name: 'FakePayment',
	props: ['step', 'subject', 'runId', 'previous'],
	emits: ['outcome'],
	mounted() {
		seen.push({ subject: this.subject, previous: this.previous, runId: this.runId })
	},
	template: '<div class="fake-payment">pay for {{ subject && subject.id }}</div>',
}

function payJourney(gate) {
	return {
		id: 'permit',
		title: 'Permit',
		steps: [
			{
				id: 'apply',
				type: 'form',
				title: 'Apply',
				form: { fields: [{ key: 'name', type: 'string', label: 'Name' }] },
				writes: [{ as: 'application', register: 'cases', schema: 'case' }],
			},
			{ id: 'pay', type: 'payment', title: 'Pay', provider: 'shillinq', subject: 'application', ...(gate ? { gate } : {}) },
			{ id: 'check', type: 'review', title: 'Check' },
		],
	}
}

/** The run API, answering a step that commits its write with `committed.objects`. */
function committingApi() {
	const server = fakeRunApi()
	const api = server.api
	server.api = async (url, options = {}) => {
		const answer = await api(url, options)
		const body = options.body ? JSON.parse(options.body) : {}
		if (options.method === 'POST' && /\/runs\/answer$/.test(url) && body.step === 'apply') {
			return { ...answer, committed: { objects: [{ as: 'application', id: 'case-1', register: 'cases', schema: 'case', reference: 'Z-1' }] } }
		}
		return answer
	}
	return server
}

let server
let unregister

async function mountJourney(props = {}) {
	const w = mount(CnJourney, { props: { journey: payJourney(), ...props }, global: { stubs } })
	await flush()
	await flush()
	return w
}

beforeEach(() => {
	seen.length = 0
	server = committingApi()
	global.__runApi = server.api
	unregister = registerJourneyPaymentRenderer('shillinq', FakePayment)
})

afterEach(() => unregister())

describe('payment step model', () => {
	it('names writes by their as, else write<index>', () => {
		expect(journeyWriteNames({ writes: [{ as: 'case' }, {}] })).toEqual(['case', 'write1'])
	})

	it('accepts a payment step on an earlier write', () => {
		expect(journeyShapeErrors(payJourney())).toEqual([])
	})

	it('refuses a payment step before the write it charges, without a provider, or with its own amount', () => {
		const early = { steps: [{ id: 'pay', type: 'payment', provider: 'shillinq', subject: 'application' }, payJourney().steps[0]] }
		expect(journeyShapeErrors(early).map((e) => e.stepId)).toEqual(['pay'])

		const bare = { steps: [payJourney().steps[0], { id: 'pay', type: 'payment', subject: 'application', amount: 12.5, gate: 'maybe' }] }
		const messages = journeyShapeErrors(bare).map((e) => e.message)
		expect(messages).toHaveLength(3)
		expect(messages.join(' ')).toMatch(/provider/)
		expect(messages.join(' ')).toMatch(/fee schedule/)
		expect(messages.join(' ')).toMatch(/maybe/)
	})

	it('holds a required gate until the provider reports a completed step', () => {
		expect(journeyPaymentLetsThrough(undefined, 'blocked')).toBe(false)
		expect(journeyPaymentLetsThrough('required', null)).toBe(false)
		expect(journeyPaymentLetsThrough('required', 'complete')).toBe(true)
		expect(journeyPaymentLetsThrough('required', 'noFee')).toBe(true)
		expect(journeyPaymentLetsThrough('required', 'unpriced')).toBe(true)
		expect(journeyPaymentLetsThrough('optional', 'blocked')).toBe(true)
	})
})

describe('payment renderer registry', () => {
	it('registers one renderer per provider and unregisters it', () => {
		const off = registerJourneyPaymentRenderer('other', FakePayment)
		expect(journeyPaymentRenderer('other')).toBe(FakePayment)
		off()
		expect(journeyPaymentRenderer('other')).toBeNull()
		expect(() => registerJourneyPaymentRenderer('', FakePayment)).toThrow()
	})

	it('keeps renderers on the page global, so every bundle\'s copy of the library sees them', () => {
		const pair = { mount: () => {}, unmount: () => {} }
		const off = registerJourneyPaymentRenderer('other', pair)
		expect(globalThis[JOURNEY_PAYMENT_RENDERERS_KEY].get('other')).toBe(pair)

		// What another bundle's copy does: register straight into the shared map.
		const foreign = { mount: () => {}, unmount: () => {} }
		globalThis[JOURNEY_PAYMENT_RENDERERS_KEY].set('foreign', foreign)
		expect(journeyPaymentRenderer('foreign')).toBe(foreign)
		globalThis[JOURNEY_PAYMENT_RENDERERS_KEY].delete('foreign')
		off()
	})

	it('tells a mount pair from a component', () => {
		expect(isJourneyPaymentMountRenderer({ mount: () => {}, unmount: () => {} })).toBe(true)
		expect(isJourneyPaymentMountRenderer({ mount: () => {} })).toBe(false)
		expect(isJourneyPaymentMountRenderer(FakePayment)).toBe(false)
		expect(isJourneyPaymentMountRenderer(null)).toBe(false)
	})
})

describe('CnJourney payment step', () => {
	it('mounts the provider renderer on the written subject and holds a blocked required payment', async () => {
		const w = await mountJourney()
		await fillAndNext(w, { name: 'Jan' })
		expect(currentTitle(w)).toBe('Pay')
		expect(seen[0].subject).toMatchObject({ as: 'application', id: 'case-1' })
		expect(seen[0].previous).toBeNull()

		w.findComponent(FakePayment).vm.$emit('outcome', { outcome: 'blocked', requestId: 'req-1' })
		await flush()
		await flush()
		expect(currentTitle(w)).toBe('Pay')
		expect(w.find('[data-testid="cn-journey-payment-held"]').exists()).toBe(true)
		expect(w.find('[data-testid="cn-journey-payment-continue"]').exists()).toBe(false)
		// The provider keeps the outcome; the run records it and sends it nowhere.
		expect(w.vm.runStore.state.answers.pay).toEqual({ outcome: 'blocked', requestId: 'req-1' })
		expect(w.vm.runStore.state.position).toBe('pay')
		expect(server.calls.filter((c) => c.body && c.body.answers && 'outcome' in c.body.answers)).toHaveLength(0)

		w.findComponent(FakePayment).vm.$emit('outcome', { outcome: 'complete' })
		await flush()
		await flush()
		expect(currentTitle(w)).toBe('Check')
		expect(w.vm.runStore.state.answers.pay).toEqual({ outcome: 'complete', requestId: 'req-1' })
		expect(w.vm.runStore.state.position).toBe('check')
	})

	it('keeps the payment record out of the review', async () => {
		const w = await mountJourney()
		await fillAndNext(w, { name: 'Jan' })
		w.findComponent(FakePayment).vm.$emit('outcome', { outcome: 'noFee' })
		await flush()
		await flush()
		expect(w.find('[data-testid="cn-journey-review"]').text()).not.toMatch(/noFee/)
	})

	it('lets an optional payment continue with the request outstanding', async () => {
		const w = await mountJourney({ journey: payJourney('optional') })
		await fillAndNext(w, { name: 'Jan' })
		w.findComponent(FakePayment).vm.$emit('outcome', { outcome: 'blocked', requestId: 'req-2' })
		await flush()
		await flush()
		expect(currentTitle(w)).toBe('Check')
	})

	it('mounts nothing, so charges nothing, before the subject is written', async () => {
		global.__runApi = fakeRunApi().api
		const w = await mountJourney()
		await fillAndNext(w, { name: 'Jan' })
		expect(currentTitle(w)).toBe('Pay')
		expect(w.findComponent(FakePayment).exists()).toBe(false)
		expect(w.find('[data-testid="cn-journey-payment-problem"]').text()).toMatch(/saved/)
	})

	it('says so when no app renders the provider', async () => {
		unregister()
		const w = await mountJourney()
		await fillAndNext(w, { name: 'Jan' })
		expect(w.find('[data-testid="cn-journey-payment-problem"]').text()).toMatch(/shillinq/)
	})

	it('hands the renderer the request the run recorded when the step is shown again', async () => {
		const store = createJourneyRunStore({ journeyId: 'permit', journey: payJourney() })
		await store.save('apply', { name: 'Jan' }, 'pay')
		await store.save('pay', { outcome: 'blocked', requestId: 'req-7' }, 'pay')
		const w = await mountJourney({ store })
		expect(currentTitle(w)).toBe('Pay')
		expect(seen[0].previous).toEqual({ outcome: 'blocked', requestId: 'req-7' })
		expect(seen[0].subject).toMatchObject({ id: 'case-1' })
	})

	it('answers the writing step on OpenRegister\'s journey route before the payment', async () => {
		const w = await mountJourney()
		await fillAndNext(w, { name: 'Jan' })
		expect(server.calls[0]).toMatchObject({ method: 'POST', url: '/apps/openregister/api/journeys/permit/runs/answer', body: { step: 'apply', answers: { name: 'Jan' } } })
	})
})

describe('CnJourney payment step with a renderer from another bundle', () => {
	it('mounts the pair in an element it owns and applies the outcome it reports', async () => {
		unregister()
		const mounts = []
		const unmounts = []
		unregister = registerJourneyPaymentRenderer('shillinq', {
			mount(el, props) {
				el.textContent = 'foreign payment'
				mounts.push({ el, props })
			},
			unmount(el) {
				unmounts.push(el)
			},
		})
		const w = await mountJourney()
		await fillAndNext(w, { name: 'Jan' })
		await flush()
		expect(currentTitle(w)).toBe('Pay')
		expect(w.findComponent(FakePayment).exists()).toBe(false)
		expect(w.find('[data-testid="cn-journey-payment-mount"]').exists()).toBe(true)
		expect(mounts).toHaveLength(1)
		expect(mounts[0].props.subject).toMatchObject({ as: 'application', id: 'case-1' })
		expect(mounts[0].props.step).toMatchObject({ id: 'pay', provider: 'shillinq' })
		expect(mounts[0].props.previous).toBeNull()

		mounts[0].props.onOutcome({ outcome: 'blocked', requestId: 'req-3' })
		await flush()
		await flush()
		expect(currentTitle(w)).toBe('Pay')
		expect(w.find('[data-testid="cn-journey-payment-held"]').exists()).toBe(true)

		mounts[0].props.onOutcome({ outcome: 'complete', requestId: 'req-3' })
		await flush()
		await flush()
		expect(currentTitle(w)).toBe('Check')
		expect(unmounts).toHaveLength(1)
		expect(w.vm.runStore.state.answers.pay).toEqual({ outcome: 'complete', requestId: 'req-3' })
		expect(w.vm.runStore.state.position).toBe('check')
	})
})
