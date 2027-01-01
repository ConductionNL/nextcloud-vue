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
import axios from '@nextcloud/axios'
import { translate as t } from '@nextcloud/l10n'
import { generateOcsUrl, getRootUrl } from '@nextcloud/router'
import { NcButton, NcCheckboxRadioSwitch, NcTextField } from '@nextcloud/vue'
import { NcReferenceWidget } from '@nextcloud/vue/components/NcRichText'
import { pickPlaceLink } from './linkPicker.js'

/**
 * A list of links to places in the same Nextcloud, for an object such as an
 * agenda item or a case.
 *
 * Each link is `{ label, path, newTab }`. The `path` is relative to the web
 * root, so the link keeps working under every address the instance answers on.
 * A link whose target a Nextcloud reference provider knows is shown as that
 * provider's preview (resolved as the signed-in viewer, so what the viewer may
 * not open is marked "No access"); any other link is a plain link showing its
 * label. A link opens in the same tab unless it asks for a new one, and every
 * link offers "Open in new tab". With `editable`, a link is added with
 * Nextcloud's link picker or by pasting an address, and its label and new-tab
 * option are changed in place. The component stores nothing: it emits the new
 * list and the parent saves it. The server decides which addresses it accepts.
 *
 * Use it as `<CnPlaceLinks v-model="item.links" :editable="canEdit" />`.
 */
export default {
	name: 'CnPlaceLinks',
	components: { NcButton, NcCheckboxRadioSwitch, NcReferenceWidget, NcTextField },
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
	},

	emits: ['update:modelValue'],

	data() {
		return {
			pasted: '',
			references: {},
		}
	},

	computed: {
		links() {
			return Array.isArray(this.modelValue) ? this.modelValue : []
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
				if (this.resolveReferences) {
					links.forEach((link) => this.resolveLink(link))
				}
			},
		},
	},

	methods: {
		/**
		 * The full address of a stored path.
		 *
		 * @param {{path: string}} link The link.
		 * @return {string} The address on this instance.
		 */
		hrefOf(link) {
			return this.isPlacePath(link.path) ? getRootUrl() + link.path : null
		},

		/**
		 * Whether a stored path is a path on this instance. Anything else (another
		 * site, a `javascript:` address, a protocol-relative `//host`) gets no
		 * address, whatever the server that saved it accepted.
		 *
		 * @param {string} path The stored path.
		 * @return {boolean} True for a path under the web root.
		 */
		isPlacePath(path) {
			return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\')
		},

		/**
		 * The text of a link: its own label, else the title Nextcloud resolved for it, else its path.
		 *
		 * @param {{label: string, path: string}} link The link.
		 * @return {string} The text.
		 */
		labelOf(link) {
			const resolved = this.references[link.path]?.openGraphObject?.name
			return link.label || resolved || link.path
		},

		/**
		 * The reference a provider resolved for a link, when it is shown as a preview.
		 *
		 * @param {{path: string}} link The link.
		 * @return {object|null} The reference, or null for a plain link.
		 */
		previewOf(link) {
			const reference = this.references[link.path]
			if (!reference || reference.accessible === false || !reference.richObjectType) {
				return null
			}
			return reference
		},

		isInaccessible(link) {
			const reference = this.references[link.path]
			return Boolean(reference) && reference.accessible === false
		},

		async resolveLink(link) {
			if (!this.isPlacePath(link.path) || link.path in this.references) {
				return
			}
			this.references = { ...this.references, [link.path]: null }
			try {
				const url = window.location.origin + this.hrefOf(link)
				const response = await axios.get(generateOcsUrl('/references/resolve'), { params: { reference: url } })
				const reference = response?.data?.ocs?.data?.references?.[url] ?? null
				this.references = { ...this.references, [link.path]: reference }
			} catch (error) {
				const status = error?.response?.status
				const reference = (status === 403 || status === 404) ? { accessible: false } : null
				this.references = { ...this.references, [link.path]: reference }
			}
		},

		/**
		 * The path of an address on this instance, relative to the web root.
		 * An address of another site stays as it is, so the server can refuse it.
		 *
		 * @param {string} address A path or an address.
		 * @return {string} The path.
		 */
		pathOf(address) {
			const own = window.location.origin + getRootUrl()
			const text = address.trim()
			if (text.startsWith(own + '/')) {
				return text.slice(own.length)
			}
			if (getRootUrl() !== '' && text.startsWith(getRootUrl() + '/')) {
				return text.slice(getRootUrl().length)
			}
			return text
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
		 * Add a link, unless the list is full or already holds its path.
		 *
		 * @param {string} address A path or an address.
		 * @param {string} label The label to store, empty for none.
		 */
		addLink(address, label = '') {
			if (this.atLimit || address.trim() === '') {
				return
			}
			const path = this.pathOf(address)
			if (this.links.some((link) => link.path === path)) {
				return
			}
			this.emitLinks([...this.links, { label, path, newTab: false }])
		},

		/**
		 * Add a link chosen in the picker, labelled with the title Nextcloud
		 * resolves for it, so the stored label does not depend on a later lookup.
		 */
		async pickLink() {
			let address
			try {
				address = await pickPlaceLink()
			} catch {
				// The picker was closed without a choice.
				return
			}
			const path = this.pathOf(address)
			if (this.resolveReferences && this.isPlacePath(path)) {
				await this.resolveLink({ path })
			}
			this.addLink(address, this.references[path]?.openGraphObject?.name ?? '')
		},

		addPasted() {
			this.addLink(this.pasted)
			this.pasted = ''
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
