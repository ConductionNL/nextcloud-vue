<!--
  - SPDX-FileCopyrightText: 2026 Conduction B.V.
  - SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-property-access-editor" data-testid="cn-property-access-editor">
		<table class="cn-property-access-editor__table">
			<thead>
				<tr>
					<th scope="col">
						{{ t('nextcloud-vue', 'Group') }}
					</th>
					<th :id="`${uid}-col-read`" scope="col">
						{{ t('nextcloud-vue', 'Read') }}
					</th>
					<th :id="`${uid}-col-update`" scope="col">
						{{ t('nextcloud-vue', 'Change') }}
					</th>
				</tr>
			</thead>
			<tbody>
				<tr v-for="row in rows"
					:key="row.id"
					class="cn-property-access-editor__row"
					:class="[`cn-property-access-editor__row--${row.kind}`]"
					:data-testid="`cn-property-access-row-${row.id}`">
					<td :id="`${uid}-row-${row.key}`" class="cn-property-access-editor__group">
						<span class="cn-property-access-editor__name">{{ row.name }}</span>
						<small v-if="row.hint" class="cn-property-access-editor__hint">{{ row.hint }}</small>
					</td>
					<td v-for="action in actions" :key="action">
						<NcCheckboxRadioSwitch
							:modelValue="hasPlainRule(row.id, action)"
							:disabled="disabled"
							:aria-labelledby="`${uid}-row-${row.key} ${uid}-col-${action}`"
							:data-testid="`cn-property-access-${action}-${row.id}`"
							@update:modelValue="setPlainRule(row.id, action, $event)" />
					</td>
				</tr>
			</tbody>
		</table>

		<p class="cn-property-access-editor__summary" data-testid="cn-property-access-summary">
			{{ summary }}
		</p>

		<div v-if="conditionalRules.length > 0" class="cn-property-access-editor__conditional" data-testid="cn-property-access-conditional">
			<p class="cn-property-access-editor__conditional-note">
				{{ t('nextcloud-vue', 'These rules depend on the object and are edited as JSON. They are kept as they are.') }}
			</p>
			<ul>
				<li v-for="(rule, index) in conditionalRules" :key="index">
					<strong>{{ rule.action === 'read' ? t('nextcloud-vue', 'Read') : t('nextcloud-vue', 'Change') }}</strong>:
					{{ groupName(rule.group) }}
					<code>{{ JSON.stringify(rule.match) }}</code>
				</li>
			</ul>
		</div>

		<NcNoteCard v-if="lockedCreators.length > 0" type="warning" data-testid="cn-property-access-required-warning">
			<p>
				{{ n('nextcloud-vue',
					'{groups} may create objects but may not change this required field, so it cannot save a new object.',
					'{groups} may create objects but may not change this required field, so they cannot save a new object.',
					lockedCreators.length,
					{ groups: lockedCreators.map(groupName).join(', ') }) }}
			</p>
		</NcNoteCard>
	</div>
</template>

<script>
import { translatePlural as n, translate as t } from '@nextcloud/l10n'
import { NcCheckboxRadioSwitch, NcNoteCard } from '@nextcloud/vue'

/** The two actions a field rule names. Create and delete belong to the object. */
const ACTIONS = ['read', 'update']

/** Groups that are not Nextcloud groups but stand for a kind of caller. */
const PSEUDO_GROUPS = ['public', 'authenticated']

let uidSeed = 0

/**
 * The group a rule names, or null for a rule the handler cannot read.
 *
 * @param {string|object} rule A string or `{ group, match? }`.
 * @return {string|null} The group id.
 */
function ruleGroup(rule) {
	if (typeof rule === 'string') {
		return rule
	}
	if (rule && typeof rule === 'object' && typeof rule.group === 'string') {
		return rule.group
	}
	return null
}

/**
 * Whether a rule carries a condition on the object.
 *
 * @param {string|object} rule A rule.
 * @return {boolean} True for `{ group, match }` with a non-empty match.
 */
function isConditional(rule) {
	return Boolean(rule && typeof rule === 'object' && rule.match && Object.keys(rule.match).length > 0)
}

/**
 * The groups that may create objects of the schema. Without a create rule on
 * the schema every signed-in user may, which reads as `authenticated`.
 *
 * @param {object|null} schemaAuthorization The schema's `authorization` block.
 * @return {string[]} Group ids.
 */
