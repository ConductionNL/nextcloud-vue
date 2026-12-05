<template>
	<div class="cn-sidebar-tab">
		<!-- The object's folder as a real files browser, on the Files app's own
		     primitives (its actions, its New menu, its breadcrumbs), when the
		     folder resolves for this user. The list below is the fallback for an
		     object with no folder, or a user the folder is not shared with. -->
		<CnFilesBrowser
			v-if="browserRoot !== null && !hostViewsFiles"
			:rootPath="browserRoot"
			:rootLabel="effectiveBrowserRootLabel"
			:source="browserSource"
			:deleteLabel="deleteLabel"
			:uploadButton="uploadButton"
			:newMenu="newMenu"
			:folderButton="folderButton"
			:dropOverlay="dropOverlay"
			:dropLabel="dropLabel"
			:dropDetail="dropDetail"
			:dropDetailValues="dropDetailValues"
			:dropHint="dropHint"
			:rowActions="rowActions"
			:comments="comments"
			:newActions="newActions"
			:headerActions="headerActions"
			:rowButton="rowButton"
			:reviewSummary="reviewSummary"
			:footnote="footnote"
			:nameSecondary="nameSecondary"
			:secondLine="secondLine"
			:linkedItems="linkedItems"
			:columns="columns"
			:rowData="rowDataSource"
			:preferenceApp="preferenceApp"
			:preferenceKey="preferenceKey"
			:bulkActions="bulkActions"
			:toolbarSelectionActions="toolbarSelectionActions"
			:selectionLabel="selectionLabel"
			:selectionLabelOne="selectionLabelOne"
			:showClearSelection="showClearSelection"
			:sideCards="sideCards"
			:sideCardsPlacement="sideCardsPlacement"
			:groupBy="groupBy"
			:facets="facets"
			:facetPresentation="facetPresentation"
			@changed="onBrowserChanged" />
		<template v-else>
			<!-- Upload error -->
			<div v-if="uploadError" class="cn-sidebar-tab__upload-error">
				{{ uploadError }}
			</div>

			<!-- Share toggle — seeds from schema config (defaultAutoShare) or
		     from the `defaultShare` prop. Hidden via `showShareToggle=false`. -->
			<NcCheckboxRadioSwitch
				v-if="showShareToggle"
				v-model="share"
				class="cn-sidebar-tab__share"
				:disabled="loading"
				type="switch">
				{{ shareLabel }}
			</NcCheckboxRadioSwitch>

			<!-- File drop zone -->
			<div
				class="cn-sidebar-tab__dropzone"
				:class="{ 'cn-sidebar-tab__dropzone--active': isDragOver }"
				role="button"
				tabindex="0"
				@click="triggerFileInput"
				@keydown.enter.prevent="triggerFileInput"
				@keydown.space.prevent="triggerFileInput"
				@dragover.prevent="onDragOver"
				@dragleave.prevent="onDragLeave"
				@drop.prevent="onDrop">
				<!--
				`:ref` (dynamic), not `ref` (static), and this is load-bearing.

				Every other binding on this input is static, and Vue caches the
				`@change` handler, so with a STATIC ref the compiler hoists the
				whole vnode to module scope. A hoisted vnode is created once,
				outside any render, so its ref carries no owner instance
				(`rawRef.i === null`).

				`setRef()` guards that — but the guard AND its early `return`
				live inside `if (process.env.NODE_ENV !== 'production')`. In a
				development build you get the warning "Missing ref owner
				context. ref cannot be used on hoisted vnodes." and nothing
				breaks. In a PRODUCTION build the guard is compiled out and
				execution falls through to `owner.refs`, throwing
				`TypeError: Cannot read properties of null (reading 'refs')`
				— which aborts the render of whatever mounted this tab.

				Measured: hrmq's detail pages (the only pages in the fleet that
				reach CnIntegrationWidget through a `widgets[]` grid) rendered a
				COMPLETELY BLANK content pane in production while looking fine
				in dev. A dynamic ref is compiled as a patchable prop, so the
				vnode is created inside the render function and owns a proper
				instance.
			-->
				<input
					:ref="fileInputRef"
					type="file"
					multiple
					class="cn-sidebar-tab__file-input"
					:aria-label="dropZoneLabel"
					@change="onFileUpload">
				<Upload :size="24" class="cn-sidebar-tab__dropzone-icon" />
				<span class="cn-sidebar-tab__dropzone-text">{{ dropZoneLabel }}</span>
			</div>

			<!-- File list. Each row borrows what Nextcloud already has on this
		     page: the theme's own mime icon (OC.MimeType), the core preview
		     endpoint for images, the Viewer for opening, and the Files sidebar
		     for details, sharing and versions. Nothing of the Files app is
		     rebuilt here; the row hands over to it. -->
			<NcLoadingIcon v-if="loading" />
			<NcEmptyContent
				v-else-if="files.length === 0"
				class="cn-sidebar-tab__empty"
				:name="noFilesLabel"
				:description="dropZoneLabel">
				<template #icon>
					<Paperclip :size="44" />
				</template>
			</NcEmptyContent>
			<div v-else class="cn-sidebar-tab__list">
				<NcListItem
					v-for="file in files"
					:key="file.id"
					:name="file.name || file.title"
					:bold="false"
					:forceDisplayActions="true"
					@click="openFile(file)">
					<template #icon>
						<img
							v-if="!hostViewsFiles && previewUrlFor(file)"
							class="cn-sidebar-tab__thumb"
							:src="previewUrlFor(file)"
							alt=""
							loading="lazy"
							@error="onPreviewError(file)">
						<img
							v-else-if="mimeIconFor(file)"
							class="cn-sidebar-tab__mime"
							:src="mimeIconFor(file)"
							alt="">
						<FileOutline v-else :size="32" />
					</template>
					<template #subname>
						<span class="cn-sidebar-tab__meta">
							<span>{{ formatFileSize(file.size) }}</span>
							<template v-if="modifiedAt(file)">
								<span aria-hidden="true"> · </span>
								<NcDateTime :timestamp="modifiedAt(file)" :ignoreSeconds="true" />
							</template>
							<template v-if="labelsOf(file)">
								<span aria-hidden="true"> · </span>
								<span>{{ labelsOf(file) }}</span>
							</template>
						</span>
					</template>
					<template #actions>
						<NcActionButton :closeAfterClick="true" @click="openFile(file)">
							<template #icon>
								<OpenInNew :size="20" />
							</template>
							{{ openLabel }}
						</NcActionButton>
						<!-- OpenRegister's Office page applies the object rule:
						     update edits, read views, no read is a 404. -->
						<NcActionLink
							v-if="!hostViewsFiles && officeOpens(file)"
							:href="officeUrlFor(file)"
							target="_blank"
							:closeAfterClick="true">
							<template #icon>
								<FileDocumentEditOutline :size="20" />
							</template>
							{{ openInOfficeLabel }}
						</NcActionLink>
						<NcActionLink
							v-if="!hostViewsFiles && file.id"
							:href="downloadUrlFor(file)"
							:download="file.name || file.title || ''"
							:closeAfterClick="true">
							<template #icon>
								<Download :size="20" />
							</template>
							{{ downloadLabel }}
						</NcActionLink>
						<NcActionButton
							v-if="!hostViewsFiles && canShowDetails() && file.path"
							:closeAfterClick="true"
							@click="showDetails(file)">
							<template #icon>
								<InformationOutline :size="20" />
							</template>
							{{ detailsLabel }}
						</NcActionButton>
						<NcActionLink
							v-if="!hostViewsFiles && file.id"
							:href="showInFilesUrl(file)"
							target="_blank"
							:closeAfterClick="true">
							<template #icon>
								<FolderOutline :size="20" />
							</template>
							{{ showInFilesLabel }}
						</NcActionLink>
						<NcActionButton v-if="!hostViewsFiles && file.id" :closeAfterClick="true" @click="copyLink(file)">
							<template #icon>
								<LinkVariant :size="20" />
							</template>
							{{ copyLinkLabel }}
						</NcActionButton>
						<NcActionSeparator />
						<NcActionButton :closeAfterClick="true" @click="deleteFile(file)">
							<template #icon>
								<Delete :size="20" />
							</template>
							{{ deleteLabel }}
						</NcActionButton>
					</template>
				</NcListItem>
			</div>
			<NcButton
				v-if="files.length < total"
				variant="tertiary"
				:wide="true"
				:disabled="loadingMore"
				class="cn-sidebar-tab__load-more"
				@click="loadMore">
				<template v-if="loadingMore" #icon>
					<NcLoadingIcon :size="20" />
				</template>
				{{ loadMoreLabel }}
			</NcButton>
		</template>
		<CnFilePreview v-if="previewFile" :file="previewFile" @close="previewFile = null" />
	</div>
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import axios from '@nextcloud/axios'
import { getCapabilities } from '@nextcloud/capabilities'
import { translate as t } from '@nextcloud/l10n'
import { generateRemoteUrl, generateUrl } from '@nextcloud/router'
import {
	NcActionButton,
	NcActionLink,
	NcActionSeparator,
	NcButton,
	NcCheckboxRadioSwitch,
	NcDateTime,
	NcEmptyContent,
	NcListItem,
	NcLoadingIcon,
} from '@nextcloud/vue'
import Delete from 'vue-material-design-icons/Delete.vue'
import Download from 'vue-material-design-icons/Download.vue'
import FileDocumentEditOutline from 'vue-material-design-icons/FileDocumentEditOutline.vue'
import FileOutline from 'vue-material-design-icons/FileOutline.vue'
import FolderOutline from 'vue-material-design-icons/FolderOutline.vue'
import InformationOutline from 'vue-material-design-icons/InformationOutline.vue'
import LinkVariant from 'vue-material-design-icons/LinkVariant.vue'
import OpenInNew from 'vue-material-design-icons/OpenInNew.vue'
import Paperclip from 'vue-material-design-icons/Paperclip.vue'
import Upload from 'vue-material-design-icons/Upload.vue'
import CnFilePreview from '../CnFilePreview/CnFilePreview.vue'
import CnFilesBrowser from '../CnFilesBrowser/CnFilesBrowser.vue'
import { useFileOpener } from '../../composables/useFileOpener.js'
import { discardResponseBody } from '../../utils/discardResponseBody.js'
import { fileViewUrl } from '../../utils/fileViewUrl.js'
import { buildHeaders, prefixUrl } from '../../utils/index.js'
import { indexRowData, objectDisplayName, resolveObjectFolderInfo } from '../CnFilesBrowser/filesBrowser.js'
import { createOpenRegisterSource } from '../CnFilesBrowser/openRegisterSource.js'

