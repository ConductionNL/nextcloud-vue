/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The journey's step model: two levels (group and sub-step), a closed set of
 * step types, no more.
 *
 * @spec openspec/changes/journey-runtime/tasks.md#task-1
 * @spec openspec/changes/journey-payment-step/tasks.md#task-1
 */

/** The step types a journey can declare. A host cannot add to this. */
export const JOURNEY_STEP_TYPES = Object.freeze(['form', 'review', 'payment'])

/** The gates a `payment` step can declare (ADR-085 Decision 8). */
export const JOURNEY_PAYMENT_GATES = Object.freeze(['required', 'optional'])

/** Keys a `payment` step must not carry: the amount comes from the provider's fee schedule only. */
const PAYMENT_AMOUNT_KEYS = Object.freeze(['amount', 'currency', 'fee', 'price'])

/**
 * The names of a step's writes, as OpenRegister names them: a write's `as`,
 * else `write<index>`.
 *
 * @param {{writes?: Array<object>}} step The step.
 * @return {Array<string>} The write names, in declared order.
 */
export function journeyWriteNames(step) {
	const writes = step && Array.isArray(step.writes) ? step.writes : []
	return writes.map((write, index) => {
		const name = write && typeof write.as === 'string' ? write.as.trim() : ''
		return name !== '' ? name : `write${index}`
	})
}

/**
 * Problems with a `payment` step, given the write names of the steps before it.
 *
 * @param {object}        step         The payment step.
 * @param {Array<string>} earlierNames Write names declared by earlier steps.
 * @return {Array<string>} One message per problem.
 *
 * @spec openspec/changes/journey-payment-step/tasks.md#task-1
 */
function paymentStepProblems(step, earlierNames) {
	const problems = []
	if (typeof step.provider !== 'string' || step.provider.trim() === '') {
		problems.push('A payment step names the app that owns the money in "provider".')
	}
	if (typeof step.subject !== 'string' || !earlierNames.includes(step.subject)) {
		problems.push('A payment step names, in "subject", an object an earlier step writes.')
	}
	if (PAYMENT_AMOUNT_KEYS.some((key) => Object.hasOwn(step, key))) {
		problems.push('A payment step takes its amount from the provider\'s fee schedule, never from the journey.')
	}
	if (step.gate !== undefined && !JOURNEY_PAYMENT_GATES.includes(step.gate)) {
		problems.push(`Unknown payment gate "${step.gate}".`)
	}
	return problems
}

/**
 * Problems with the journey's shape: a third nesting level, an unknown step
 * type, or a payment step that is not anchored to an earlier write. The
 * renderer reports these instead of rendering around them.
 *
 * @param {{steps?: Array<object>}} journey The journey.
 * @return {Array<{stepId: string, message: string}>} One entry per problem.
 */
export function journeyShapeErrors(journey) {
	const errors = []
	for (const step of Array.isArray(journey && journey.steps) ? journey.steps : []) {
		const subs = Array.isArray(step.steps) ? step.steps : []
		for (const sub of subs) {
			if (Array.isArray(sub.steps) && sub.steps.length > 0) {
				errors.push({ stepId: String(sub.id), message: 'A step can be nested one level deep at most.' })
			}
			if (!JOURNEY_STEP_TYPES.includes(sub.type)) {
				errors.push({ stepId: String(sub.id), message: `Unknown step type "${sub.type}".` })
			}
		}
		if (subs.length === 0 && !JOURNEY_STEP_TYPES.includes(step.type)) {
			errors.push({ stepId: String(step.id), message: `Unknown step type "${step.type}".` })
		}
	}
	const earlierNames = []
	for (const leaf of journeyLeaves(Array.isArray(journey && journey.steps) ? journey.steps : [])) {
		if (leaf.type === 'payment') {
			paymentStepProblems(leaf, earlierNames).forEach((message) => errors.push({ stepId: String(leaf.id), message }))
		}
		earlierNames.push(...journeyWriteNames(leaf))
	}
	return errors
}

/**
 * Whether a payment step's outcome lets the run move on, under the step's gate.
 *
 * The provider applies its own fee rules and reports `noFee`, `complete`,
 * `blocked` (a required fee not authorized yet) or `unpriced` (a fee without a
 * usable amount: nothing is charged). A `required` gate holds the run on
 * `blocked` and on no outcome at all; an `optional` gate lets the run continue
 * with the request outstanding.
 *
 * @param {string}      gate    The step's gate; `required` when absent.
 * @param {string|null} outcome The provider's outcome, or null before it reported.
 * @return {boolean} True when the run may move on.
 *
 * @spec openspec/changes/journey-payment-step/tasks.md#task-3
 */
export function journeyPaymentLetsThrough(gate, outcome) {
	if ((gate || 'required') === 'optional') {
		return true
	}
	return outcome === 'noFee' || outcome === 'complete' || outcome === 'unpriced'
}

/**
 * The steps that can be visited, in order: sub-steps of a group, or the
 * step itself when it is not a group.
 *
 * @param {Array<object>} steps The journey steps.
 * @return {Array<object>} Leaf steps, each with `groupId` when nested.
 */
export function journeyLeaves(steps) {
	const leaves = []
	for (const step of Array.isArray(steps) ? steps : []) {
		if (Array.isArray(step.steps) && step.steps.length > 0) {
			step.steps.forEach((sub) => leaves.push({ ...sub, groupId: step.id }))
		} else {
			leaves.push(step)
		}
	}
	return leaves
}
