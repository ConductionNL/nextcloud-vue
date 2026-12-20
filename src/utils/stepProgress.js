/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * stepProgress: where a record stands in an ordered list of steps, and how
 * each step reads: done, current, missed or todo. Shared by the step
 * progress cell, the header chip and the stages widget.
 *
 * A step is missed when its row says so (`missed`), when it lies before the
 * current step and was never reached while `missedWhenSkipped` is on (the
 * row carries no `date`), or when it lies ahead and its `deadline` passed.
 *
 * @module utils/stepProgress
 */

import { getByPath } from '../composables/useEndpointSource.js'
import { parseDateValue } from './dateVariant.js'

/**
 * Whether a deadline value lies before now. An unreadable value is no deadline.
 *
 * @spec openspec/specs/step-progress/spec.md#requirement-a-step-has-one-of-four-states
 * @param {unknown} value The deadline.
 * @param {Date} [now] The moment to compare with.
 * @return {boolean} True when the deadline passed.
 */
export function deadlinePassed(value, now = new Date()) {
	if (value === null || value === undefined || value === '') {
		return false
	}
	const date = parseDateValue(value)
	if (date === null) {
		return false
	}
	// A date without a time runs to the end of that day.
	const dayOnly = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
	return date.getTime() + (dayOnly ? 86400000 : 0) <= now.getTime()
}

/**
 * Give each step its state.
 *
 * @spec openspec/specs/step-progress/spec.md#requirement-a-step-has-one-of-four-states
 * A step whose row says it is reached (`reached: true`, from `reachedField`)
 * is done wherever it lies, and one that says it is not (`reached: false`)
 * is never done by position, so steps reached out of order (milestones) read
 * right. With no current id, the last reached step is the current one.
 *
 * @param {Array<{id: string, date?: string, missed?: boolean, reached?: boolean, deadline?: unknown}>} steps The ordered steps.
 * @param {string|null} currentId The id of the step the record is on.
 * @param {{missedWhenSkipped?: boolean, now?: Date}} [options] The rules.
 * @return {Array<object>} The steps, each with `state`: `done`, `current`, `missed` or `todo`.
 */
export function stepStates(steps, currentId, options = {}) {
	const list = Array.isArray(steps) ? steps : []
	let current = currentId === null || currentId === undefined || currentId === ''
		? -1
		: list.findIndex((step) => step && String(step.id) === String(currentId))
	if (currentId === null || currentId === undefined || currentId === '') {
		list.forEach((step, index) => {
			if (step && step.reached === true) {
				current = index
			}
		})
	}
	const now = options.now instanceof Date ? options.now : new Date()
	return list.map((step, index) => {
		let state = 'todo'
		if (index === current) {
			state = 'current'
		} else if (step.reached === true) {
			state = 'done'
		} else if (step.missed === true) {
			state = 'missed'
		} else if (current >= 0 && index < current && step.reached !== false) {
			state = options.missedWhenSkipped === true && !step.date ? 'missed' : 'done'
		} else if (deadlinePassed(step.deadline, now)) {
			state = 'missed'
		}
		return { ...step, state }
	})
}

/**
 * Read the step facts a row-based configuration names: the missed flag and
 * the deadline, by their configured field names.
 *
 * @spec openspec/specs/step-progress/spec.md#requirement-a-step-has-one-of-four-states
 * @param {object} row The step row.
 * @param {{missedField?: string, deadlineField?: string, reachedField?: string}} cfg The field mapping.
 * @return {{missed: boolean, deadline: unknown, reached?: boolean}} The facts; `reached` only with a `reachedField`.
 */
export function stepRowFacts(row, cfg = {}) {
	const isOn = (flag) => flag === true || flag === 1 || flag === '1' || flag === 'true'
	const facts = {
		missed: isOn(cfg.missedField ? getByPath(row, cfg.missedField) : undefined),
		deadline: cfg.deadlineField ? getByPath(row, cfg.deadlineField) : undefined,
	}
	if (cfg.reachedField) {
		facts.reached = isOn(getByPath(row, cfg.reachedField))
	}
	return facts
}

/**
 * Whether a skipped step reads as missed: the option is `true`, or a dot path
 * into the steps response whose value is true, so the data decides per record
 * (`caseType.stepProgress` in a blueprint that carries its case type).
 *
 * @spec openspec/specs/step-progress/spec.md#requirement-a-step-has-one-of-four-states
 * @param {boolean|string|undefined} option The configured `missedWhenSkipped`.
 * @param {unknown} body The steps response body.
 * @return {boolean} True when skipped steps are missed.
 */
export function missedWhenSkipped(option, body) {
	if (option === true) {
		return true
	}
	if (typeof option !== 'string' || option === '' || !body || typeof body !== 'object') {
		return false
	}
	const flag = getByPath(body, option)
	return flag === true || flag === 1 || flag === '1' || flag === 'true'
}

/**
 * Summarise stated steps: the position of the current step (1-based, 0 when
 * none is current), the count, the current step and the missed ones.
 *
 * @spec openspec/specs/step-progress/spec.md#requirement-a-list-column-can-show-the-step-progress
 * @param {Array<{state: string, label?: string}>} steps The stated steps.
 * @return {{position: number, count: number, current: object|null, missed: Array<object>}} The summary.
 */
export function stepSummary(steps) {
	const list = Array.isArray(steps) ? steps : []
	const index = list.findIndex((step) => step.state === 'current')
	return {
		position: index + 1,
		count: list.length,
		current: index >= 0 ? list[index] : null,
		missed: list.filter((step) => step.state === 'missed'),
	}
}