/**
 * The mime types Nextcloud Office opens by default for the current person.
 *
 * richdocuments publishes its capabilities only to a person it lets use
 * Office, so an empty list means no Office here, or none for them.
 *
 * @return {Array<string>} The mime types, or an empty list.
 */
function readOfficeMimetypes() {
	try {
		const mimetypes = getCapabilities()?.richdocuments?.mimetypes
		return Array.isArray(mimetypes) ? mimetypes.filter((mime) => typeof mime === 'string') : []
	} catch {
		return []
	}
}

export default {
	name: 'CnFilesTab',

	components: {
		CnFilePreview,
		CnFilesBrowser,
		NcActionButton,
		NcActionLink,
		NcActionSeparator,
		NcButton,
		NcCheckboxRadioSwitch,
		NcDateTime,
		NcEmptyContent,
		NcListItem,
		NcLoadingIcon,
		Delete,
		Download,
		FileDocumentEditOutline,
		FileOutline,
		FolderOutline,
		InformationOutline,
		LinkVariant,
		OpenInNew,
		Paperclip,
		Upload,
	},

	props: {
		/** ID of the object this tab belongs to */
		objectId: { type: String, required: true },
		/** OpenRegister register slug */
		register: { type: String, default: '' },
		/** JSON Schema definition for the object */
		schema: { type: String, default: '' },
		/** Base URL for the OpenRegister API */
		apiBase: { type: String, default: '/apps/openregister/api' },
		/**
		 * The host app's own view path for a file, with `{register}`, `{schema}`,
		 * `{objectId}` and `{fileId}` placeholders. When set, a file opens only
		 * there, in a new tab, so the host sees every opening (an audit, a
		 * watermark): the tab shows the plain list (no folder browser), no
		 * thumbnails, and none of the actions that reach the stored file itself
		 * (Office, Download, Details, Show in Files, Copy link).
		 */
		viewUrl: { type: String, default: '' },
		/** Text shown inside the file drop zone */
		dropZoneLabel: { type: String, default: () => t('nextcloud-vue', 'Drop files here or click to browse') },
		/** Text shown when no files are attached */
		noFilesLabel: { type: String, default: () => t('nextcloud-vue', 'No files attached') },
		/** Label for the open/view file action */
		openLabel: { type: String, default: () => t('nextcloud-vue', 'Open') },
		/**
		 * Label of the action that opens a document in Nextcloud Office through
		 * OpenRegister's Office page. Shown only when Office is there for this
		 * person and opens the file's type; the page opens it for editing or
		 * read-only by the object's own rule.
		 */
		openInOfficeLabel: { type: String, default: () => t('nextcloud-vue', 'Open in Office') },
		/** Label for the delete action */
		deleteLabel: { type: String, default: () => t('nextcloud-vue', 'Delete') },
		/** What the files browser's root crumb reads; null shows the object's name, else the folder's own name. */
		browserRootLabel: { type: String, default: null },
		/**
		 * Where the files browser reads the object's folder from.
		 * `openregister` (the default) goes through OpenRegister's files API under
		 * the object's access rule, so anyone who may read the object sees its
		 * files, without a share. `webdav` is the earlier behaviour: the folder is
		 * looked up in the person's own Files over WebDAV and the browser shows
		 * only when it is shared with them.
		 */
		source: {
			type: String,
			default: 'openregister',
			validator: (value) => ['openregister', 'webdav'].includes(value),
		},

		/** Forwarded to CnFilesBrowser: a primary "Add files" button beside the New menu. */
		uploadButton: { type: Boolean, default: false },
		/** Whether the bar has the New menu; `false` leaves it out (CnFilesBrowser `newMenu`). */
		newMenu: { type: Boolean, default: true },
		/** Whether the bar has a New folder button (CnFilesBrowser `folderButton`). */
		folderButton: { type: Boolean, default: false },
		/** Forwarded to CnFilesBrowser: the drop state drawn over the list ("Drop to add") and announced. */
		dropOverlay: { type: Boolean, default: false },
		/** Forwarded to CnFilesBrowser: the drop state's line ("Laat los om toe te voegen"); the library's own without it. */
		dropLabel: { type: String, default: undefined },
		/** Forwarded to CnFilesBrowser: the drop state's second line, `{count}` the files dragged; it also makes the overlay fill the panel. */
		dropDetail: { type: [String, Array], default: '' },
		/** Forwarded to CnFilesBrowser: named values filled into `dropDetail`. */
		dropDetailValues: { type: Object, default: null },
		/** Forwarded to CnFilesBrowser: "Or drag files onto this list." under the list. */
		dropHint: { type: Boolean, default: false },
		/**
		 * The host's own actions on each file row of the browser, forwarded
		 * to CnFilesBrowser's `rowActions`: declared like any manifest action
		 * and dispatched with the file's id, name and path merged in.
		 *
		 * @type {Array<{id: string, label: string, icon?: string, type?: string, target?: string, props?: object}>}
		 */
		rowActions: { type: Array, default: () => [] },
		/**
		 * Forwarded to CnFilesBrowser's `comments`: offer the comments
		 * Nextcloud stores against each file (a row action, a count and a
		 * panel). Default false, so an existing host is unchanged.
		 */
		comments: { type: Boolean, default: false },
		/**
		 * The host's own entries in the browser's New menu, forwarded to
		 * CnFilesBrowser's `newActions`: declared like a row action and
		 * dispatched with the folder rather than a row, for things like
		 * "new from template" or "request a file from a party".
		 *
		 * @type {Array<{id: string, label: string, icon?: string, type?: string, target?: string, props?: object}>}
		 */
		newActions: { type: Array, default: () => [] },
		/**
		 * An app endpoint that answers the object's linked files, rows the
		 * browser shows after the folder's own (files the host joined from
		 * another object's folder). App-relative; `{objectId}` is replaced.
		 * The response is an array (or `{ items: [] }`) of
		 * `{ id, name, mime?, size?, mtime?, href?, downloadHref?, note?, noteHref? }`.
		 * Null fetches nothing.
		 */
		linkedItemsUrl: { type: String, default: null },
		/**
		 * Forwarded to CnFilesBrowser: the columns the browser shows, built-in
		 * names or declared columns (`{ key, label, source, formatter }`).
		 * A `source: 'row'` column reads the host's record for the file from
		 * `rowDataUrl`. None keeps name, size and modified.
		 *
		 * @type {Array<string|object>}
		 */
		columns: { type: Array, default: () => [] },
		/** Forwarded to CnFilesBrowser: the app id the user's column choice is stored under; unset offers no Columns chooser. */
		preferenceApp: { type: String, default: '' },
		/** Forwarded to CnFilesBrowser: the key the column choice is stored under. */
		preferenceKey: { type: String, default: 'files-browser-columns' },
		/**
		 * An app endpoint that answers the host's own record per file, for the
		 * browser's `source: 'row'` columns. App-relative; `{objectId}` is
		 * replaced. Read once per listing. The answer is a list of records
		 * (or the list at `rowDataPath`, or under `items` or `results`), each
		 * naming its file in `rowDataKey`. Null reads nothing.
		 */
		rowDataUrl: { type: String, default: null },
		/**
		 * Forwarded to CnFilesBrowser: the host's actions on a selection of
		 * files. With at least one, files get checkboxes and a bulk bar.
		 *
		 * @type {Array<{id: string, label: string, icon?: string, type?: string, target?: string, props?: object}>}
		 */
		bulkActions: { type: Array, default: () => [] },
		/** Forwarded to CnFilesBrowser: bulk actions as toolbar buttons, off while nothing is ticked. */
		toolbarSelectionActions: { type: Array, default: () => [] },
		/** Forwarded to CnFilesBrowser: the bulk bar's count, a template with `{count}`. */
		selectionLabel: { type: String, default: '' },
		/** Forwarded to CnFilesBrowser: the bulk bar's count for one file. */
		selectionLabelOne: { type: String, default: '' },
		/** Forwarded to CnFilesBrowser: whether the bulk bar ends in "Clear selection". */
		showClearSelection: { type: Boolean, default: true },
		/**
		 * Forwarded to CnFilesBrowser: cards beside the list about the last
		 * selected file.
		 *
		 * @type {Array<{id: string, title: string, fields?: Array<object>, actions?: Array<object>}>}
		 */
		sideCards: { type: Array, default: () => [] },
		/** Forwarded to CnFilesBrowser: `page-side` puts the side cards in the detail page's side column. */
		sideCardsPlacement: { type: String, default: 'beside' },
		/** Forwarded to CnFilesBrowser: the key of a declared column to group the files on. */
		groupBy: { type: String, default: '' },
		/**
		 * Forwarded to CnFilesBrowser: keys of declared columns to filter on,
		 * a chip per value in use.
		 *
		 * @type {string[]}
		 */
		facets: { type: Array, default: () => [] },
		/** How the facets are drawn: `chips` or `menu` (CnFilesBrowser `facetPresentation`). */
		facetPresentation: { type: String, default: 'chips' },
		/** Forwarded to CnFilesBrowser: the host's own buttons in the bar. */
		headerActions: { type: Array, default: () => [] },
		/** Forwarded to CnFilesBrowser: one visible button on every file row. */
		rowButton: { type: Object, default: null },
		/** Forwarded to CnFilesBrowser: the review summary above the list. */
		reviewSummary: { type: Object, default: null },
		/** Forwarded to CnFilesBrowser: the host's own line under the list. */
		footnote: { type: String, default: '' },
		/** Forwarded to CnFilesBrowser: the second line under each file's name. */
		nameSecondary: { type: String, default: '' },
		/** Forwarded to CnFilesBrowser: the second line as a list of fields, or variants. */
		secondLine: { type: Array, default: null },
		/** A dotted path to the list of records in the `rowDataUrl` answer; empty reads the answer itself. */
		rowDataPath: { type: String, default: '' },
		/** The record field that holds the Nextcloud file id. */
		rowDataKey: { type: String, default: 'fileId' },
		/** Label of the Download action. */
		downloadLabel: { type: String, default: () => t('nextcloud-vue', 'Download') },
		/** Label of the action that opens the Files sidebar on the file. */
		detailsLabel: { type: String, default: () => t('nextcloud-vue', 'Details and sharing') },
		/** Label of the link that opens the file in the Files app. */
		showInFilesLabel: { type: String, default: () => t('nextcloud-vue', 'Show in Files') },
		/** Label of the action that copies the file permalink. */
		copyLinkLabel: { type: String, default: () => t('nextcloud-vue', 'Copy link') },
		/** Label for the load-more button */
		loadMoreLabel: { type: String, default: () => t('nextcloud-vue', 'Load more') },
		/**
		 * Whether to render the "share uploaded files" toggle. Off by default;
		 * when false, uploads never set the share flag (no auto-publish).
		 *
		 * @type {boolean}
		 */
		showShareToggle: { type: Boolean, default: false },
		/**
		 * Initial state for the share toggle. `true`/`false` wins outright;
		 * `null` (the default) defers to the schema's
		 * `configuration.defaultAutoShare` from OpenRegister.
		 *
		 * @type {boolean|null}
		 */
		defaultShare: { type: Boolean, default: null },
		/** Label for the share toggle */
		shareLabel: { type: String, default: () => t('nextcloud-vue', 'Share uploaded files') },
	},

	data() {
		return {
			previewFile: null,
			files: [],
			loading: false,
			loadingMore: false,
			isDragOver: false,
			uploadError: '',
			page: 1,
			total: 0,
			limit: 20,
			share: false,
			/** The object's folder as a user-relative path, or null while unresolved or absent. */
			browserRoot: null,
			/** The browser's data source for `source: 'openregister'`, or null for WebDAV. */
			browserSource: null,
			browserObjectName: null,
			linkedItems: [],
			/** File ids whose preview request failed, so the row falls back to the mime icon. */
			previewFailed: {},
			/**
			 * The file input element, set by the template's function ref.
			 *
			 * Held here rather than read back through `$refs` so the ref stays
			 * DYNAMIC — see the long comment on the input itself for why a
			 * static ref on this element is a production crash.
			 *
			 * @type {HTMLInputElement|null}
			 */
			fileInputEl: null,
			/** The mime types Nextcloud Office opens for this person; empty without Office. */
			officeMimetypes: readOfficeMimetypes(),
		}
	},

	computed: {
		/**
		 * Whether the host names its own view path, so a file opens only there.
		 *
		 * @return {boolean} true when `viewUrl` is set.
		 * @spec openspec/changes/files-open-through-the-hosts-view-path/specs/files-browser/spec.md#requirement-a-host-can-name-the-only-path-a-file-opens-through
		 */
		hostViewsFiles() {
			return typeof this.viewUrl === 'string' && this.viewUrl.trim() !== ''
		},

		/**
		 * The browser's `rowData`: a function that reads the host's records
		 * from `rowDataUrl` and keys them by file id, or null without a url.
		 * The browser calls it once per listing.
		 *
		 * @return {(function(): Promise<object>)|null} The row data source.
		 * @spec openspec/changes/files-browser-hosts-a-documents-list/specs/files-browser/spec.md
		 */
		rowDataSource() {
			if (!this.rowDataUrl || !this.objectId) {
				return null
			}
			const url = generateUrl(this.rowDataUrl.replace('{objectId}', encodeURIComponent(this.objectId)))
			const path = this.rowDataPath
			const key = this.rowDataKey
			return async () => {
				const { data } = await axios.get(url)
				return indexRowData(data, { path, key })
			}
		},

		/**
		 * The root crumb: the host's label, else the object's name (its folder
		 * on disk is called after its uuid), else the folder's own name.
		 *
		 * @return {string|null}
		 * @spec openspec/changes/dutch-library-strings-and-files-crumb/specs/dutch-library-strings-and-files-crumb/spec.md#requirement-the-files-browser-names-the-object-in-its-root-crumb
		 */
		effectiveBrowserRootLabel() {
			return this.browserRootLabel || this.browserObjectName || null
		},
	},

	watch: {
		// Match every other CnObjectSidebar tab — a single immediate
		// `objectId` watcher drives all initial loads. Folding the
		// share-toggle seed in here avoids two concurrent GETs of
		// `schemas/{schema}` on mount (one per immediate watcher).
		objectId: {
			immediate: true,
			handler(id) {
				if (id) {
					this.fetchFiles()
				}
				this.applyShareDefault()
				this.resolveBrowserRoot()
				this.fetchLinkedItems()
			},
		},

		linkedItemsUrl() {
			this.fetchLinkedItems()
		},

		source() {
			this.resolveBrowserRoot()
		},
	},

	methods: {
		/**
		 * Function ref for the file input.
		 *
		 * A method (not an inline arrow in the template) so the binding is a
		 * stable reference across renders and Vue does not detach/reattach the
		 * ref on every patch. Being a function ref is what keeps the vnode
		 * dynamic — see the template comment on the input.
		 *
		 * @param {HTMLInputElement|null} el The element, or null on unmount.
		 * @return {void}
		 */
		fileInputRef(el) {
			this.fileInputEl = el || null
		},

		/**
		 * Find the object's folder for the browser, or leave the legacy list.
		 *
		 * @return {Promise<void>}
		 */
		/**
		 * The browser changed the folder: refresh the object's file list and
		 * the linked rows, since a join or a move can change either.
		 *
		 * @return {void}
		 */
		onBrowserChanged() {
			this.fetchFiles()
			this.fetchLinkedItems()
		},

		/**
		 * Read the object's linked files from the host's endpoint, if any.
		 *
		 * A failure leaves the last list in place and logs at debug: the
		 * folder's own rows are the surface, the linked rows a supplement.
		 *
		 * @return {Promise<void>}
		 */
		async fetchLinkedItems() {
			if (!this.linkedItemsUrl || !this.objectId) {
				this.linkedItems = []
				return
			}
			try {
				const url = generateUrl(this.linkedItemsUrl.replace('{objectId}', encodeURIComponent(this.objectId)))
				const { data } = await axios.get(url)
				const items = Array.isArray(data) ? data : (Array.isArray(data?.items) ? data.items : [])
				this.linkedItems = items.filter((item) => item && typeof item === 'object')
			} catch (error) {
				// eslint-disable-next-line no-console
				console.debug('[CnFilesTab] linked items not read', error)
			}
		},

		async resolveBrowserRoot() {
			this.browserRoot = null
			this.browserSource = null
			this.browserObjectName = null
			if (!this.objectId || !this.register || !this.schema) {
				return
			}
			if (this.source === 'openregister') {
				await this.resolveOpenRegisterSource()
				return
			}
			let remoteUrl
			try {
				remoteUrl = generateRemoteUrl('dav')
			} catch {
				return
			}
			const info = await resolveObjectFolderInfo({
				apiBase: this.apiBase,
				register: this.register,
				schema: this.schema,
				objectId: this.objectId,
				uid: getCurrentUser()?.uid || '',
				remoteUrl,
			})
			this.browserRoot = info === null ? null : info.path
			this.browserObjectName = info === null ? null : info.name
		},

		/**
		 * Use OpenRegister's files API for the browser, when this person may read
		 * the object's folder through it. A listing that fails (no read on the
		 * object, or an OpenRegister without the folder endpoints) leaves the
		 * legacy list, as an unresolved WebDAV folder did.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/changes/files-browser-openregister-source/specs/files-browser/spec.md
		 */
		async resolveOpenRegisterSource() {
			const objectId = this.objectId
			const source = createOpenRegisterSource({
				apiBase: this.apiBase,
				register: this.register,
				schema: this.schema,
				objectId,
			})
			try {
				await source.list('/')
			} catch {
				return
			}
			if (objectId !== this.objectId) {
				return
			}
			this.browserSource = source
			this.browserRoot = '/'
			this.fetchObjectName()
		},

		/**
		 * Read the object's name for the root crumb, by the same rule the WebDAV
		 * path uses (`objectDisplayName`: never the uuid). The OpenRegister path
		 * has no folder lookup to piggyback on, so this is its one object read.
		 * A failure keeps the crumb on its default.
		 *
		 * @return {Promise<void>}
		 */
		async fetchObjectName() {
			const objectId = this.objectId
			try {
				const { data } = await axios.get(generateUrl(`${this.apiBase}/objects/{register}/{schema}/{objectId}`, {
					register: this.register,
					schema: this.schema,
					objectId,
				}))
				if (objectId === this.objectId) {
					this.browserObjectName = objectDisplayName(data, objectId)
				}
			} catch {
				// The crumb keeps its default.
			}
		},

		async fetchFiles(append = false) {
			if (!this.register || !this.schema) {
				return
			}
			if (append) {
				this.loadingMore = true
			} else {
				this.loading = true
			}
			try {
				const params = new URLSearchParams({ limit: this.limit, _page: this.page })
				const response = await fetch(
					prefixUrl(`${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/files?${params}`),
					{ headers: buildHeaders() },
				)
				if (response.ok) {
					const data = await response.json()
					const results = data.results || data || []
					this.files = append ? [...this.files, ...results] : results
					this.total = data.total || this.files.length
				}
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnFilesTab: Failed to fetch files', err)
			} finally {
				this.loading = false
				this.loadingMore = false
			}
		},

		loadMore() {
			this.page++
			this.fetchFiles(true)
		},

		/**
		 * Seed the `share` toggle. The `defaultShare` prop wins when set
		 * (non-null); otherwise we look up the active schema's
		 * `configuration.defaultAutoShare` from OpenRegister and use that.
		 * Network failure or missing key → keep the safe default (false) so
		 * a hiccup never silently flips uploads to "share".
		 *
		 * @return {Promise<void>}
		 */
		async applyShareDefault() {
			if (this.defaultShare !== null && this.defaultShare !== undefined) {
				this.share = !!this.defaultShare
				return
			}
			this.share = false
			if (!this.schema) {
				return
			}
			try {
				const response = await fetch(
					prefixUrl(`${this.apiBase}/schemas/${this.schema}`),
					{ headers: buildHeaders() },
				)
				if (!response.ok) {
					discardResponseBody(response)
					return
				}
				const data = await response.json().catch(() => null)
				if (data?.configuration?.defaultAutoShare === true) {
					this.share = true
				}
			} catch (err) {
				// Non-fatal — keep the safe default, but surface the
				// failure so a missing toggle default isn't silent.
				// eslint-disable-next-line no-console
				console.error('CnFilesTab: Failed to fetch schema default for share toggle', err)
			}
		},

		triggerFileInput() {
			this.fileInputEl?.click()
		},

		onDragOver() {
			this.isDragOver = true
		},

		onDragLeave() {
			this.isDragOver = false
		},

		onDrop(event) {
			this.isDragOver = false
			const droppedFiles = event.dataTransfer?.files
			if (droppedFiles?.length) {
				this.uploadFiles(droppedFiles)
			}
		},

		async onFileUpload(event) {
			const inputFiles = event.target.files
			if (!inputFiles?.length) {
				return
			}
			await this.uploadFiles(inputFiles)
			if (this.fileInputEl) {
				this.fileInputEl.value = ''
			}
		},

		/**
		 * Store files on the object, then refresh its list; when the object had
		 * no folder yet, resolve the browser root again, since the upload made it.
		 *
		 * @spec openspec/changes/files-browser-openregister-source/specs/files-browser/spec.md#requirement-the-files-tab-reads-an-objects-folder-through-openregister-by-default
		 * @param {FileList|Array<File>} fileList The files.
		 * @return {Promise<void>}
		 */
		async uploadFiles(fileList) {
			if (!fileList?.length || !this.register || !this.schema) {
				return
			}
			this.uploadError = ''
			const formData = new FormData()
			for (const file of fileList) {
				formData.append('files[]', file)
			}
			// Only forward the share flag when the toggle is actually visible.
			// Hiding the toggle (showShareToggle=false) means "don't auto-publish".
			if (this.showShareToggle) {
				formData.append('share', String(this.share))
			}

			this.loading = true
			try {
				const response = await fetch(
					prefixUrl(`${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/filesMultipart`),
					{
						method: 'POST',
						headers: { requesttoken: OC?.requestToken || '', 'OCS-APIREQUEST': 'true' },
						body: formData,
					},
				)
				if (!response.ok) {
					const data = await response.json().catch(() => ({}))
					this.uploadError = data.detail || data.message || data.error || `Upload failed (${response.status})`
					return
				}
				await this.fetchFiles()
				// An object without a folder has no browser: the folder only
				// exists once its first file is stored. Look again now, so the
				// first upload lands in the browser instead of the legacy list.
				if (this.browserRoot === null) {
					await this.resolveBrowserRoot()
				}
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnFilesTab: Failed to upload file', err)
				this.uploadError = 'Upload failed: could not connect to server'
			} finally {
				this.loading = false
			}
		},

		/**
		 * Whether the Files app's details sidebar is on this page.
		 *
		 * It is when the host page dispatched Nextcloud's `LoadSidebar` event
		 * server-side; then `OCA.Files.Sidebar.open(path)` shows the same
		 * sharing, versions, comments and activity tabs the Files app shows.
		 * Absent, the row offers no details action rather than a dead one. A
		 * method rather than a computed: the global is not reactive, so a
		 * cached answer from before the sidebar script ran would stay wrong.
		 *
		 * @return {boolean} true when the sidebar can be opened.
		 */
		canShowDetails() {
			return typeof window !== 'undefined' && typeof window.OCA?.Files?.Sidebar?.open === 'function'
		},

		/**
		 * The file's path relative to the user's files root, which is the path
		 * the Viewer and the Files sidebar take. OpenRegister reports the node's
		 * full path (`/{uid}/files/…`), so the first two segments come off.
		 *
		 * @param {string} path The node path as OpenRegister reports it.
		 * @return {string} The user-relative path, `/` at least.
		 */
		userRelativePath(path) {
			const stripped = String(path || '').replace(/^\/[^/]+\/files(?=\/|$)/, '')
			return stripped === '' ? '/' : stripped
		},

		/**
		 * The theme's own icon for the file's mime type, the one the Files app
		 * draws, or null on a page without Nextcloud's core script.
		 *
		 * @param {object} file The file row.
		 * @return {string|null} The icon url.
		 */
		mimeIconFor(file) {
			const getIconUrl = typeof window !== 'undefined' ? window.OC?.MimeType?.getIconUrl : null
			if (typeof getIconUrl !== 'function') {
				return null
			}
			const mime = file.type || file.mimetype || file.mimeType || ''
			try {
				return getIconUrl(mime) || null
			} catch {
				return null
			}
		},

		/**
		 * A small preview for an image, through Nextcloud's core preview
		 * endpoint, or null for anything else or after the preview failed once.
		 *
		 * @param {object} file The file row.
		 * @return {string|null} The preview url.
		 */
		previewUrlFor(file) {
			const mime = file.type || file.mimetype || file.mimeType || ''
			if (!file.id || !/^image\//i.test(mime) || /svg/i.test(mime) || this.previewFailed[file.id]) {
				return null
			}
			return generateUrl('/core/preview?fileId={fileId}&x=64&y=64&a=1', { fileId: file.id })
		},

		/**
		 * Remember that a preview did not load, so the row shows the mime icon.
		 *
		 * @param {object} file The file row.
		 * @return {void}
		 */
		onPreviewError(file) {
			this.previewFailed = { ...this.previewFailed, [file.id]: true }
		},

		/**
		 * The file's modification moment as a Date, or null when unknown.
		 *
		 * @param {object} file The file row.
		 * @return {Date|null} The moment.
		 */
		modifiedAt(file) {
			const raw = file.modified || file.updated || ''
			if (!raw) {
				return null
			}
			const date = new Date(raw)
			return Number.isNaN(date.getTime()) ? null : date
		},

		/**
		 * The file's labels (Nextcloud tags), joined for the meta line.
		 *
		 * @param {object} file The file row.
		 * @return {string} The labels, or the empty string.
		 */
		labelsOf(file) {
			return Array.isArray(file.labels) ? file.labels.filter(Boolean).join(', ') : ''
		},

		/**
		 * The download url for a file, through OpenRegister's file endpoint,
		 * which streams the node the object owns.
		 *
		 * @param {object} file The file row.
		 * @return {string} The url.
		 */
		downloadUrlFor(file) {
			return `${this.apiBase}/files/${encodeURIComponent(String(file.id))}/download`
		},

		/**
		 * Whether Nextcloud Office opens this file for this person.
		 *
		 * @param {object} file The file row.
		 * @return {boolean} true when the Office action applies.
		 */
		officeOpens(file) {
			const mime = file.type || file.mimetype || file.mimeType || ''
			return Boolean(file.id) && mime !== '' && this.officeMimetypes.includes(mime)
		},

		/**
		 * OpenRegister's Office page for a file of this object, which checks the
		 * object rule and opens the document editable or read-only.
		 *
		 * @param {object} file The file row.
		 * @return {string} The url.
		 */
		officeUrlFor(file) {
			const appBase = /\/api\/?$/.test(this.apiBase) ? this.apiBase.replace(/\/api\/?$/, '') : '/apps/openregister'
			const segments = [this.register, this.schema, this.objectId, String(file.id)].map((part) => encodeURIComponent(String(part)))
			return prefixUrl(`${appBase}/office/${segments.join('/')}`)
		},

		/**
		 * The Files app's permalink for a file: opens the Files app at the
		 * file's folder with the file selected.
		 *
		 * @param {object} file The file row.
		 * @return {string} The url.
		 */
		showInFilesUrl(file) {
			return generateUrl('/f/{fileid}', { fileid: file.id })
		},

		/**
		 * Open the Files sidebar on this file: details, sharing, versions,
		 * comments and activity, exactly as the Files app offers them.
		 *
		 * @param {object} file The file row.
		 * @return {void}
		 */
		showDetails(file) {
			if (!this.canShowDetails() || !file.path) {
				return
			}
			window.OCA.Files.Sidebar.open(this.userRelativePath(file.path))
		},

		/**
		 * Put the file's permalink on the clipboard and say so.
		 *
		 * @param {object} file The file row.
		 * @return {Promise<void>}
		 */
		async copyLink(file) {
			const href = new URL(this.showInFilesUrl(file), window.location.origin).href
			try {
				await navigator.clipboard.writeText(href)
				const { showSuccess } = await import('@nextcloud/dialogs')
				showSuccess(t('nextcloud-vue', 'Link copied'))
			} catch {
				const { showError } = await import('@nextcloud/dialogs')
				showError(t('nextcloud-vue', 'The link could not be copied'))
			}
		},

		/**
		 * Show a file in the in-page preview.
		 *
		 * @param {object} file The file to preview.
		 */
		showPreview(file) {
			this.previewFile = file
		},

		/**
		 * Open a file through the shared opener (Viewer, preview, browser, Files),
		 * or through the host's view path when it names one.
		 *
		 * @param {object} file The file row.
		 * @spec openspec/changes/files-open-through-the-hosts-view-path/specs/files-browser/spec.md#requirement-a-host-can-name-the-only-path-a-file-opens-through
		 */
		openFile(file) {
			const hostUrl = fileViewUrl(this.viewUrl, { register: this.register, schema: this.schema, objectId: this.objectId }, file)
			if (hostUrl !== '') {
				window.open(hostUrl, '_blank', 'noopener,noreferrer')
				return
			}
			useFileOpener({
				onPreview: this.showPreview,
				userRelativePath: this.userRelativePath,
				anyAccessUrl: true,
				filesAppUrl: (f) => {
					const dirPath = f.path ? f.path.substring(0, f.path.lastIndexOf('/')) : ''
					const cleanPath = dirPath.replace(/^\/admin\/files\//, '/')
					return `/index.php/apps/files/files/${f.id}?dir=${encodeURIComponent(cleanPath)}&openfile=true`
				},
			}).open(file)
		},

		async deleteFile(file) {
			if (!this.register || !this.schema) {
				return
			}
			try {
				await fetch(
					prefixUrl(`${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/files/${file.id}`),
					{ method: 'DELETE', headers: buildHeaders() },
				)
				this.files = this.files.filter((f) => f.id !== file.id)
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('CnFilesTab: Failed to delete file', err)
			}
		},

		formatFileSize(bytes) {
			const sizes = ['Bytes', 'KB', 'MB', 'GB']
			if (!bytes || bytes === 0) {
				return 'n/a'
			}
			const i = parseInt(Math.floor(Math.log(bytes) / Math.log(1024)))
			if (i === 0) {
				return '< 1 KB'
			}
			return (bytes / Math.pow(1024, i)).toFixed(1) + ' ' + sizes[i]
		},
	},
}
</script>

<style scoped>
.cn-sidebar-tab { padding: 12px; }

.cn-sidebar-tab__upload-error {
	padding: 8px 12px;
	margin-bottom: 8px;
	border-radius: var(--border-radius, 4px);
	background-color: var(--color-error-light, rgba(229, 57, 53, 0.1));
	color: var(--color-error, #e53935);
	font-size: 13px;
}

.cn-sidebar-tab__dropzone {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 8px;
	padding: 20px 12px;
	margin-bottom: 16px;
	border: 2px dashed var(--color-border);
	border-radius: var(--border-radius-large, 8px);
	cursor: pointer;
	transition: border-color 0.15s ease, background-color 0.15s ease;
}

.cn-sidebar-tab__dropzone:hover {
	border-color: var(--color-primary-element);
	background-color: var(--color-primary-element-light, rgba(0, 130, 201, 0.08));
}

.cn-sidebar-tab__dropzone--active {
	border-color: var(--color-primary-element);
	background-color: var(--color-primary-element-light, rgba(0, 130, 201, 0.12));
}

@media (prefers-reduced-motion: reduce) {
	.cn-sidebar-tab__dropzone { transition: none; }
}

.cn-sidebar-tab__share { margin-bottom: 12px; }

.cn-sidebar-tab__dropzone-icon { color: var(--color-text-maxcontrast); }

.cn-sidebar-tab__dropzone--active .cn-sidebar-tab__dropzone-icon,
.cn-sidebar-tab__dropzone:hover .cn-sidebar-tab__dropzone-icon { color: var(--color-primary-element); }

.cn-sidebar-tab__dropzone-text { font-size: 13px; color: var(--color-text-maxcontrast); }

.cn-sidebar-tab__file-input { display: none; }

.cn-sidebar-tab__empty {
	text-align: center;
	padding: 24px 12px;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-sidebar-tab__list { display: flex; flex-direction: column; gap: 2px; }

.cn-sidebar-tab__mime,
.cn-sidebar-tab__thumb {
	width: 32px;
	height: 32px;
	display: block;
}

.cn-sidebar-tab__thumb {
	object-fit: cover;
	border-radius: var(--border-radius, 4px);
}

.cn-sidebar-tab__meta { color: var(--color-text-maxcontrast); }

.cn-sidebar-tab__load-more { margin-top: 8px; }
</style>
