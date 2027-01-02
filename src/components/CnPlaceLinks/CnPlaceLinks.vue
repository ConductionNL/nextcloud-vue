<!--
  CnPlaceLinks: the links of an object to places in the same Nextcloud.
-->
<template>
	<div class="cn-place-links">
		<ul v-if="links.length > 0" class="cn-place-links__list">
			<li
				v-for="(link, index) in links"
				:key="link.path"
				class="cn-place-links__item"
				data-testid="cn-place-links-item">
				<NcReferenceWidget
					v-if="previewOf(link)"
					class="cn-place-links__preview"
					:reference="previewOf(link)" />
				<a
					v-else
					class="cn-place-links__link"
					:href="hrefOf(link)"
					:target="link.newTab ? '_blank' : null"
					:rel="link.newTab ? 'noopener noreferrer' : null">{{ labelOf(link) }}</a>
				<span
					v-if="isInaccessible(link)"
					class="cn-place-links__no-access"
					data-testid="cn-place-links-no-access">{{ noAccessLabel }}</span>
				<div class="cn-place-links__actions">
					<a
						v-if="hrefOf(link)"
						class="cn-place-links__new-tab"
						:href="hrefOf(link)"
						target="_blank"
						rel="noopener noreferrer">{{ openInNewTabLabel }}</a>
					<template v-if="editable">
						<NcTextField
							:modelValue="link.label"
							:label="labelFieldLabel"
							@update:modelValue="changeLink(index, { label: $event })" />
						<NcCheckboxRadioSwitch
							:modelValue="link.newTab === true"
							@update:modelValue="changeLink(index, { newTab: $event })">
							{{ newTabOptionLabel }}
						</NcCheckboxRadioSwitch>
						<NcButton
							variant="tertiary"
							:aria-label="removeLabel"
							data-testid="cn-place-links-remove"
							@click="removeLink(index)">
							{{ removeLabel }}
						</NcButton>
					</template>
				</div>
			</li>
		</ul>
		<p v-else-if="!editable" class="cn-place-links__empty">
			{{ emptyLabel }}
		</p>

		<div v-if="editable" class="cn-place-links__add">
			<NcButton
				:disabled="atLimit"
				data-testid="cn-place-links-pick"
				@click="pickLink">
				{{ addLinkLabel }}
			</NcButton>
			<NcTextField
				v-model="pasted"
				:label="pasteLabel"
				@keyup.enter="addPasted" />
			<NcButton
				:disabled="atLimit || pasted.trim() === ''"
				:aria-label="addPastedLabel"
				data-testid="cn-place-links-add-pasted"
				@click="addPasted">
				{{ addLinkLabel }}
			</NcButton>
			<p v-if="atLimit" class="cn-place-links__limit" data-testid="cn-place-links-limit">
				{{ limitText }}
			</p>
		</div>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { getRootUrl } from '@nextcloud/router'
import { NcButton, NcCheckboxRadioSwitch, NcTextField } from '@nextcloud/vue'
import { NcReferenceWidget } from '@nextcloud/vue/components/NcRichText'
import { pickPlaceLink } from './linkPicker.js'
import { canonicalPlacePath, isPlacePath, placeLinkHref, resolvePlaceReferences } from './placeLinks.js'

/**
 * The injections that hide the host app's router from the reference previews.
 * NcReferenceWidget turns a link its host's router matches into a RouterLink,
 * and an app router with a catch-all route matches every instance path, so
 * `/apps/files/…` would open as `/apps/<app>/apps/files/…`. The router's
 * injection key is the app-level provide whose value is the router itself.
 *
 * @param {object} vm The component.
 * @return {object} The provides that set the router to null.
 */
function withoutAppRouter(vm) {
	const router = vm.$router
	const provides = vm.$?.appContext?.provides
	if (!router || !provides) {
		return {}
	}
	return Object.fromEntries(Object.getOwnPropertySymbols(provides)
		.filter((key) => provides[key] === router)
		.map((key) => [key, null]))
}