export function creatorGroups(schemaAuthorization) {
	const rules = Array.isArray(schemaAuthorization?.create) ? schemaAuthorization.create : []
	const groups = rules.map(ruleGroup).filter((group) => group !== null && group !== 'admin')
	return groups.length > 0 ? [...new Set(groups)] : (rules.length > 0 ? [] : ['authenticated'])
}

/**
 * The creating groups that may not change a required property: a save that
 * can never succeed for them. A conditional update rule may let a group in,
 * so its group is not counted as locked.
 *
 * @param {object|null} authorization The property's `authorization` block.
 * @param {object|null} schemaAuthorization The schema's `authorization` block.
 * @return {string[]} Group ids of creators locked out of the field.
 */
export function lockedCreatorGroups(authorization, schemaAuthorization) {
	const update = Array.isArray(authorization?.update) ? authorization.update : []
	if (update.length === 0) {
		return []
	}
	const allowed = new Set(update.map(ruleGroup).filter((group) => group !== null))
	if (allowed.has('public')) {
		return []
	}
	return creatorGroups(schemaAuthorization).filter((group) => {
		if (allowed.has(group)) {
			return false
		}
		// A signed-in creator qualifies for `authenticated`.
		return !(allowed.has('authenticated') && group !== 'public')
	})
}

/**
 * CnPropertyAccessEditor — who may see and who may change one field.
 *
 * A table of groups with a Read and a Change switch per group, with the
 * `public` (everyone, also without signing in) and `authenticated` (every
 * signed-in user) rows on top. It edits a schema property's `authorization`
 * block in the shape OpenRegister's `PropertyRbacHandler` reads:
 *
 * ```json
 * { "read": [{ "group": "hr" }], "update": [{ "group": "payroll" }] }
 * ```
 *
 * An action without ticks has no rule, so the object's own rules decide it.
 * When nothing is ticked and nothing else is kept the editor emits `null`, so
 * the property carries no `authorization` block at all.
 *
 * A rule with a `match` condition depends on the object. The editor never
 * writes one and never drops one: such rules are listed read-only with a note
 * that they are edited as JSON, and every emit keeps them, as it keeps any
 * other action the block names.
 *
 * With `required` it warns when a group that may create objects of the schema
 * (`schemaAuthorization.create`, or every signed-in user when the schema
 * names none) may not change the field: that group can never save a new
 * object. It warns and does not refuse, because an app may fill the field
 * with a default or a calculation.
 *
 * The server stays the gate: this is an editor for the rule, not the check.
 *
 * ```vue
 * <CnPropertyAccessEditor
 *   v-model="property.authorization"
 *   :groups="userGroups"
 *   :required="schema.required.includes(key)"
 *   :schema-authorization="schema.authorization" />
 * ```
 *
 * @spec openspec/changes/modelling-field-access-editor/specs/row-field-level-security/spec.md
 */
