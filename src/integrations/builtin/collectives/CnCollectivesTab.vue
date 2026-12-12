<!--
  CnCollectivesTab — bespoke sidebar tab for the `collectives` integration.

  Replaces the generic CnIntegrationTab for the `collectives` leaf:
  renders linked Knowledge pages grouped by collective (emoji + title +
  the page's markdown as a preview that folds when long + last-modified hint). Each row deep-links to
  the page inside the NC Collectives app via
    /index.php/apps/collectives/{collectiveSlug}/{pageSlug}
  (with a sane fallback to /index.php/apps/collectives/{pageId} when the
  provider only carries an id).

  Talks to the same OpenRegister pluggable-integration sub-resource
    `/api/objects/{register}/{schema}/{objectId}/integrations/collectives`
  served by `OCA\OpenRegister\Service\Integration\Providers\CollectivesProvider`
  (storage strategy `link-table` — the marker `[or:{uuid}]` lives in the
  Collectives `collectives_pages.slug` column). Provider payload shape
  (verified against `CollectivesProvider::list`):
    { id, title, url, data: { id, slug, emoji, last_user_id, ... } }
  The richer "spec" shape (title, slug, emoji, content, fileId,
  lastModified, collectiveId, collectiveName, url) is accepted as well —
  the UI reads both top-level and `data.*` fields defensively so a future
  provider expansion stays drop-in.

  Bespoke-vs-generic rationale: the generic tab renders a flat title
  list which loses the collective grouping, the emoji glyph, and the
  per-page content snippet — three signals that make Knowledge linkage
  legible at-a-glance. The bespoke tab surfaces them per row.

  Surface behaviour:
    - Empty state ("No Knowledge pages linked yet") + "Open Knowledge"
      CTA when zero rows.
    - Loading state via NcLoadingIcon for the full-tab spin.
    - 503 unavailable banner (matches CnIntegrationTab's AD-23 graceful
      degradation), generic error path on non-OK / fetch throw.

  See `openregister/openspec/changes/integration-collectives/` for the
  spec delta and ADR-019 (registry mechanism), ADR-022 (consumption).
-->
<template>
	<div class="cn-sidebar-tab cn-collectives-tab">
		<div v-if="degraded" class="cn-collectives-tab__banner" role="alert">
			<AlertCircleOutline :size="18" />
			<span>{{ degraded }}</span>
		</div>

		<div v-if="!degraded" class="cn-collectives-tab__actions">
			<NcButton variant="secondary" @click="openPicker">
				<template #icon>
					<LinkVariant :size="18" />
				</template>
				{{ t('nextcloud-vue', 'Link existing page') }}
			</NcButton>
			<NcButton variant="primary" @click="openCreate">
				<template #icon>
					<Plus :size="18" />
				</template>
				{{ t('nextcloud-vue', 'Create new page') }}
			</NcButton>
		</div>

		<NcLoadingIcon v-if="loading" />

		<div v-else-if="error" class="cn-collectives-tab__error" role="alert">
			{{ error }}
		</div>

		<div
			v-else-if="pages.length === 0 && !degraded"
			class="cn-sidebar-tab__empty cn-collectives-tab__empty">
			<BookOpenPageVariant :size="32" class="cn-collectives-tab__empty-icon" />
			<p>{{ emptyLabel }}</p>
			<NcButton
				variant="primary"
				:href="collectivesAppUrl"
				target="_blank">
				<template #icon>
					<BookOpenPageVariant :size="20" />
				</template>
				{{ openCollectivesLabel }}
			</NcButton>
		</div>

		<div v-else-if="pages.length > 0" class="cn-collectives-tab__groups">
			<section
				v-for="group in groupedPages"
				:key="group.key"
				class="cn-collectives-tab__group">
				<header v-if="group.label" class="cn-collectives-tab__group-header">
					<FolderTextOutline :size="14" />
					<span>{{ group.label }}</span>
				</header>
				<div
					v-for="page in group.pages"
					:key="pageKey(page)"
					class="cn-collectives-tab__entry">
					<ul class="cn-collectives-tab__list">
						<NcListItem
							class="cn-collectives-tab__row"
							:name="pageTitle(page)"
							:bold="true"
							:href="pageUrl(page)"
							target="_blank"
							:forceDisplayActions="true">
							<template #icon>
								<span class="cn-collectives-tab__emoji" :aria-hidden="true">
									<template v-if="pageEmoji(page)">{{ pageEmoji(page) }}</template>
									<FileDocumentOutline v-else :size="22" />
								</span>
							</template>
							<template #subname>
								<span class="cn-collectives-tab__subname">
									<span v-if="sublineLabel(page)" class="cn-collectives-tab__subname-line">{{ sublineLabel(page) }}</span>
								</span>
							</template>
							<template v-if="modifiedMs(page)" #details>
								<NcDateTime
									class="cn-collectives-tab__time"
									:timestamp="modifiedMs(page)"
									relativeTime="short" />
							</template>
							<template #actions>
								<NcActionLink
									:closeAfterClick="true"
									:href="pageUrl(page)"
									target="_blank">
									<template #icon>
										<OpenInNew :size="20" />
									</template>
									{{ t('nextcloud-vue', 'Open in Knowledge') }}
								</NcActionLink>
								<NcActionButton :closeAfterClick="true" @click="unlinkPage(page)">
									<template #icon>
										<LinkOff :size="20" />
									</template>
									{{ t('nextcloud-vue', 'Unlink page') }}
								</NcActionButton>
							</template>
						</NcListItem>
					</ul>
					<div
						v-if="pagePreview(page)"
						:id="previewId(page)"
						class="cn-collectives-tab__preview"
						:class="{ 'cn-collectives-tab__preview--collapsed': isLong(page) && !isExpanded(page) }"
						data-testid="cn-collectives-tab-preview"
						v-html="pagePreview(page)" /><!-- eslint-disable-line vue/no-v-html -->
					<NcButton
						v-if="isLong(page)"
						class="cn-collectives-tab__toggle"
						variant="tertiary"
						size="small"
						:aria-expanded="isExpanded(page) ? 'true' : 'false'"
						:aria-controls="previewId(page)"
						data-testid="cn-collectives-tab-toggle"
						@click="toggleExpanded(page)">
						{{ isExpanded(page) ? t('nextcloud-vue', 'Show less') : t('nextcloud-vue', 'Show more') }}
					</NcButton>
				</div>
			</section>
		</div>

		<CnCollectivePagePicker
			v-if="pickerOpen"
			:apiBase="apiBase"
			@close="pickerOpen = false"
			@link="onLinkPick" />

		<CnCollectivePageCreate
			v-if="createOpen"
			:apiBase="apiBase"
			@close="createOpen = false"
			@create="onCreatePick" />
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import { NcActionButton, NcActionLink, NcButton, NcDateTime, NcListItem, NcLoadingIcon } from '@nextcloud/vue'
import AlertCircleOutline from 'vue-material-design-icons/AlertCircleOutline.vue'
import BookOpenPageVariant from 'vue-material-design-icons/BookOpenPageVariant.vue'
import FileDocumentOutline from 'vue-material-design-icons/FileDocumentOutline.vue'
import FolderTextOutline from 'vue-material-design-icons/FolderTextOutline.vue'
import LinkOff from 'vue-material-design-icons/LinkOff.vue'
import LinkVariant from 'vue-material-design-icons/LinkVariant.vue'
import OpenInNew from 'vue-material-design-icons/OpenInNew.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import CnCollectivePageCreate from '../../../components/CnCollectivePageCreate/CnCollectivePageCreate.vue'
import CnCollectivePagePicker from '../../../components/CnCollectivePagePicker/CnCollectivePagePicker.vue'
import { cnRenderMarkdown } from '../../../composables/cnRenderMarkdown.js'
import { buildHeaders, prefixUrl, safeHref } from '../../../utils/index.js'
import { stripMarker } from '../../utils/marker.js'

const MS_PER_DAY = 24 * 60 * 60 * 1000
const MS_PER_HOUR = 60 * 60 * 1000
// A preview longer than this many characters or lines starts collapsed.
const PREVIEW_COLLAPSE_CHARS = 280
const PREVIEW_COLLAPSE_LINES = 4

/**
 * CnCollectivesTab — bespoke sidebar list for the `collectives`
 * integration.
 *
 * Renders Knowledge pages grouped by parent collective; each row has
 * emoji + title + markdown preview (folded past a few lines, Show more
 * unfolds it) + last-modified hint and deep-links
 * to the page inside NC Collectives.
 */
export default {
	name: 'CnCollectivesTab',

	components: {
		NcActionButton,
		NcActionLink,
		NcButton,
		NcDateTime,
		NcListItem,
		NcLoadingIcon,
		AlertCircleOutline,
		BookOpenPageVariant,
		FileDocumentOutline,
		FolderTextOutline,
		LinkOff,
		LinkVariant,
		OpenInNew,
		Plus,
		CnCollectivePagePicker,
		CnCollectivePageCreate,
	},

	props: {
		/** Stable integration id (forwarded from the registry — always `'collectives'`). */
		integrationId: { type: String, default: 'collectives' },
		/** Parent object id. */
		objectId: { type: String, required: true },
		/** OpenRegister register id (slug or uuid). */
		register: { type: String, default: '' },
		/** OpenRegister schema id (slug or uuid). */
		schema: { type: String, default: '' },
		/** Base API URL. */
		apiBase: { type: String, default: '/apps/openregister/api' },
		/** Pre-translated empty-state label. */
		emptyLabel: { type: String, default: () => t('nextcloud-vue', 'No Knowledge pages linked yet') },
		/** Pre-translated "Open Knowledge" CTA label. */
		openCollectivesLabel: { type: String, default: () => t('nextcloud-vue', 'Open Knowledge') },
		/** Pre-translated banner when Collectives is unavailable. */
		unavailableLabel: { type: String, default: () => t('nextcloud-vue', 'NC Knowledge is currently unavailable.') },
		/** URL of the NC Collectives app entry. */
		collectivesAppUrl: { type: String, default: '/index.php/apps/collectives' },
	},

	data() {
		return {
			pages: [],
			loading: false,
			error: '',
			degraded: '',
			pickerOpen: false,
			createOpen: false,
			expanded: {},
		}
	},

	computed: {
		groupedPages() {
			const buckets = new Map()
			for (const page of this.pages) {
				const key = String(this.collectiveKey(page) || '__default__')
				if (!buckets.has(key)) {
					buckets.set(key, { key, label: this.collectiveLabel(page), pages: [] })
				}
				buckets.get(key).pages.push(page)
			}
			return Array.from(buckets.values())
		},
	},

	watch: {
		objectId: { immediate: true, handler(id) {
			if (id) {
				this.fetchPages()
			}
		} },

		register() {
			this.fetchPages()
		},

		schema() {
			this.fetchPages()
		},
	},

	methods: {
		baseUrl() {
			return `${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/integrations/${this.integrationId}`
		},

		/**
		 * Base for the Tier-2 collectives endpoints (list/link/new/destroy).
		 *
		 * @return {string} The endpoint URL.
		 */
		collectivesEndpoint() {
			return `${this.apiBase}/objects/${this.register}/${this.schema}/${this.objectId}/collectives`
		},

		/**
		 * Resolve the numeric page id from a row (top-level or `data.*`).
		 *
		 * @param {object} page Provider/link row.
		 *
		 * @return {(number|string)} The page id, or '' when absent.
		 */
		pageId(page) {
			const d = this.dataOf(page)
			return page.pageId ?? d.pageId ?? page.id ?? d.id ?? ''
		},

		dataOf(page) {
			return (page && typeof page.data === 'object' && page.data !== null) ? page.data : {}
		},

		pageKey(page) {
			const d = this.dataOf(page)
			return page.pageId ?? d.pageId ?? page.id ?? d.id ?? page.slug ?? d.slug ?? ''
		},

		pageTitle(page) {
			const d = this.dataOf(page)
			const candidate = page.pageTitle ?? d.pageTitle ?? page.title ?? d.title ?? d.slug ?? page.slug ?? ''
			// Provider returns the slug (which carries the `[or:{uuid}]`
			// marker) when no real title is available. Strip the marker
			// AND any dangling slug separator (`-`, `_`, `.`) left
			// behind — `phase-d1-page-[or:UUID]` would otherwise render
			// as `phase-d1-page-` with a trailing hyphen (D-1 bug).
			const stripped = stripMarker(candidate).replace(/[-_.]+$/, '').replace(/^[-_.]+/, '').trim()
			return stripped || String(this.pageKey(page))
		},

		pageEmoji(page) {
			const d = this.dataOf(page)
			const emoji = page.emoji ?? d.emoji ?? ''
			return typeof emoji === 'string' ? emoji.trim() : ''
		},

		pageContent(page) {
			const d = this.dataOf(page)
			const raw = page.content ?? d.content ?? ''
			return typeof raw === 'string' ? raw.trim() : ''
		},

		// The page's markdown as sanitised HTML (cnRenderMarkdown runs DOMPurify).
		pagePreview(page) {
			return cnRenderMarkdown(this.pageContent(page))
		},

		isLong(page) {
			const text = this.pageContent(page)
			return text.length > PREVIEW_COLLAPSE_CHARS || text.split('\n').length > PREVIEW_COLLAPSE_LINES
		},

		isExpanded(page) {
			return this.expanded[String(this.pageKey(page))] === true
		},

		toggleExpanded(page) {
			const key = String(this.pageKey(page))
			this.expanded = { ...this.expanded, [key]: !this.isExpanded(page) }
		},

		previewId(page) {
			return `cn-collectives-preview-${String(this.pageKey(page)).replace(/[^A-Za-z0-9_-]/g, '-')}`
		},

		// A provider URL is used only when it is a safe scheme; else the app link.
		pageUrl(page) {
			if (typeof page.url === 'string' && page.url !== '' && safeHref(page.url) !== '#') {
				return page.url
			}
			const d = this.dataOf(page)
			const collectiveSlug = page.collectiveSlug ?? d.collectiveSlug ?? d.collective_slug ?? ''
			const pageSlug = page.slug ?? d.slug ?? this.pageKey(page)
			if (collectiveSlug !== '' && pageSlug !== '') {
				return `/index.php/apps/collectives/${collectiveSlug}/${pageSlug}`
			}
			return `/index.php/apps/collectives/${this.pageKey(page)}`
		},

		collectiveKey(page) {
			const d = this.dataOf(page)
			return page.collectiveId ?? d.collectiveId ?? d.collective_id ?? page.collectiveSlug ?? d.collectiveSlug ?? d.collective_slug ?? ''
		},

		collectiveLabel(page) {
			const d = this.dataOf(page)
			const name = page.collectiveName ?? d.collectiveName ?? d.collective_name ?? page.collectiveSlug ?? d.collectiveSlug ?? d.collective_slug ?? ''
			return String(name).trim()
		},

		modifiedMs(page) {
			const d = this.dataOf(page)
			const v = page.lastModified ?? page.modified ?? page.updated ?? d.lastModified ?? d.modified ?? d.last_modified ?? null
			if (v === null || v === undefined || v === '') {
				return null
			}
			if (typeof v === 'number') {
				return v < 1e12 ? v * 1000 : v
			}
			const parsed = Date.parse(String(v))
			return Number.isNaN(parsed) === true ? null : parsed
		},

		metaLabel(page) {
			const ms = this.modifiedMs(page)
			if (ms === null) {
				return ''
			}
			const diff = Date.now() - ms
			if (diff < 0) {
				return ''
			}
			if (diff < MS_PER_HOUR) {
				const minutes = Math.max(1, Math.floor(diff / (60 * 1000)))
				return t('nextcloud-vue', 'Updated {n} minutes ago', { n: minutes })
			}
			if (diff < MS_PER_DAY) {
				const hours = Math.max(1, Math.floor(diff / MS_PER_HOUR))
				return t('nextcloud-vue', 'Updated {n} hours ago', { n: hours })
			}
			const days = Math.max(1, Math.floor(diff / MS_PER_DAY))
			return t('nextcloud-vue', 'Updated {n} days ago', { n: days })
		},

		/**
		 * Subname line for a row: the parent collective name. NcDateTime
		 * renders the "last edited" moment separately in the row's
		 * #details slot, so the subname carries the collective only.
		 *
		 * @param {object} page Provider/link row.
		 * @return {string} The collective name, or '' when unknown.
		 */
		sublineLabel(page) {
			return this.collectiveLabel(page)
		},

		openPicker() {
			this.pickerOpen = true
		},

		openCreate() {
			this.createOpen = true
		},

		async onLinkPick(payload) {
			this.pickerOpen = false
			try {
				const response = await fetch(prefixUrl(this.collectivesEndpoint()), {
					method: 'POST',
					headers: { ...buildHeaders(), 'Content-Type': 'application/json' },
					body: JSON.stringify(payload),
				})
				if (response.ok) {
					await this.fetchPages()
				} else if (response.status === 409) {
					this.error = t('nextcloud-vue', 'This page is already linked.')
				} else {
					this.error = t('nextcloud-vue', 'Could not link page.')
				}
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('[CnCollectivesTab] link failed', err)
				this.error = t('nextcloud-vue', 'Could not link page.')
			}
		},

		async onCreatePick(payload) {
			this.createOpen = false
			try {
				const response = await fetch(prefixUrl(`${this.collectivesEndpoint()}/new`), {
					method: 'POST',
					headers: { ...buildHeaders(), 'Content-Type': 'application/json' },
					body: JSON.stringify(payload),
				})
				if (response.ok) {
					await this.fetchPages()
				} else {
					this.error = t('nextcloud-vue', 'Could not create page.')
				}
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('[CnCollectivesTab] create failed', err)
				this.error = t('nextcloud-vue', 'Could not create page.')
			}
		},

		async unlinkPage(page) {
			const id = this.pageId(page)
			if (!id) {
				return
			}
			try {
				const response = await fetch(prefixUrl(`${this.collectivesEndpoint()}/${id}`), {
					method: 'DELETE',
					headers: buildHeaders(),
				})
				if (response.ok) {
					await this.fetchPages()
				} else {
					this.error = t('nextcloud-vue', 'Could not unlink page.')
				}
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('[CnCollectivesTab] unlink failed', err)
				this.error = t('nextcloud-vue', 'Could not unlink page.')
			}
		},

		async fetchPages() {
			if (!this.register || !this.schema || !this.objectId) {
				return
			}
			this.loading = true
			this.error = ''
			this.degraded = ''
			try {
				const response = await fetch(prefixUrl(this.collectivesEndpoint()), { headers: buildHeaders() })
				if (response.ok) {
					const data = await response.json()
					const rows = data.results || data.items || (Array.isArray(data) ? data : []) || []
					this.pages = rows
				} else if (response.status === 503 || response.status === 501) {
					this.pages = []
					this.degraded = this.unavailableLabel
				} else {
					this.pages = []
					this.error = t('nextcloud-vue', 'Could not load Knowledge pages.')
				}
			} catch (err) {
				// eslint-disable-next-line no-console
				console.error('[CnCollectivesTab] failed to fetch Knowledge pages', err)
				this.pages = []
				this.error = t('nextcloud-vue', 'Could not load Knowledge pages.')
			} finally {
				this.loading = false
			}
		},
	},
}
</script>

<style scoped>
.cn-collectives-tab__actions {
	display: flex;
	gap: 8px;
	margin-bottom: 10px;
	flex-wrap: wrap;
}

.cn-collectives-tab__banner {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 8px 10px;
	margin-bottom: 10px;
	border-radius: var(--border-radius);
	background: var(--color-element-warning, var(--color-warning, #e9a40f));
	color: var(--color-main-background);
	font-size: 0.9em;
}

.cn-collectives-tab__error {
	color: var(--color-error-text, var(--color-error));
	font-size: 0.9em;
	margin: 4px 0 8px;
}

.cn-collectives-tab__empty {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 8px;
	padding: 16px 8px;
	color: var(--color-text-maxcontrast);
	text-align: center;
}

.cn-collectives-tab__empty-icon {
	color: var(--color-text-maxcontrast);
}

.cn-collectives-tab__groups {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.cn-collectives-tab__group-header {
	display: flex;
	align-items: center;
	gap: 6px;
	font-size: 0.8em;
	font-weight: 600;
	text-transform: uppercase;
	letter-spacing: 0.04em;
	color: var(--color-text-maxcontrast);
	margin-bottom: 2px;
	padding: 0 4px;
}

.cn-collectives-tab__list {
	list-style: none;
	margin: 0;
	padding: 0;
}

/* Emoji glyph stands in for the NcListItem avatar — circular tile
   tinted with the collective accent, mirroring NC Collectives pages. */
.cn-collectives-tab__emoji {
	flex-shrink: 0;
	width: 40px;
	height: 40px;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 1.25em;
	line-height: 1;
	border-radius: 50%;
	background: var(--color-background-hover);
	color: var(--color-primary-element);
}

.cn-collectives-tab__subname {
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
}

.cn-collectives-tab__subname-line {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	color: var(--color-text-maxcontrast);
}

.cn-collectives-tab__preview {
	margin: 0 8px 0 60px;
	font-size: 0.9em;
	line-height: 1.5;
	color: var(--color-main-text);
	overflow-wrap: anywhere;
}

.cn-collectives-tab__preview--collapsed {
	max-height: 6em;
	overflow: hidden;
	mask-image: linear-gradient(to bottom, black 60%, transparent);
}

.cn-collectives-tab__preview :deep(h1),
.cn-collectives-tab__preview :deep(h2),
.cn-collectives-tab__preview :deep(h3),
.cn-collectives-tab__preview :deep(h4) {
	font-size: 1em;
	font-weight: 600;
	margin: 4px 0 2px;
}

.cn-collectives-tab__preview :deep(p),
.cn-collectives-tab__preview :deep(ul),
.cn-collectives-tab__preview :deep(ol) {
	margin: 0 0 4px;
}

.cn-collectives-tab__preview :deep(ul),
.cn-collectives-tab__preview :deep(ol) {
	padding-left: 18px;
}

.cn-collectives-tab__preview :deep(ul) {
	list-style: disc;
}

.cn-collectives-tab__preview :deep(ol) {
	list-style: decimal;
}

.cn-collectives-tab__preview :deep(img) {
	max-width: 100%;
}

.cn-collectives-tab__toggle {
	margin-left: 52px;
}

.cn-collectives-tab__time {
	font-size: 0.8em;
	color: var(--color-text-maxcontrast);
}
</style>