/**
 * A list of links to places in the same Nextcloud, for an object such as an
 * agenda item or a case.
 *
 * Each link is `{ label, path, newTab }`. The `path` is relative to the web
 * root, so the link keeps working under every address the instance answers on;
 * a Files address is kept in its short form `/f/<id>`.
 * A link whose target a Nextcloud reference provider knows is shown as that
 * provider's preview (resolved as the signed-in viewer, so what the viewer may
 * not open is marked "No access"); any other link is a plain link showing its
 * label. The links of one list are resolved in one request; a page showing many
 * lists resolves them once with `resolvePlaceReferences()` and passes the
 * result as `references`. A link opens in the same tab unless it asks for a
 * new one, and every link offers "Open in new tab". With `editable`, a link is
 * added with Nextcloud's link picker or by pasting an address, labelled with
 * the title Nextcloud resolves for it when none is given, and its label and new-tab
 * option are changed in place. The component stores nothing: it emits the new
 * list and the parent saves it. The server decides which addresses it accepts.
 *
 * Use it as `<CnPlaceLinks v-model="item.links" :editable="canEdit" />`.
 */
export default {
	name: 'CnPlaceLinks',
	components: { NcButton, NcCheckboxRadioSwitch, NcReferenceWidget, NcTextField },

	provide() {
		return withoutAppRouter(this)
	},

	props: {
		/**
		 * The links, each `{ label, path, newTab }`.
		 *
		 * @type {Array<{label: string, path: string, newTab: boolean}>}
		 */
		modelValue: { type: Array, default: () => [] },
		/** Whether the viewer may add, change and remove links. */
		editable: { type: Boolean, default: false },
		/** The most links the list holds. */
		max: { type: Number, default: 20 },
		/** Whether a link is resolved to a reference preview. */
		resolveReferences: { type: Boolean, default: true },
		/**
		 * Whether a resolved link is shown as its provider's preview. Without
		 * previews a resolved link is a plain link with its title, still
		 * marked "No access" when the viewer may not open it.
		 */
		previews: { type: Boolean, default: true },
		/**
		 * References already resolved by the page, by stored path, as
		 * `resolvePlaceReferences()` answers them. When given, the list
		 * resolves nothing itself.
		 *
		 * @type {{[path: string]: (object|null)}|null}
		 */
		references: { type: Object, default: null },
	},

	emits: ['update:modelValue'],

	data() {
		return {
			pasted: '',
			resolved: {},
		}
	},

	computed: {
		links() {
			return Array.isArray(this.modelValue) ? this.modelValue : []
		},

		referenceMap() {
			return this.references ?? this.resolved
		},

		atLimit() {
			return this.links.length >= this.max
		},

		limitText() {
			return t('nextcloud-vue', 'At most {max} links can be added', { max: this.max })
		},

		openInNewTabLabel() {
			return t('nextcloud-vue', 'Open in new tab')
		},

		noAccessLabel() {
			return t('nextcloud-vue', 'No access')
		},

		addLinkLabel() {
			return t('nextcloud-vue', 'Add link')
		},

		addPastedLabel() {
			return t('nextcloud-vue', 'Add pasted link')
		},

		pasteLabel() {
			return t('nextcloud-vue', 'Paste a link')
		},

		labelFieldLabel() {
			return t('nextcloud-vue', 'Label')
		},

		newTabOptionLabel() {
			return t('nextcloud-vue', 'Open in a new tab')
		},

		removeLabel() {
			return t('nextcloud-vue', 'Remove link')
		},

		emptyLabel() {
			return t('nextcloud-vue', 'No links')
		},
	},

	watch: {
		links: {
			immediate: true,
			handler(links) {
				if (this.resolveReferences && this.references === null) {
					this.resolvePaths(links.map((link) => link.path))
				}
			},
		},
	},

	methods: {
		/**
		 * The full address of a stored path.
		 *
		 * @param {{path: string}} link The link.
		 * @return {string|null} The address on this instance, or null for anything else.
		 */
		hrefOf(link) {
			return placeLinkHref(link.path)
		},

		/**
		 * The text of a link: its own label, else the title Nextcloud resolved
		 * for it, else its path. A label that only repeats the path counts as none.
		 *
		 * @param {{label: string, path: string}} link The link.
		 * @return {string} The text.
		 */
		labelOf(link) {
			const own = link.label && link.label !== link.path ? link.label : ''
			return own || this.titleOf(link.path) || link.path
		},

		/**
		 * The title Nextcloud resolved for a path.
		 *
		 * @param {string} path The stored path.
		 * @return {string} The title, empty when none resolved.
		 */
		titleOf(path) {
			return this.referenceMap[path]?.openGraphObject?.name ?? ''
		},

		/**
		 * The reference a provider resolved for a link, when it is shown as a preview.
		 *
		 * @param {{path: string}} link The link.
		 * @return {object|null} The reference, or null for a plain link.
		 */
		previewOf(link) {
			const reference = this.referenceMap[link.path]
			if (!this.previews || !reference || reference.accessible === false || !reference.richObjectType) {
				return null
			}
			return reference
		},

		isInaccessible(link) {
			const reference = this.referenceMap[link.path]
			return Boolean(reference) && reference.accessible === false
		},

		/**
		 * Resolve the paths not resolved yet, in one request.
		 *
		 * @param {Array<string>} paths The stored paths.
		 */
		async resolvePaths(paths) {
			const missing = [...new Set(paths)].filter((path) => isPlacePath(path) && !(path in this.resolved))
			if (missing.length === 0) {
				return
			}
			this.resolved = { ...this.resolved, ...Object.fromEntries(missing.map((path) => [path, null])) }
			const answered = await resolvePlaceReferences(missing)
			this.resolved = { ...this.resolved, ...answered }
		},

		/**
		 * The path of an address on this instance, relative to the web root, a
		 * Files address in its short form. An address of another site stays as
		 * it is, so the server can refuse it.
		 *
		 * @param {string} address A path or an address.
		 * @return {string} The path.
		 */
		pathOf(address) {
			const own = window.location.origin + getRootUrl()
			const text = address.trim()
			if (text.startsWith(own + '/')) {
				return canonicalPlacePath(text.slice(own.length))
			}
			if (getRootUrl() !== '' && text.startsWith(getRootUrl() + '/')) {
				return canonicalPlacePath(text.slice(getRootUrl().length))
			}
			return isPlacePath(text) ? canonicalPlacePath(text) : text
		},

		/**
		 * Hand the changed list to the parent.
		 *
		 * @param {Array<object>} links The new list.
		 */
		emitLinks(links) {
			/**
			 * @event update:modelValue Emitted with the new list when a link is added, changed or removed.
			 * @type {Array<{label: string, path: string, newTab: boolean}>}
			 */
			this.$emit('update:modelValue', links)
		},

		/**
		 * Add a link, unless the list is full or already holds its path. Without
		 * a label it is labelled with the title Nextcloud resolves for it, so the
		 * stored label does not depend on a later lookup.
		 *
		 * @param {string} address A path or an address.
		 * @param {string} label The label to store, empty for the resolved title.
		 */
		async addLink(address, label = '') {
			if (this.atLimit || address.trim() === '') {
				return
			}
			const path = this.pathOf(address)
			if (this.links.some((link) => link.path === path)) {
				return
			}
			let text = label.trim()
			if (text === '' && this.resolveReferences && isPlacePath(path)) {
				await this.resolvePaths([path])
				text = this.titleOf(path)
			}
			this.emitLinks([...this.links, { label: text, path, newTab: false }])
		},

		/** Add a link chosen in Nextcloud's link picker. */
		async pickLink() {
			let address
			try {
				address = await pickPlaceLink()
			} catch {
				// The picker was closed without a choice.
				return
			}
			await this.addLink(address)
		},

		async addPasted() {
			const address = this.pasted
			this.pasted = ''
			await this.addLink(address)
		},

		changeLink(index, change) {
			this.emitLinks(this.links.map((link, i) => (i === index ? { ...link, ...change } : link)))
		},

		removeLink(index) {
			this.emitLinks(this.links.filter((link, i) => i !== index))
		},
	},
}
</script>

<style scoped>
.cn-place-links__list {
	list-style: none;
	margin: 0;
	padding: 0;
}

.cn-place-links__item {
	padding: 8px 0;
}

.cn-place-links__actions,
.cn-place-links__add {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

.cn-place-links__no-access,
.cn-place-links__limit,
.cn-place-links__empty {
	color: var(--color-text-maxcontrast);
}
</style>