export default {
	name: 'CnPropertyAccessEditor',

	components: { NcCheckboxRadioSwitch, NcNoteCard },

	props: {
		/**
		 * The property's `authorization` block, or null when it has none.
		 *
		 * @type {{read?: Array<string|{group: string, match?: object}>, update?: Array<string|{group: string, match?: object}>}|null}
		 */
		modelValue: { type: Object, default: null },

		/**
		 * The Nextcloud groups to offer, `{ id, name }` (`displayname` is read too).
		 *
		 * @type {Array<{id: string, name?: string, displayname?: string}>}
		 */
		groups: { type: Array, default: () => [] },

		/** Whether the property is in the schema's `required` list; turns on the creator warning. */
		required: { type: Boolean, default: false },

		/**
		 * The schema's own `authorization` block; its `create` rules name the groups that may create objects.
		 *
		 * @type {{create?: Array<string|{group: string}>}|null}
		 */
		schemaAuthorization: { type: Object, default: null },

		/** Show the table without letting it be changed. */
		disabled: { type: Boolean, default: false },
	},

	emits: ['update:modelValue'],

	data() {
		uidSeed += 1
		return { uid: `cn-pae-${uidSeed}` }
	},

	computed: {
		/** @return {string[]} The actions, in column order. */
		actions() {
			return ACTIONS
		},

		/** @return {object[]} Table rows: the two caller kinds, then the groups by name. */
		rows() {
			const groups = this.groups
				.map((group) => ({ id: String(group.id), name: String(group.name || group.displayname || group.id) }))
				.filter((group) => group.id && !PSEUDO_GROUPS.includes(group.id) && group.id !== 'admin')
				.sort((a, b) => a.name.localeCompare(b.name))
			return [
				{ id: 'public', key: 'public', kind: 'public', name: t('nextcloud-vue', 'Everyone'), hint: t('nextcloud-vue', 'Also without signing in') },
				{ id: 'authenticated', key: 'authenticated', kind: 'authenticated', name: t('nextcloud-vue', 'Signed-in users'), hint: '' },
				...groups.map((group, index) => ({ ...group, key: `g${index}`, kind: 'group', hint: '' })),
			]
		},

		/** @return {Array<{action: string, group: string, match: object}>} Rules with a condition, shown read-only. */
		conditionalRules() {
			const out = []
			for (const action of ACTIONS) {
				for (const rule of this.rulesOf(action)) {
					if (isConditional(rule)) {
						out.push({ action, group: ruleGroup(rule), match: rule.match })
					}
				}
			}
			return out
		},

		/** @return {string[]} Creating groups that may not change this required field. */
		lockedCreators() {
			return this.required ? lockedCreatorGroups(this.modelValue, this.schemaAuthorization) : []
		},

		/** @return {string} One line on what the table means now. */
		summary() {
			const read = this.rulesOf('read').length > 0
			const update = this.rulesOf('update').length > 0
			if (!read && !update) {
				return t('nextcloud-vue', 'No rules for this field: whoever may see or change the object may see or change it.')
			}
			if (read && !update) {
				return t('nextcloud-vue', 'Only the ticked groups see this field. Change has no rule, so whoever may change the object may change it.')
			}
			if (!read && update) {
				return t('nextcloud-vue', 'Only the ticked groups may change this field. Everyone who may see the object sees it.')
			}
			return t('nextcloud-vue', 'Only the ticked groups see or change this field.')
		},
	},

	methods: {
		t,
		n,

		/**
		 * The rules of one action.
		 *
		 * @param {string} action `read` or `update`.
		 * @return {Array} The rules, empty when none.
		 */
		rulesOf(action) {
			const rules = this.modelValue?.[action]
			return Array.isArray(rules) ? rules : []
		},

		/**
		 * Whether a group holds a rule without a condition for an action.
		 *
		 * @param {string} group The group id.
		 * @param {string} action `read` or `update`.
		 * @return {boolean} True when ticked.
		 */
		hasPlainRule(group, action) {
			return this.rulesOf(action).some((rule) => ruleGroup(rule) === group && !isConditional(rule))
		},

		/**
		 * A display name for a group id.
		 *
		 * @param {string} group The group id.
		 * @return {string} The name.
		 */
		groupName(group) {
			const row = this.rows.find((candidate) => candidate.id === group)
			return row ? row.name : group
		},

		/**
		 * Tick or untick a group for an action and emit the new block.
		 *
		 * @param {string} group The group id.
		 * @param {string} action `read` or `update`.
		 * @param {boolean} on Whether the group gets the rule.
		 */
		setPlainRule(group, action, on) {
			const block = { ...(this.modelValue || {}) }
			const kept = this.rulesOf(action).filter((rule) => isConditional(rule) || ruleGroup(rule) !== group)
			const rules = on ? [...kept, { group }] : kept
			if (rules.length > 0) {
				block[action] = rules
			} else {
				delete block[action]
			}
			/**
			 * @event update:modelValue The property's new `authorization` block, or null when it names nothing.
			 * @type {object|null}
			 */
			this.$emit('update:modelValue', Object.keys(block).length > 0 ? block : null)
		},
	},
}
</script>

<style scoped>
.cn-property-access-editor__table {
	width: 100%;
	border-collapse: collapse;
}

.cn-property-access-editor__table th,
.cn-property-access-editor__table td {
	padding: 4px 8px;
	text-align: start;
	border-bottom: 1px solid var(--color-border);
}

.cn-property-access-editor__group {
	display: flex;
	flex-direction: column;
}

.cn-property-access-editor__hint,
.cn-property-access-editor__summary,
.cn-property-access-editor__conditional-note {
	color: var(--color-text-maxcontrast);
}

.cn-property-access-editor__summary {
	margin: 8px 0;
}

.cn-property-access-editor__conditional code {
	font-size: 0.9em;
}
</style>
