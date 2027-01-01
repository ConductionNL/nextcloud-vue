<!--
  CnAppRoot — top-level wrapper for manifest-driven Conduction apps.

  Provides the manifest, custom-component registry, and translate
  function to descendants via Vue's `provide`/`inject`. Orchestrates
  four rendering phases:

    0. Capabilities  — checks the Nextcloud capabilities API for any
                       app id listed in `requiresApps` (default
                       `['openregister']`). When a required app is
                       missing, default content is <NcEmptyContent>
                       with an OR-store action; consumers may replace
                       the surface entirely via the #or-missing slot.
                       Apps that do not need the guard pass
                       `:requires-apps="[]"`.
    1. Loading       — while useAppManifest.isLoading is true.
                       Default: <CnAppLoading />. Override: #loading slot.
    2. Dependency    — after loading; when any entry in
                       manifest.dependencies is not installed/enabled.
                       Default: <CnDependencyMissing />. Override:
                       #dependency-missing slot.
    3. Shell         — manifest loaded + dependencies satisfied.
                       Renders #menu (default <CnAppNav />) + the
                       consuming app's <router-view>, plus optional
                       #header-actions, #sidebar, and #footer slots.

  Consuming apps that want manifest-driven pages but their own root
  layout can skip CnAppRoot entirely and use CnPageRenderer / CnAppNav
  with explicit props (the props-vs-inject fallback). CnAppRoot is the
  full-shell convenience.

  Hosts a per-user `NcAppSettingsDialog` that any descendant can open
  via the injected `cnOpenUserSettings()` method. CnAppNav binds the
  inject to manifest entries with `action: "user-settings"`. The modal
  draws the library's default sections (notifications, credentials,
  walkthrough replay, integrations). Apps add their own
  `NcAppSettingsSection`s through `#user-settings-sections` and place,
  order or hide the defaults with the `userSettingsSections` prop. The
  older `#user-settings` slot replaces the defaults instead.

  A SECOND, distinct `NcAppSettingsDialog` hosts admin-only, app-level
  (not per-user) settings, driven GENERICALLY by `manifest.adminSettings[]`
  (sorted by `order`) — one `NcAppSettingsSection` per entry. The built-in
  `type: "organisation-credentials"` renders the organisation credential
  broker (`CnCredentials scope="organisation"`); a `component` entry
  resolves from the `customComponents` registry, forwarding `props`. Any
  descendant opens the dialog via the injected `cnOpenAdminSettings()`
  method; CnAppNav auto-prepends an "Admin settings" entry (visible only
  to app OWNERS — `currentUserGroups` ∩ `permissions.owners`, or a
  `runtime.user` owner signal; NOT `OC.isUserAdmin()`) that opens it, and
  also binds manifest entries with `action: "admin-settings"`. An app
  with no (or empty) `adminSettings` mounts no admin dialog and no admin
  nav entry at all — the org-credentials pane is no longer hardcoded;
  apps declare it explicitly as one `adminSettings` entry. Apps can still
  populate it via the `#admin-settings` slot (which overrides the
  generic render entirely).

  See REQ-JMR-003 and REQ-JMR-013 of the json-manifest-renderer spec,
  and REQ-OR-1..REQ-OR-7 of the cnapproot-app-availability-guard spec.
-->
<template>
	<NcContent
		:appName="appDisplayName || (manifest && manifest.name) || appId"
		:data-nldesign-theme-scope="appId"
		:class="{ 'cn-app-root--with-environment': environmentName, 'cn-look-board': resolvedLook === 'board', 'cn-app-root--page-ground': pageGround, 'cn-app-root--opaque-shell': isOpaqueShell(), 'cn-app-root--nav-blur': isNavBlurShell(), 'cn-app-root--chromeless': isChromelessPage() }"
		data-testid="cn-app-root">
		<!-- Names a development, test or acceptance environment on every screen; cannot be dismissed. Production shows nothing. -->
		<CnEnvironmentBanner
			v-if="environmentName"
			class="cn-app-root__environment"
			:environment="environmentName" />
		<!-- Phase 0a: capabilities check in flight -->
		<template v-if="capabilitiesLoading">
			<div class="cn-app-root__capabilities-loading" data-testid="cn-app-root-capabilities-loading">
				<NcLoadingIcon :size="32" />
			</div>
		</template>

		<!--
		  @slot or-missing
		  @description Custom missing-app screen used when one or more
		  entries in `requiresApps` are absent from the Nextcloud
		  capabilities payload. Receives `{ missingApps: string[] }`.
		  Default content: an `<NcEmptyContent>` with the OpenRegister
		  database icon, i18n title/description, and a primary action
		  linking to the OpenRegister integration page. Override when
		  the consumer needs a custom CTA (e.g. softwarecatalog linking
		  to its public landing page). See REQ-OR-4.
		-->
		<template v-else-if="missingApps.length > 0">
			<slot name="or-missing" :missingApps="missingApps">
				<div class="cn-app-root__or-missing">
					<NcEmptyContent
						:name="orMissingTitle"
						:description="orMissingDescription">
						<template #icon>
							<DatabaseSearchOutline :size="64" />
						</template>
						<template #action>
							<!--
							  Admin: one click installs-and-enables (or enables)
							  the missing app via Nextcloud's own settings/apps/
							  enable endpoint, then reloads. On failure the error
							  shows inline and the store link stays as a fallback
							  (REQ-DIA-3).
							-->
							<template v-if="isAdmin">
								<NcButton
									variant="primary"
									data-testid="cn-app-root-or-missing-install"
									:disabled="depInstalling"
									@click="installDependency(orMissingPrimaryApp)">
									<template #icon>
										<NcLoadingIcon v-if="depInstalling" :size="20" />
									</template>
									{{ orMissingInstallLabel }}
								</NcButton>
								<p v-if="depInstallError" class="cn-app-root__or-missing-error">
									{{ depInstallError }}
								</p>
								<a
									v-if="depInstallError"
									class="cn-app-root__or-missing-action"
									:href="orStoreLink">
									{{ orMissingActionLabel }}
								</a>
							</template>
							<!--
							  Non-admin: no dead-end link they cannot act on —
							  point them at their administrator instead (REQ-DIA-3).
							-->
							<p v-else class="cn-app-root__or-missing-ask-admin" data-testid="cn-app-root-or-missing-ask-admin">
								{{ orMissingAskAdmin }}
							</p>
						</template>
					</NcEmptyContent>
				</div>
			</slot>
		</template>

		<!--
		  @slot loading
		  @description Loading screen rendered while the manifest
		  fetch is in flight (REQ-JMR-013). Default content is a
		  `<CnAppLoading />` brand spinner. Override when the consumer
		  needs a custom skeleton or branded loader.
		-->
		<template v-else-if="phase === 'loading'">
			<slot name="loading">
				<CnAppLoading />
			</slot>
		</template>

		<!--
		  @slot dependency-missing
		  @description Empty-state surface rendered when one or more
		  entries in `manifest.dependencies` are not installed/enabled.
		  Receives `{ dependencies }` (the unresolved list). Default:
		  `<CnDependencyMissing>`. See REQ-JMR-011.
		-->
		<template v-else-if="phase === 'dependency-missing'">
			<slot name="dependency-missing" :dependencies="unresolvedHardDependencies">
				<CnDependencyMissing
					:dependencies="unresolvedHardDependencies"
					:appName="appId" />
			</slot>
		</template>

		<!--
		  Phase 2b: setup — a REQUIRED first-time-setup step (ADR-042) is unmet,
		  so the shell is gated to CnSetupWizard until it clears.
		-->
		<template v-else-if="phase === 'setup'">
			<!--
			  @slot setup
			  @description Override the gating setup surface. Scope: the manifest
			  setup steps + the useSetupStatus state.
			-->
			<slot name="setup" :steps="manifest.setup.steps" :status="setupState">
				<div class="cn-app-root__setup">
					<CnSetupWizard
						:appId="appId"
						:appName="shownAppName"
						:steps="manifest.setup.steps"
						:cancellable="false"
						:completedStepIds="setupCompletedStepIds"
						@complete="onSetupComplete" />
				</div>
			</slot>
		</template>

		<!-- Phase 3: shell -->
		<template v-else>
			<!-- The brand block in Nextcloud's own header (board look); teleported, renders nothing here. -->
			<CnBrandBar v-if="brandInHeader" :brand="resolvedBrandBlock" @unavailable="headerMissing = true" />
			<!-- The app's own line on the header's search field (board look); renders nothing here. -->
			<CnHeaderSearchLabel v-if="headerSearchLabel" :label="headerSearchLabel" />
			<!--
			  @slot menu
			  @description Left-rail navigation surface. Default:
			  `<CnAppNav>` reading `manifest.menu` and filtering by
			  `permissions`. Override to ship a hand-rolled menu while
			  keeping the rest of CnAppRoot's shell.

			  An override that wraps `CnAppNav` MUST forward these bindings.
			  The slot used to carry none, so a wrapper could only pass
			  `manifest`, and `isAdmin` silently defaulted to false: the
			  Admin-settings entry then rendered for nobody, on apps whose
			  whole admin surface lives behind it. Openregister shipped that
			  way until its own e2e caught it.
			-->
			<!-- @binding {object} manifest The menu manifest, after page-derived entries are merged. -->
			<!-- @binding {object} permissions Permission map used to filter menu entries. -->
			<!-- @binding {boolean} isOwner Whether the user owns this app (ADR-079 §3). -->
			<!-- @binding {boolean} isAdmin Whether the user administers the instance; gates the Admin-settings link. -->
			<!-- @binding {string} appId The app id used to build the Admin-settings target. -->
			<!-- `hideMenu` renders no navigation at all, so the content starts
			     at the left edge. An EMPTY #menu override cannot do that: an
			     empty slot falls back to the default CnAppNav (ensureValidVNode),
			     which is why launchpad passed a hidden empty span. -->
			<slot
				v-if="!isMenuHidden()"
				name="menu"
				:manifest="menuManifest"
				:permissions="permissions"
				:isOwner="isOwner"
				:isAdmin="isAdmin"
				:appId="appId">
				<CnAppNav class="cn-app-root__nav"
					:manifest="menuManifest"
					:permissions="permissions"
					:isOwner="isOwner"
					:isAdmin="isAdmin"
					:appId="appId" />
			</slot>
			<!-- tabindex 0: the content scrolls, and a read-only page (a detail
			     with nothing to press) has no other focusable element, so a
			     keyboard user could not scroll it (WCAG 2.1.1, axe
			     scrollable-region-focusable). -->
			<NcAppContent tabindex="0">
				<!--
				  Soft-dependency notices (REQ-DIA-6) — DEPRECATED, off by
				  default since 2.1.0.

				  These stacked. An app declaring four optional leaves rendered
				  four orange NcNoteCards above its own content and pushed the
				  page below the fold, every page load, for every user — while
				  the only person who can act on the message is an
				  administrator. The information now lives where that audience
				  is: `CnLeafDependencySettings`, an admin-settings section
				  carrying the same two states (not installed → "Install and
				  enable"; installed but disabled → "Enable").

				  The markup stays behind `softDependencyNotices` for one
				  release so a consumer that genuinely needs the in-app surface
				  can opt back in while it adopts the settings section. It is
				  slated for removal.
				-->
				<NcNoteCard
					v-for="dep in visibleSoftDependencyNotices"
					:key="'cn-soft-dep-' + dep.id"
					type="warning"
					:heading="softDepHeading(dep)"
					class="cn-app-root__soft-dep"
					:data-testid="'cn-app-root-soft-dep-' + dep.id">
					<div class="cn-app-root__soft-dep-body">
						<p class="cn-app-root__soft-dep-text">
							{{ softDepText(dep) }}
						</p>
						<div class="cn-app-root__soft-dep-actions">
							<NcButton
								v-if="isAdmin"
								variant="secondary"
								:data-testid="'cn-app-root-soft-dep-install-' + dep.id"
								:disabled="depInstalling"
								@click="installDependency(dep.id)">
								<template #icon>
									<NcLoadingIcon v-if="depInstalling && installingDepId === dep.id" :size="20" />
								</template>
								{{ dep.enabled === false ? softDepEnableLabel : softDepInstallLabel }}
							</NcButton>
							<span v-else class="cn-app-root__soft-dep-ask-admin">
								{{ softDepAskAdmin(dep) }}
							</span>
							<NcButton
								variant="tertiary"
								:data-testid="'cn-app-root-soft-dep-dismiss-' + dep.id"
								@click="dismissSoftDep(dep.id)">
								{{ softDepDismissLabel }}
							</NcButton>
						</div>
						<p v-if="depInstallError && erroredDepId === dep.id" class="cn-app-root__soft-dep-error">
							{{ depInstallError }}
						</p>
					</div>
				</NcNoteCard>
				<!--
				  In-app edit shell (ADR-041). The Conduction-orange Buildiq edit
				  button is rendered INSIDE each page's action row (CnDashboardPage /
				  CnDetailPage / CnIndexPage) — it self-wires from the `cnManifestEditor`
				  and `cnOpenBuildAvailable` this component provides, so it sits inline
				  with the page's normal buttons rather than as a floating overlay.
				-->
				<router-view :key="routerViewKey" />
				<!--
				  @slot tenant-badge
				  @description Top-bar tenant indicator surface
				  (multi-tenancy-context REQ-MT-4). Default:
				  <CnTenantBadge /> — auto-hides when the user has 0–1
				  organisations. Override to suppress entirely
				  (`<template #tenant-badge></template>`) or to render
				  a custom multi-tenant switcher.
				-->
				<slot name="tenant-badge">
					<CnTenantBadge />
				</slot>
				<!--
				  @slot header-actions
				  @description Optional action buttons rendered in the
				  page header alongside the router-view. Empty by
				  default; consumer apps fill it with toolbar buttons.
				-->
				<slot name="header-actions" />
				<!--
				  @slot footer
				  @description Optional footer surface rendered below the
				  router-view inside `NcAppContent`. Empty by default.
				-->
				<slot name="footer" />
			</NcAppContent>
			<!--
			  Sidebar slot — gated by the `cnPageSidebarVisible` inject
			  provided by `CnPageRenderer`. When the current manifest
			  page declares `sidebar.show: false` (sibling of `config`),
			  the renderer flips the holder's `.value` to `false` and
			  the slot stops rendering. The default holder value (used
			  when no `CnPageRenderer` ancestor exists) is `true`, so
			  apps that mount their own page components without the
			  renderer keep rendering the slot exactly as today.

			  Default content: when `cnPageSidebarComponent.value` is a
			  Vue component (set by the renderer when the current page
			  declares a `sidebarComponent` registry name), it renders
			  here as the slot's DEFAULT content. The consumer's
			  `#sidebar` slot override (when supplied) wins via Vue's
			  standard slot mechanic; the resolved component is the
			  fallback. See manifest-named-view-sidebar spec.
			-->
			<!--
			  @slot sidebar
			  @description Right-rail sidebar surface. Gated by the
			  `cnPageSidebarVisible` inject (provided by `CnPageRenderer`)
			  so manifest pages can suppress the sidebar via
			  `pages[].sidebar.show: false`. Default content: when
			  `cnPageSidebarComponent.value` is set (provided by
			  `CnPageRenderer` for `pages[].sidebarComponent`), that
			  component renders here; otherwise empty.

			  Consumer-supplied slot content wins over the resolved
			  component, because Vue only falls back when the slot is
			  ABSENT. An app that fills this slot unconditionally therefore
			  SUPPRESSES `pages[].sidebarComponent` silently: no warning,
			  no error, just no sidebar. That is why the resolved component
			  is exposed as the `pageSidebarComponent` slot prop. An app
			  with its own rail should render both:

			      <template #sidebar="{ pageSidebarComponent }">
			          <MyOwnSidebar />
			          <component :is="pageSidebarComponent" v-if="pageSidebarComponent" />
			      </template>
			-->
			<!-- eslint-disable-next-line vue/attribute-hyphenation -- on a <slot>, the attribute IS the scoped-slot prop's key: hyphenating it would rename `pageSidebarComponent` for every consumer destructuring this slot -->
			<slot v-if="cnPageSidebarVisible.value !== false && !isChromelessPage()" name="sidebar" :pageSidebarComponent="pageSidebarComponent">
				<component
					:is="pageSidebarComponent"
					v-if="pageSidebarComponent" />
			</slot>
			<!--
			  Hoisted index-page sidebar. CnIndexPage publishes its
			  embedded CnIndexSidebar config (component + props +
			  listeners) into the `cnIndexSidebarConfig` holder so it
			  mounts at NcContent level — the only place where Nextcloud's
			  NcAppSidebar slides correctly from the right. Rendering
			  alongside the consumer's `#sidebar` slot is safe because
			  the embedded sidebar only sets the holder when the page is
			  an index AND `sidebar.enabled !== false`; detail-page
			  sidebars (CnObjectSidebar) keep owning the slot.
			-->
			<component
				:is="cnIndexSidebarConfig.value.component"
				v-if="mountsIndexSidebar"
				v-bind="cnIndexSidebarConfig.value.props"
				v-on="cnIndexSidebarConfig.value.listeners" />

			<!--
			  Hoisted object-sidebar. CnDetailPage writes into the
			  provided `objectSidebarState` holder to publish its
			  schema-driven sidebar (Files / Notes / Tags / Tasks /
			  Audit) at NcContent level — same ADR-017 reason as the
			  hoisted index sidebar above. The auto-mount is suppressed
			  when:
			  - the consumer fills the `#sidebar` slot (their sidebar
			    keeps owning the slot); or
			  - an ancestor already provides `objectSidebarState` (the
			    ancestor renders its own sidebar, e.g. decidesk's host
			    wrapper); or
			  - `objectType` + `objectId` are empty (defense-in-depth
			    against CnIndexPage's `inject('sidebarState') ??
			    inject('objectSidebarState')` fallback leaking an
			    `active: true` write into this channel — see
			    CnAppRootObjectSidebar.spec.js).
			-->
			<CnObjectSidebar
				v-if="shouldAutoMountObjectSidebar && !isChromelessPage()"
				:open="effectiveObjectSidebarState.open === true"
				:tabs="effectiveObjectSidebarState.tabs"
				:useRegistry="objectSidebarUseRegistry"
				:objectType="effectiveObjectSidebarState.objectType"
				:objectId="effectiveObjectSidebarState.objectId"
				:objectData="effectiveObjectSidebarState.object"
				:objectSchema="effectiveObjectSidebarState.schemaObject"
				:register="effectiveObjectSidebarState.register"
				:schema="effectiveObjectSidebarState.schema"
				:title="effectiveObjectSidebarState.title"
				:subtitle="effectiveObjectSidebarState.subtitle"
				:hiddenTabs="effectiveObjectSidebarState.hiddenTabs"
				:requestedTab="effectiveObjectSidebarState.requestedTab"
				@update:open="effectiveObjectSidebarState.open = $event" />

			<!--
			  AI Chat Companion — auto-mounted at the END of NcContent's
			  children so its embedded NcAppSidebar slides in from the right
			  edge (positioning relies on being the last NcContent sibling,
			  same trick the hoisted index-page sidebar above uses).
			  Gating (health probe, pageKind overrides) happens inside the
			  component; app opt-in is via the `aiCompanion` prop (default off).
			-->
			<CnAiCompanion v-if="mountsAiCompanion && !isChromelessPage()" :chatAppId="chatAppId" :defaultAgent="aiDefaultAgent" />

			<!--
			  Non-gating setup wizard (REQ-SETUP-NV-012 optional path). Shown
			  when every required setup step is met but an optional one isn't;
			  auto-opens once per manifest `setup.version` and stays dismissible
			  (Cancel/ESC/backdrop) — unlike the gating phase 2b instance above.
			-->
			<div v-if="setupWizardOpen" class="cn-app-root__setup-optional">
				<CnSetupWizard
					:appId="appId"
					:appName="shownAppName"
					:steps="manifest.setup.steps"
					:cancellable="true"
					:completedStepIds="setupCompletedStepIds"
					:startStep="setupStartStep"
					@complete="onSetupComplete"
					@close="dismissSetupWizard" />
			</div>

			<!--
			  Command palette (Ctrl/Cmd+K) — auto-mounted, opt-in via the
			  `commandPalette` prop (default off). Zero-config navigation
			  source from `manifest.menu`; the "objects" live-search source
			  is wired by passing `commandPalette: { objectSearch: ... }`
			  (see `createObjectSearchSource`). Actions register themselves
			  via `useCommandPalette().register(...)` from anywhere in the
			  app — no additional wiring here.
			-->
			<CnCommandPalette
				v-if="cnCommandPaletteVisible"
				:manifest="manifest"
				:router="$router"
				:appId="appId"
				v-bind="cnCommandPaletteOverrides" />

			<!--
			  Support note — auto-mounted on first open per the fleet
			  support-dialog rollout. Deriving slug/name/URLs from `appId`
			  by convention means apps gain it on a lib bump with no
			  per-app wiring; pass `:support-dialog="false"` to opt out or
			  an object to override copy/URLs. Persistence is per-user
			  (server preferences endpoint) with a localStorage fallback.
			-->
			<!--
			  Waits for the setup status: until it loads the shell renders
			  provisionally, and a required unmet step then swaps it for the
			  wizard, unmounting the dialog mid-transition (NcModal's focus trap
			  then throws on its missing mask).
			  Also held while the non-gating setup wizard is open: on a first
			  run both qualify, and the note used to lie over the wizard and
			  catch its clicks. One overlay at a time: wizard, then this note,
			  then the walkthrough (which waits for both).
			-->
			<CnSupportDialog
				v-if="cnSupportVisible && setupStatusSettled && !setupWizardOpen"
				:appName="cnSupportAppName"
				:appSlug="appId"
				:appStoreUrl="cnSupportAppStoreUrl"
				:featureRequestUrl="cnSupportFeatureRequestUrl"
				v-bind="cnSupportOverrides"
				@close="cnSupportHide" />
			<!--
			  Product walkthrough (ADR-043) — a non-gating spotlight tour
			  auto-mounted over the live shell. Reads `manifest.walkthrough` and
			  auto-starts a tour that qualifies for the user's app version. No
			  per-app wiring; declare a `walkthrough` block to opt in.
			-->
			<!--
			  Gated on `walkthroughSeenResolved` as well: when the manifest
			  declares `walkthrough.completionConfigKey`, the per-user
			  preference is fetched first so a returning user never sees the
			  tour flash open before the answer arrives. Without a key the
			  flag is already true at data() time (localStorage-only, sync).

			  Also withheld while the first-open support note is on screen
			  (`cnSupportVisible`): a fresh user qualifies for BOTH, and two
			  stacked overlays fight for the same first moment. The tour's
			  machine state lives in the per-app useWalkthrough cache, so
			  unmounting here only hides the overlay — when the note is
			  dismissed the walkthrough remounts and the first-visit tour
			  starts (or resumes) then. `!== true` keeps apps that opted out
			  of the support note (`cnSupportVisible` undefined) unaffected.

			  Withheld the same way while the setup status is still loading
			  and while the non-gating setup wizard is open
			  (`walkthroughHeldForSetup`). On a first run the wizard and the
			  first-visit tour both qualify; the tour used to open behind the
			  wizard, and its window-level ESC listener meant closing the
			  wizard with ESC also dismissed the tour and recorded it as seen.
			  Held back, the tour is never mounted, so nothing is recorded; it
			  starts when the wizard is dismissed or finished.
			-->
			<!-- @slot walkthrough Override the gating-free walkthrough overlay. Scope: { manifest, seenVersion }. -->
			<slot v-if="walkthroughEnabled && walkthroughSeenResolved && cnSupportVisible !== true && !walkthroughHeldForSetup"
				name="walkthrough"
				:manifest="manifest"
				:seenVersion="walkthroughSeenVersion">
				<CnWalkthrough
					:appId="appId"
					:manifest="manifest"
					:seenVersion="walkthroughSeenVersion"
					:resume="walkthroughResume"
					:autoStart="!walkthroughPaused"
					:translate="manifestTranslate"
					@complete="onWalkthroughComplete"
					@pause="onWalkthroughPause"
					@progress="onWalkthroughProgress" />
			</slot>
			<!--
			  User-settings modal. Always mounted so descendants can
			  open it via the `cnOpenUserSettings` inject (CnAppNav
			  wires this to manifest entries with
			  `action: "user-settings"`).

			  The dialog draws its sections in the order
			  `userSettingsSectionOrder()` returns: `app` (the app's own
			  sections from the slots), `notifications`, `credentials`,
			  `walkthrough`, `setup` (admins of an app with setup steps) and
			  `integrations`. A key that is left out is not drawn. Two slots carry the app's sections:
			  - `#user-settings-sections` adds them: the library's default
			    sections stay unless `userSettingsSections` leaves them out.
			  - `#user-settings` (the original slot) replaces the defaults,
			    as it always did: only the app's content, the setup restart
			    (admins) and the integrations section are drawn, unless
			    `userSettingsSections` names more.
			-->
			<component
				:is="resolvedLook === 'board' ? 'CnUserSettingsDialog' : 'NcAppSettingsDialog'"
				v-bind="userSettingsDialogProps"
				@update:open="userSettingsOpen = $event">
				<template v-for="section in userSettingsSectionOrder()" :key="section">
					<template v-if="section === 'app'">
						<!-- @slot user-settings The app's own sections (NcAppSettingsSection children), REPLACING the library's default sections: filling it draws only this content and the integrations section, unless the `userSettingsSections` prop names more. Prefer `#user-settings-sections`. -->
						<slot name="user-settings" />
						<!-- @slot user-settings-sections The app's own sections (NcAppSettingsSection children), ADDED to the library's default sections (notifications, credentials, walkthrough, integrations). Place, order or hide the defaults with the `userSettingsSections` prop. -->
						<slot name="user-settings-sections" />
					</template>
					<!--
						The user's "My views" menu entries: reorder, remove, add
						(board DqPersoonlijkeInstellingen). Only in an app with a
						page that offers saved views.
					-->
					<NcAppSettingsSection v-else-if="section === 'views' && userSettingsOpen && offersSavedViews"
						id="cn-saved-view-menu"
						:name="libraryCopy('Views in my menu')">
						<template v-if="resolvedLook === 'board'" #icon>
							<FilterOutline :size="18" />
						</template>
						<CnSavedViewMenuSettings />
					</NcAppSettingsSection>
					<CnNotificationPreferences v-else-if="section === 'notifications' && userSettingsOpen" />
					<!--
						Credential broker (OpenRegister). Lets the user manage the
						secrets OR holds on their behalf; apps call external providers
						through OR without ever seeing the secret. The app's manifest
						`credentials[]` declarations drive the informational "Apps
						requesting credentials" list.
					-->
					<NcAppSettingsSection v-else-if="section === 'credentials' && userSettingsOpen"
						id="credentials"
						:name="libraryCopy('Credentials')">
						<template v-if="resolvedLook === 'board'" #icon>
							<KeyOutline :size="18" />
						</template>
						<CnCredentials
							scope="personal"
							:appId="appId"
							:appName="shownAppName"
							:appCredentials="(manifest && manifest.credentials) || []" />
					</NcAppSettingsSection>
					<!--
						Self-service walkthrough replay (ADR-043). Only mounts
						when the manifest declares an enabled tour, so apps
						without a walkthrough never show an empty section.
					-->
					<NcAppSettingsSection v-else-if="section === 'walkthrough' && walkthroughEnabled"
						id="cn-walkthrough"
						:name="restartWalkthroughSectionName">
						<template v-if="resolvedLook === 'board'" #icon>
							<Play :size="18" />
						</template>
						<p class="cn-app-root__walkthrough-hint">
							{{ restartWalkthroughHint }}
						</p>
						<p v-if="walkthroughStepLine"
							class="cn-app-root__walkthrough-step"
							data-testid="cn-walkthrough-step">
							{{ walkthroughStepLine }}
						</p>
						<div class="cn-app-root__walkthrough-actions">
							<NcButton
								v-if="walkthroughProgressValue"
								variant="primary"
								data-testid="cn-walkthrough-continue"
								@click="continueWalkthroughFromSettings">
								<template #icon>
									<Play :size="20" />
								</template>
								{{ continueWalkthroughLabel }}
							</NcButton>
							<NcButton
								variant="secondary"
								data-testid="cn-walkthrough-restart"
								@click="restartWalkthroughFromSettings">
								<template #icon>
									<Restart :size="20" />
								</template>
								{{ walkthroughProgressValue ? startOverWalkthroughLabel : restartWalkthroughLabel }}
							</NcButton>
						</div>
					</NcAppSettingsSection>
					<!--
						Run the setup wizard again (admins only). Reopens the same
						non-gating CnSetupWizard the address opens with
						`?setup=open`; reopening changes nothing by itself.
					-->
					<NcAppSettingsSection v-else-if="section === 'setup' && userSettingsOpen && offersSetupRestart"
						id="cn-setup-wizard"
						:name="libraryCopy('Setup wizard')">
						<template v-if="resolvedLook === 'board'" #icon>
							<Restart :size="18" />
						</template>
						<p class="cn-app-root__setup-restart-hint">
							{{ libraryCopy('Open the setup of this app again, for example to load example data. Steps that are done stay done.') }}
						</p>
						<NcButton
							variant="secondary"
							data-testid="cn-setup-wizard-restart"
							@click="restartSetupWizardFromSettings">
							<template #icon>
								<Restart :size="20" />
							</template>
							{{ libraryCopy('Run the setup wizard again') }}
						</NcButton>
					</NcAppSettingsSection>
					<!--
						Integrations (ADR-110): the links that leave this app for
						another one, gathered out of the navigation into one place.

						Drawn whether or not the app fills `#user-settings`: six
						fleet apps fill that slot, and a section placed inside its
						fallback disappeared for all of them in silence. Only an
						explicit `userSettingsSections` without `integrations`
						hides it, for an app whose board does not draw it.

						Renders nothing when the app declares no integration
						entries, so apps without any never show an empty section.
					-->
					<NcAppSettingsSection v-else-if="section === 'integrations' && userSettingsOpen && integrationEntries.length"
						id="cn-integrations"
						:name="translate('Integrations')">
						<template v-if="resolvedLook === 'board'" #icon>
							<OpenInNew :size="18" />
						</template>
						<p class="cn-app-root__integrations-hint">
							{{ libraryCopy('These open in another app.') }}
						</p>
						<ul class="cn-app-root__integrations">
							<li v-for="entry in integrationEntries" :key="entry.id">
								<!--
									One uniform external-link icon rather than the
									entry's own: every row here goes to a different
									app, which is the thing worth signalling, and
									CnIcon falls back to a question mark for any
									name an app has not registered, a broken-looking
									glyph on a link that works fine.
								-->
								<NcButton variant="tertiary"
									:href="integrationHref(entry.href)"
									target="_blank"
									rel="noopener noreferrer"
									:aria-label="manifestTranslate(entry.label)">
									<template #icon>
										<OpenInNew :size="20" />
									</template>
									{{ manifestTranslate(entry.label) }}
								</NcButton>
							</li>
						</ul>
					</NcAppSettingsSection>
				</template>
			</component>

			<!--
			  ADR-079 Step 2: the generic admin-settings modal has been REMOVED.

			  It rendered `manifest.adminSettings[]` behind an app-OWNERSHIP gate.
			  No app in the fleet ever declared that array, so the surface was
			  unreachable everywhere — and its one real payload, the organisation
			  credential broker, was unreachable with it. The broker now lives on
			  the app's Nextcloud admin page via CnAdminSettingsShell's
			  `show-organisation-credentials` prop, where the access decision is
			  made SERVER-SIDE for /settings/admin/<app> rather than by a
			  client-side ownership flag.
			-->

			<!--
			  V2 registry modal — mounted when cnOpenModal(key, props) is
			  called by the actions dispatcher. The resolved component is
			  whatever was registered under that key in the `registry` prop.
			  Closes by setting activeModalKey to null.
			-->
			<component
				:is="activeModalComponent"
				v-if="activeModalComponent"
				v-bind="activeModalProps"
				v-on="activeModalListeners" />
		</template>
	</NcContent>
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import axios from '@nextcloud/axios'
import { loadState } from '@nextcloud/initial-state'
import { getLanguage, translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcAppContent, NcAppSettingsDialog, NcAppSettingsSection, NcButton, NcContent, NcEmptyContent, NcLoadingIcon, NcNoteCard } from '@nextcloud/vue'
import { computed, defineAsyncComponent, reactive, shallowRef, watch } from 'vue'
import DatabaseSearchOutline from 'vue-material-design-icons/DatabaseSearchOutline.vue'
import FilterOutline from 'vue-material-design-icons/FilterOutline.vue'
import KeyOutline from 'vue-material-design-icons/KeyOutline.vue'
import OpenInNew from 'vue-material-design-icons/OpenInNew.vue'
import Play from 'vue-material-design-icons/Play.vue'
import Restart from 'vue-material-design-icons/Restart.vue'
import CnAppLoading from '../CnAppLoading/CnAppLoading.vue'
import CnAppNav from '../CnAppNav/CnAppNav.vue'
import CnBrandBar from '../CnBrandBar/CnBrandBar.vue'
import CnDependencyMissing from '../CnDependencyMissing/CnDependencyMissing.vue'
import CnEnvironmentBanner from '../CnEnvironmentBanner/CnEnvironmentBanner.vue'
import CnHeaderSearchLabel from '../CnHeaderSearchLabel/CnHeaderSearchLabel.vue'
import CnTenantBadge from '../CnTenantBadge/CnTenantBadge.vue'
import { DEFAULT_CHAT_APP_ID } from '../../composables/aiChatConfig.js'
import { useAppInstaller } from '../../composables/useAppInstaller.js'
import { useAppStatus } from '../../composables/useAppStatus.js'
import { useBuildiqEditAvailability } from '../../composables/useBuildiqEditAvailability.js'
import { useEnvironment } from '../../composables/useEnvironment.js'
import { useManifestEditor } from '../../composables/useManifestEditor.js'
import { useScopedTheme } from '../../composables/useScopedTheme.js'
import { useSetupStatus } from '../../composables/useSetupStatus.js'
import { useSupportDialog } from '../../composables/useSupportDialog.js'
import { provideTenantContext } from '../../composables/useTenantContext.js'
import { useUserPreferences } from '../../composables/useUserPreferences.js'
import {
	loadWalkthroughProgress,
	loadWalkthroughSeenVersion,
	normaliseSeenVersion,
	persistWalkthroughProgress,
	persistWalkthroughSeenVersion,
	readLocalWalkthroughProgress,
	readLocalWalkthroughSeenVersion,
	readPreloadedWalkthroughPreferences,
	useWalkthrough,
} from '../../composables/useWalkthrough.js'
import { RegistryKindError } from '../../errors/RegistryKindError.js'
import { useObjectStore } from '../../store/index.js'
import { resolveManifestHref } from '../../utils/actionLink.js'
import { isAppInstalled } from '../../utils/appInstalled.js'
import { appShownName } from '../../utils/appShownName.js'
import { batchedListCount } from '../../utils/batchedListCount.js'
import { enableBoardLookStyle } from '../../utils/boardLookStyle.js'
import { BUILT_IN_FORMATTERS } from '../../utils/builtInFormatters.js'
import { resolveModalEntry } from '../../utils/builtInModals.js'
import { currentPageCredential, isSameOriginRequest, setPageCredential } from '../../utils/cnTransport.js'
import { afterCurrentTask, countInFlight, countKey } from '../../utils/countsInFlight.js'
import { addDiagnosticsListener, clearReportedDiagnostics, reportDiagnostic } from '../../utils/diagnostics.js'
import { setFeatureFlags } from '../../utils/featureFlags.js'
import { countFilterParams } from '../../utils/fetchFilterCounts.js'
import { DEFAULT_FORGE, resolveForge } from '../../utils/forge.js'
import { BUILT_IN_KB_PROVIDERS } from '../../utils/kbSearchProviders.js'
import { appCatalogHas, createManifestTranslate } from '../../utils/manifestTranslate.js'
import { resolveModalNavigateTarget } from '../../utils/modalNavigateOn.js'
import { emit as emitBusEvent } from '@nextcloud/event-bus'
import { installModalStack, uninstallModalStack } from '../../utils/modalStack.js'
import { loadMyTeam } from '../../utils/myTeam.js'
import { OBJECTS_CHANGED_EVENT } from '../../utils/objectSignals.js'
import { offlineForms } from '../../utils/offlineManifest.js'
import { installBrowserErrorCapture } from '../../utils/recentErrors.js'
import { resolveBrand } from '../../utils/resolveBrand.js'
import { dropOptionalUnresolved, MY_TEAM_TOKEN, resolveFilterTokens } from '../../utils/resolveFilterTokens.js'
import { pageOffersSavedViews } from '../../utils/savedViewHelpers.js'
import { normalizeSavedViewMenu, SAVED_VIEW_MENU_KEY, SAVED_VIEW_MENU_PREFIX, syncSavedViewMenu, toggleSavedViewMenuEntry, withSavedViewMenu } from '../../utils/savedViewMenu.js'
import { thematiqDrawsTopBarBrand } from '../../utils/thematiqLightLayout.js'
import { translateUnescaped } from '../../utils/translateUnescaped.js'
import { passesContextPredicates } from '../../utils/visibleIfContext.js'
import { defaultPageSidebars } from '../CnPageRenderer/pageTypes.js'

const CnAiCompanion = defineAsyncComponent(() => import('../CnAiCompanion/CnAiCompanion.vue').then((m) => m.default))
const CnCommandPalette = defineAsyncComponent(() => import('../CnCommandPalette/CnCommandPalette.vue').then((m) => m.default))
const CnCredentials = defineAsyncComponent(() => import('../CnCredentials/CnCredentials.vue').then((m) => m.default))
const CnNotificationPreferences = defineAsyncComponent(() => import('../CnNotificationPreferences/CnNotificationPreferences.vue').then((m) => m.default))
const CnObjectSidebar = defineAsyncComponent(() => import('../CnObjectSidebar/CnObjectSidebar.vue').then((m) => m.default))
const CnSavedViewMenuSettings = defineAsyncComponent(() => import('../CnSavedViewMenuSettings/CnSavedViewMenuSettings.vue').then((m) => m.default))
const CnSetupWizard = defineAsyncComponent(() => import('../CnSetupWizard/CnSetupWizard.vue').then((m) => m.default))
const CnSupportDialog = defineAsyncComponent(() => import('../CnSupportDialog/CnSupportDialog.vue').then((m) => m.default))
const CnUserSettingsDialog = defineAsyncComponent(() => import('../CnUserSettingsDialog/CnUserSettingsDialog.vue').then((m) => m.default))
const CnWalkthrough = defineAsyncComponent(() => import('../CnWalkthrough/CnWalkthrough.vue').then((m) => m.default))

/**
 * Recognised registry kinds and their required metadata fields.
 * An empty array means no additional fields are required beyond `component`.
 */
const REGISTRY_KIND_REQUIRED_FIELDS = {
	widget: ['defaultSize', 'minSize', 'maxSize', 'allowedSlots', 'propsSchema'],
	modal: ['propsSchema'],
	page: [],
	'form-field': ['appliesTo'],
	'cell-renderer': ['appliesTo'],
	// Slot-component kinds: a registered component mounted into a named page
	// slot (CnPageRenderer resolves these by registry name, independent of
	// `kind`). `header`/`actions` back the `headerComponent`/`actionsComponent`
	// manifest sugar; `tab` backs `config.sidebarTabs[].component`; `section`
	// backs `config.bodyWidgets[].component` (rendered into a `section:*` slot).
	// They carry no required metadata (like `page`) — listing them here keeps the
	// mount-time registry validator from rejecting a valid slot registration.
	header: [],
	actions: [],
	tab: [],
	// In-body section component (CnDetailPage `config.bodyWidgets[].component`,
	// reusable by dashboard/index). Resolved by registry name and rendered as a
	// titled card IN THE PAGE BODY with the object/page context injected. Unlike
	// an integration `widget`, a `section` requires NO sidebar tab and carries no
	// grid metadata — it sits wherever the page's `placement` puts it.
	section: [],
	// Named behaviour: a plain function (exposed as `.handler` / `.fn`) that a
	// manifest names from `actions[].handler`, `bulkActions[].handler` or
	// `headerActions[].handler`. Resolved by name through
	// `resolveRegisteredHandler`, never mounted, so it carries no component and
	// no metadata — the registry home for what used to live in the legacy
	// `customComponents` map as a bare function.
	handler: [],
	// Create-override handler: a plain async function (exposed as `.handler` /
	// `.fn`) that CnPageRenderer resolves for CnIndexPage's `createOverride`
	// prop so a declarative `type:"index"` page can route its generic Add
	// through an app-specific create flow. Carries no component/metadata — it is
	// resolved by name, not mounted — so it lists no required fields (like
	// `page`); listing it here keeps the mount-time validator from rejecting a
	// valid handler registration.
	'create-override': [],
}

const KNOWN_REGISTRY_KINDS = Object.keys(REGISTRY_KIND_REQUIRED_FIELDS)

/**
 * Default URL for the OpenRegister integration page. The empty-state
 * action links here so users can install / enable OpenRegister with one
 * click. Override per-environment by replacing the default empty-state
 * via the `#or-missing` slot.
 */
const OR_STORE_LINK = '/index.php/settings/apps/integration/openregister'

/**
 * The sections of the user-settings modal, in their default order. `app`
 * stands for the app's own slot content.
 */
const USER_SETTINGS_SECTIONS = ['app', 'views', 'notifications', 'credentials', 'walkthrough', 'setup', 'integrations']

/**
 * The server's merged feature map for the app (initial state `features`), or null.
 *
 * @param {string} appId The app id.
 * @return {object|null}
 */
function readFeatureState(appId) {
	if (!appId) {
		return null
	}
	try {
		return loadState(appId, 'features', null)
	} catch {
		return null
	}
}

/**
 * The app config the server provisions as `config` initial state, for
 * `@config.<key>` tokens on pages that are given no config of their own.
 * Anything but a plain object reads as none.
 *
 * @param {string} appId The app id.
 * @return {object}
 */
function readAppConfigState(appId) {
	if (!appId) {
		return {}
	}
	try {
		const value = loadState(appId, 'config', {})
		return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
	} catch {
		return {}
	}
}

/**
 * Whether a menu count's filter names the reader's team (`@myTeam`).
 *
 * @param {object} [filter] The count's filter.
 * @return {boolean} True when the count waits for the team.
 */
function countsMyTeam(filter) {
	return Boolean(filter) && typeof filter === 'object'
		&& Object.values(filter).some((value) => value === MY_TEAM_TOKEN || (Array.isArray(value) && value.includes(MY_TEAM_TOKEN)))
}

export default {
	name: 'CnAppRoot',

	components: {
		CnBrandBar,
		CnHeaderSearchLabel,
		NcAppContent,
		NcAppSettingsDialog,
		NcAppSettingsSection,
		NcButton,
		NcContent,
		NcEmptyContent,
		NcLoadingIcon,
		NcNoteCard,
		DatabaseSearchOutline,
		FilterOutline,
		KeyOutline,
		OpenInNew,
		Play,
		Restart,
		CnAppNav,
		CnAppLoading,
		CnDependencyMissing,
		CnEnvironmentBanner,
		CnSetupWizard,
		CnWalkthrough,
		CnAiCompanion,
		CnCommandPalette,
		CnObjectSidebar,
		CnSupportDialog,
		CnNotificationPreferences,
		CnSavedViewMenuSettings,
		CnUserSettingsDialog,
		CnCredentials,
		CnTenantBadge,
	},

	/**
	 * What every descendant of this app shell can reach: the manifest,
	 * the registries, and this person's own preferences.
	 *
	 * @spec openspec/specs/index-page/spec.md
	 */
	provide() {
		// `self` is load-bearing: the returned object exposes `cnManifest` as a
		// GETTER, and inside a getter on that literal `this` is the literal —
		// not the component. A getter is what keeps the provide reactive, and a
		// getter cannot be an arrow function, so the alias is the only way to
		// reach the instance from inside it.
		// eslint-disable-next-line @typescript-eslint/no-this-alias
		const self = this
		return {
			// A page declaring `guard: true` holds router navigation through this
			// until it releases (public-and-chromeless-pages).
			cnNavigationGuard: self.ensureNavigationGuard(),
			// Maker code (sandboxed-code-frame): CnCodeFrame asks the host for the
			// document URL through this; '' when the host gives no resolver.
			cnCodeFrameUrl: (args) => (typeof self.codeFrameUrl === 'function' ? self.codeFrameUrl(args) : ''),

			// In-app editing (ADR-041): descendants read the editor's `source`
			// — the working copy while editing, the live manifest otherwise. A
			// getter so it stays reactive despite provide() running once; when
			// not editing it returns the live manifest, identical to before.
			// A computed ref, not a getter: options-API inject resolves a plain
			// value once, so a getter would freeze the look at creation.
			cnLook: computed(() => self.resolvedLook),

			// True while the top bar carries the brand (CnBrandBar, or thematiq's own
			// block under its light layout), so CnAppNav skips its own.
			cnBrandInHeader: computed(() => self.brandInHeader || self.brandInThematiqHeader),

			get cnManifest() {
				return self.manifestEditor ? self.manifestEditor.source.value : self.manifest
			},

			// The per-user preference reader and writer, so any descendant can
			// hold something against THIS person rather than against the
			// records. A getter for the same reason as cnManifest above: the
			// group is built from the manifest's `personalisation` block, and
			// provide() runs once while the manifest arrives later.
			get cnUserPreferences() {
				return self.userPreferences
			},

			// The saved views this user added to the menu, and the way to
			// change them, for an index page's sidebar.
			cnSavedViewMenu: self.savedViewMenu,

			// The same manifest as a REF. The getter above is NOT enough on its
			// own: Options-API `inject` resolves a provided value once, at the
			// descendant's creation, so a renderer created before edit mode gets
			// the pre-edit manifest and never re-derives from an in-app edit —
			// which is why adding a widget to a page that had none appeared to do
			// nothing. `inject` unwraps a ref into a reactive getter instead.
			cnManifestSource: this.manifestEditor ? this.manifestEditor.source : null,
			cnManifestEditor: this.manifestEditor,
			// App registers/schemas for the in-app pages editor (index/detail
			// data source). Plain value (not a getter) so deep descendants —
			// the page-tree rows under the edit button — resolve it reliably.
			// Being a plain value is also why it goes stale: provide() runs
			// once, so this can never reflect a schema created after boot.
			// Kept as-is for backwards compatibility; `cnDataSourcesState`
			// below is the live path, and descendants prefer it.
			cnDataSources: this.dataSources,
			// Live data sources for the pages editor. Provided BY REFERENCE —
			// the holder's identity never changes, only its fields — so the
			// one-shot provide() still sees every update. Descendants resolve
			// `cnDataSourcesState.value ?? cnDataSources`.
			cnDataSourcesState: this.dataSourcesState,
			// Re-fetch the data sources via `dataSourcesLoader`. The pages-editor
			// modals call this on open. No-op when no loader is configured.
			cnRefreshDataSources: this.refreshDataSources,
			// Provided as the raw refs (not getters): Vue 2 inject resolves plain
			// provided properties at any depth, but getter-defined provide
			// properties don't reliably reach deep descendants (e.g. the edit
			// button under a page component). Descendants unwrap with `.value`.
			// The inject KEY keeps its `cnOpenBuildAvailable` spelling on purpose:
			// consumer apps may already inject it, so the 2026-08-21 OpenBuild →
			// Buildiq rename deliberately left this runtime contract untouched.
			cnOpenBuildAvailable: this.buildiqAvailable,
			cnEditingBody: this.manifestEditor ? this.manifestEditor.editing : false,
			// Page-level permission enforcement. The manifest schema has carried
			// `pages[].permission` as SCHEMA-ONLY since it was added — "consumers
			// that want enforcement filter the manifest themselves" — and no
			// consumer did, so a page declaring it was hidden from the menu and
			// served to anyone who typed its URL. dossiq's Integrations page
			// answered a non-admin with seven links into admin settings.
			//
			// A getter, so it tracks the prop rather than freezing at the single
			// provide() call, and normalised to an array here so every descendant
			// reads one shape.
			get cnPermissions() {
				return Array.isArray(self.permissions) ? self.permissions : []
			},

			cnCustomComponents: this.customComponents,
			cnTranslate: this.manifestTranslate,
			cnDiagnostics: (report) => reportDiagnostic(report),
			cnPageTypes: this.pageTypes,
			cnFormatters: { ...BUILT_IN_FORMATTERS, ...this.formatters },
			cnCellWidgets: this.cellWidgets,
			// Pluggable kb-search providers (#91 Wave 3): library built-ins
			// (`default`) merged UNDER the consumer registry — the same
			// last-wins spread as cnFormatters. CnKbSearchWidget resolves
			// `content.provider` against this.
			cnKbSearchProviders: { ...BUILT_IN_KB_PROVIDERS, ...this.kbSearchProviders },
			/**
			 * V2 component registry. Provided to all descendants so
			 * CnWidgetGrid and CnPageRenderer can resolve widget keys.
			 * The registry prop is passed by reference — mutations
			 * after mount are NOT tracked; consumers should mount with
			 * the complete registry.
			 */
			cnRegistry: this.registry,
			/**
			 * Open a modal registered in the v2 registry. Used by
			 * the actions dispatcher to open modals declared in the
			 * manifest's `actions[]` array. Validates `kind === "modal"`
			 * before delegating to the `cnModalKey` reactive holder.
			 *
			 * @param {string} key The registry key of the modal to open.
			 * @param {object} props Props forwarded to the modal component.
			 */
			cnOpenModal: (key, props = {}) => {
				const entry = resolveModalEntry(this.registry, key)
				if (!entry || entry.kind !== 'modal') {
					// eslint-disable-next-line no-console
					console.warn(`[CnAppRoot] cnOpenModal: "${key}" is not a registered modal (kind must be "modal").`)
					return
				}
				this.activeModalKey = key
				this.activeModalProps = props
			},

			/**
			 * Open the host app's NcAppSettingsDialog. Bound to
			 * `this` so descendants don't have to. Used by CnAppNav
			 * to dispatch `action: "user-settings"` clicks; consumer
			 * apps can also call it directly via inject for custom
			 * triggers (e.g. an avatar-menu entry).
			 */
			cnOpenUserSettings: () => {
				this.userSettingsOpen = true
			},
			/**
			 * Open the host app's admin-settings NcAppSettingsDialog —
			 * the app-level (not per-user) surface introduced to hold
			 * the organisation credential broker out of the personal
			 * settings modal. Bound to `this` so descendants don't have
			 * to. Used by CnAppNav to dispatch the auto-prepended "Admin
			 * settings" entry (admins only) and `action:
			 * "admin-settings"` manifest entries; consumer apps can also
			 * call it directly via inject for custom triggers.
			 */

			/**
			 * Restart entry for the product walkthrough (ADR-043). Descendants
			 * (a menu/settings "Replay walkthrough" entry, or a manifest menu
			 * `action: "replay-walkthrough"`) call this to re-run a tour. With no
			 * `tourId` the first declared tour is used. An unfinished tour
			 * continues where the user was (a paused tour, else the saved
			 * step); "Start over" in the user settings goes back to step 1.
			 *
			 * @spec openspec/specs/cn-walkthrough/spec.md
			 * @param {string} [tourId] The tour to restart.
			 * @return {void}
			 */
			cnReplayWalkthrough: (tourId) => {
				if (!this.walkthroughEnabled) {
					return
				}
				const wt = useWalkthrough(this.appId, this.manifest)
				const id = tourId || (this.manifest.walkthrough.tours[0] && this.manifest.walkthrough.tours[0].id)
				if (!id) {
					return
				}
				const progress = this.walkthroughProgressValue
				this.unpauseWalkthroughProgress()
				if (wt.paused.value && wt.activeTour.value && wt.activeTour.value.id === id && wt.resumePaused()) {
					return
				}
				if (progress && progress.tourId === id && wt.resumeAt(id, progress.stepId)) {
					return
				}
				wt.restart(id)
			},

			/**
			 * Reactive AI context holder. Page components (CnIndexPage,
			 * CnDetailPage, CnDashboardPage) overwrite fields on this object
			 * in created() and watch() so the widget sees live context.
			 * The same object reference is stable for the lifetime of CnAppRoot.
			 */
			cnAiContext: this.cnAiContext,
			/**
			 * Reactive holder that descendants — specifically
			 * CnIndexPage — write to in order to mount their embedded
			 * sidebar at NcContent level. The Vue 2 reactive idiom is
			 * `{ value }` so descendants assign `holder.value = config`.
			 * `config` is `{ component, props, listeners }`.
			 *
			 * Default null. CnIndexPage clears it on unmount so the
			 * hoisted sidebar disappears when the user navigates away.
			 */
			cnIndexSidebarConfig: this.cnIndexSidebarConfig,
			/**
			 * Sentinel that CnIndexPage checks to decide whether to
			 * publish its embedded sidebar to the hoist (true) or
			 * render it inline (false, default for non-CnAppRoot
			 * hosts).
			 */
			cnHostsIndexSidebar: true,
			/**
			 * Consuming app's slug (e.g. "pipelinq"). Mirrors the `appId`
			 * prop, so descendants (the Actions menus, the forge deep-link
			 * builders) know which app they act for without per-widget
			 * wiring.
			 */
			cnAppId: this.appId,
			/**
			 * The app config `@config.<key>` tokens resolve against on pages
			 * that set none (an index page's quick filters, footer note and
			 * default filters), read once from the app's `config` initial
			 * state. A dashboard or detail page providing its own wins below it.
			 *
			 * @spec openspec/specs/index-page/spec.md#requirement-an-index-page-reads-the-app-config-the-server-provisions
			 */
			cnAppConfig: readAppConfigState(this.appId),
			/**
			 * The app's labels for its notification rules, read by the
			 * notification-preferences pane in the user-settings modal. A
			 * getter so a late prop update is still seen by a pane that
			 * mounts after it.
			 *
			 * @spec openspec/specs/notification-preferences/spec.md
			 */
			get cnNotificationLabels() {
				return self.notificationLabels || {}
			},

			/**
			 * Whether the notification pane shows the quiet-hours block
			 * (OpenRegister's per-user delivery window). A getter, as above.
			 *
			 * @spec openspec/specs/notification-preferences/spec.md#requirement-the-notification-pane-can-show-quiet-hours-from-openregisters-delivery-window
			 */
			get cnQuietHours() {
				return self.quietHours === true
			},

			/**
			 * Target repo slug for the in-product feature-request deep
			 * link (e.g. `ConductionNL/pipelinq`). Read from the
			 * manifest's `nav.featureRequestRepo` when set; falls back
			 * to `ConductionNL/<appId>` which is the convention for
			 * every Conduction app on GitHub.
			 */
			cnFeatureRequestRepo: this.resolvedFeatureRequestRepo,
			/**
			 * Forge config (`{type, baseUrl}`) for the in-product
			 * feature-request deep link. Read from the manifest's
			 * `nav.forge` (merged over the Codeberg default). Switching
			 * the fleet's forge — back to GitHub, or onto a self-hosted
			 * Forgejo/Gitea — is just this one manifest field.
			 */
			cnFeatureRequestForge: this.resolvedFeatureRequestForge,
			/**
			 * Object-sidebar channel — reactive holder that
			 * `CnDetailPage` writes to publish its schema-driven
			 * sidebar to the NcContent-level auto-mount above.
			 * Always exposed (even when an ancestor provides its
			 * own) so descendants under THIS CnAppRoot see a
			 * consistent inject; the auto-mount itself defers to
			 * the ancestor via `ancestorObjectSidebarState`.
			 *
			 * Shape mirrors what CnDetailPage.syncSidebarState
			 * writes — `{ active, open, objectType, objectId,
			 * title, subtitle, register, schema, hiddenTabs, tabs
			 * }` — plus the always-truthy `_origin` marker so
			 * tests can tell the two channels apart.
			 *
			 * When an ANCESTOR already provides `objectSidebarState`
			 * (a host App shell that mounts its own CnObjectSidebar in
			 * the `#sidebar` slot — decidesk / procest / openregister),
			 * we re-provide THAT holder rather than our local one.
			 * Otherwise the descendant CnDetailPage (a deep child of
			 * this CnAppRoot via `<router-view>`) would inject our
			 * local holder and write the published tab strip there,
			 * while the host's `#sidebar` slot — compiled in the
			 * ancestor's render scope — reads the ancestor's holder.
			 * The two never meet and the strip never renders. Sharing
			 * the ancestor holder here keeps the write target and the
			 * read target the same object.
			 */
			objectSidebarState: this.ancestorObjectSidebarState || this.localObjectSidebarState,
			/**
			 * Index-sidebar channel — CnIndexPage's inject probes
			 * `sidebarState` FIRST and falls back to
			 * `objectSidebarState`. Providing a distinct holder
			 * here keeps the two channels isolated so index-page
			 * writes never leak into the object-sidebar
			 * auto-mount (the openbuilt double-sidebar regression).
			 * Shape covers the CnIndexPage write surface
			 * (`searchValue`, `activeFilters`, `facetData`, etc.).
			 */
			sidebarState: this.localIndexSidebarState,
			/**
			 * Reactive `{ [register]: { [schema]: number } }` totals
			 * populated by `_hydrateMenuCounts()` from `useObjectStore()`
			 * for every `count: "auto"` menu entry whose resolved page is
			 * `type: "index"` with `register`/`schema` in its config.
			 *
			 * `CnAppNav.resolveCount()` reads from this map to render
			 * `NcCounterBubble` badges next to menu entries. The hydration
			 * happens once at mount (one `?_limit=1` fetch per unique
			 * `(register, schema)` pair); subsequent index-page mounts
			 * reuse the same store entry so no extra round-trip.
			 *
			 * Defaults to an empty object so `resolveCount` returns
			 * `null` (no badge) until hydration completes — which keeps
			 * the navigation rendering immediately without waiting for
			 * the counts.
			 */
			cnMenuCounts: this.cnMenuCounts,
			/**
			 * Reactive `{ [menuItemId]: number }` totals for menu entries
			 * whose `count` is an object (`{ register, schema, filter? }`),
			 * populated by `_hydrateMenuItemCounts()`. Read by
			 * `CnAppNav.resolveCount()`.
			 */
			cnMenuItemCounts: this.cnMenuItemCounts,
		}
	},

	/**
	 * Inject the current page's sidebar-visibility flag and
	 * sidebar-component override. The provider is `CnPageRenderer`
	 * (a typical descendant via `<router-view>`).
	 *
	 * `cnPageSidebarVisible` default — used when no `CnPageRenderer`
	 * ancestor exists (e.g. apps mounting their own page components
	 * without the renderer) — is `{ value: true }` so the `#sidebar`
	 * slot renders unchanged.
	 *
	 * `cnPageSidebarComponent` default is `{ value: null }` so the
	 * slot's default content stays empty unless the manifest
	 * explicitly opts in via `pages[].sidebarComponent`. Apps that
	 * already provide a `#sidebar` slot override see no behaviour
	 * change either way — the override wins over the slot default.
	 *
	 * The shape `{ value: T }` is a hand-rolled reactive holder
	 * (Vue 2 options API) — see `CnPageRenderer.data()`.
	 */
	inject: {
		cnPageSidebarVisible: { default: () => ({ value: true }) },
		cnPageSidebarComponent: { default: () => ({ value: null }) },
		/**
		 * Ancestor-provided `objectSidebarState` — when set, an
		 * ancestor (e.g. decidesk's host wrapper, procest's app
		 * shell) owns the channel and renders its own
		 * CnObjectSidebar. We defer to it by suppressing our local
		 * auto-mount. Default `null` so a fresh CnAppRoot always
		 * uses its own local holder.
		 */
		ancestorObjectSidebarState: { from: 'objectSidebarState', default: null },
	},

	props: {
		/**
		 * Resolves the document URL of maker code (sandboxed-code-frame):
		 * `({ appId, pageId, widgetId, kind }) => string`, `kind` being
		 * `component` or `evaluator`. The host serves the document; without a
		 * resolver a code page or code widget shows a placeholder.
		 *
		 * @type {Function|null}
		 */
		codeFrameUrl: {
			type: Function,
			default: null,
		},

		/**
		 * Reactive manifest object (from useAppManifest). The renderer
		 * reads `manifest.dependencies`, `manifest.menu`, and is
		 * propagated to descendants via provide/inject.
		 *
		 * @type {object}
		 */
		manifest: {
			type: Object,
			required: true,
		},

		/**
		 * DEPRECATED (2.1.0) — render the in-shell orange soft-dependency
		 * banners above the routed page. Off by default: they stacked one per
		 * optional leaf and pushed the app's own content below the fold, for
		 * an audience (end users) who cannot act on them. Mount
		 * `CnLeafDependencySettings` in the app's admin settings instead — it
		 * carries the same two states and the same install/enable action.
		 * Set true only as a temporary bridge while adopting that section;
		 * this prop is slated for removal.
		 *
		 * @type {boolean}
		 */
		softDependencyNotices: {
			type: Boolean,
			default: false,
		},

		/**
		 * Remount key for the routed `<router-view>`. Hosts that rebuild the
		 * router at runtime (e.g. the Buildiq builder adding a page mid-edit)
		 * bump this AFTER the rebuild so the view drops its stale component-
		 * instance cache and mounts the new routes — a Vue Router 3 matcher swap
		 * alone resolves the new hrefs but leaves SPA-navigation to a just-added
		 * route rendering a blank view. Keep at the default for static apps: the
		 * key is stable across ordinary navigation, so the view is never
		 * needlessly remounted (and the shell / teleported modals are untouched).
		 *
		 * @type {string|number}
		 */
		routerViewKey: {
			type: [String, Number],
			default: 'cn-router-view',
		},

		/**
		 * Optional persistence hook for in-app editing (ADR-041). Called with the
		 * minimal manifest delta when the user saves an edit. When omitted, Save
		 * still updates the rendered manifest in memory but persists nothing —
		 * wire this to the Buildiq app-override endpoint to make edits durable.
		 *
		 * @type {((delta: object) => void|Promise<void>)|null}
		 */
		persistManifestDelta: {
			type: Function,
			default: null,
		},

		/**
		 * App data sources for the in-app pages editor (ADR-041). Lets the
		 * Edit-pages modal offer Register / Schema / Columns dropdowns for
		 * `index`/`detail` pages instead of free-text slug inputs, so a
		 * created page actually renders a table. Shape: `{ registers:
		 * [{ value, label, schemas: [{ value, label, columns: string[] }] }] }`.
		 * Provided to descendants as `cnDataSources`; when omitted the editor
		 * falls back to free-text register/schema fields.
		 *
		 * @type {object|null}
		 */
		dataSources: {
			type: Object,
			default: null,
		},

		/**
		 * Async loader for the same data sources, re-invoked every time a
		 * pages-editor modal opens — so a register or schema created after
		 * app boot shows up without a page reload. Prefer this over the
		 * static `dataSources` snapshot, which is captured once and cannot
		 * change (`provide()` runs a single time).
		 *
		 * Signature: `async () => ({ registers: [...] })`, returning the
		 * same shape as `dataSources`. Passing it also moves the fetch off
		 * the app-boot path onto the (much rarer) editor-open path. When
		 * both props are given, `dataSources` seeds the initial list and
		 * the loader's result replaces it on the first refresh.
		 *
		 * @type {(() => Promise<{ registers: Array<object> }>)|null}
		 */
		dataSourcesLoader: {
			type: Function,
			default: null,
		},

		/**
		 * Nextcloud app id. Forwarded to NcContent as `app-name` and
		 * to CnDependencyMissing for the heading.
		 *
		 * @type {string}
		 */
		appId: {
			type: String,
			required: true,
		},

		/**
		 * Render no app navigation at all: neither the default CnAppNav nor
		 * the `#menu` slot, so the content starts at the left edge (a start
		 * page without a menu). Off by default; the navigation renders as it
		 * always has.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-an-app-root-can-hide-its-menu
		 */
		hideMenu: {
			type: Boolean,
			default: false,
		},

		/**
		 * Paint the content area with the page ground (the NL Design System
		 * content-surface token, or Nextcloud's hover background) instead of
		 * the main-background panel. For a dashboard app whose canvas is the
		 * page; widgets keep their own surfaces. Off by default.
		 *
		 * @spec openspec/specs/app-root-page-ground/spec.md#requirement-an-app-root-can-draw-its-content-on-the-page-ground
		 */
		pageGround: {
			type: Boolean,
			default: false,
		},

		/**
		 * Human-readable name shown in the Nextcloud top bar. When set it
		 * overrides the technical `appId` so a virtual app shows its own name
		 * (e.g. "Pet Store") instead of the host app id.
		 */
		appDisplayName: {
			type: String,
			default: '',
		},

		/**
		 * First-open support note (`CnSupportDialog`). `true` (default)
		 * auto-mounts it, deriving the app name and the App-Store /
		 * feature-request URLs from `appId` by convention. Pass `false`
		 * to opt out, or an object to override any `CnSupportDialog`
		 * prop (e.g. `{ appName, appStoreUrl, featureRequestUrl,
		 * donateUrl, founderName, … }`). Dismissal persists per-user via
		 * the app's `/api/preferences/support-dialog-seen` endpoint, with
		 * a localStorage fallback.
		 *
		 * @type {boolean|object}
		 */
		supportDialog: {
			type: [Boolean, Object],
			default: true,
		},

		/**
		 * Whether to mount the floating AI-chat companion (`CnAiCompanion`).
		 * Opt-in: `false` (default) keeps the companion off; pass `true` to
		 * show it. Mounted (and its chunk loaded) only when the chat backend app
		 * (`chatAppId`) is installed. When enabled the companion still self-gates on its own
		 * backend health probe and hides on chat pages. The companion is an
		 * AI capability provided by the Hermiq app, so apps opt in explicitly
		 * rather than every app auto-mounting it whenever a chat backend
		 * happens to be reachable.
		 *
		 * @type {boolean}
		 */
		aiCompanion: {
			type: Boolean,
			default: false,
		},

		/**
		 * The agent the companion starts on, by its uuid or its name. The app
		 * may change it per route (a self-service area preselecting its own
		 * question assistant); an agent the user picked stays. Empty keeps the
		 * page-relevance default.
		 *
		 * @type {string}
		 */
		aiDefaultAgent: {
			type: String,
			default: '',
		},

		/**
		 * Whether to mount the Ctrl/Cmd+K command palette (`CnCommandPalette`).
		 * Opt-in: `false` (default) keeps it off, so existing apps are
		 * unaffected until they enable it. Pass `true` for the zero-config
		 * default (navigation from `manifest.menu` + any commands the app
		 * registers via `useCommandPalette().register(...)`, no live
		 * object search), or an object to override any `CnCommandPalette`
		 * prop — most commonly `{ objectSearch: createObjectSearchSource({...}) }`
		 * (see `src/utils/commandPaletteObjectSource.js`) to wire live
		 * OpenRegister search into the palette's "objects" source.
		 *
		 * @type {boolean|object}
		 */
		commandPalette: {
			type: [Boolean, Object],
			default: false,
		},

		/**
		 * Backend app id the AI Chat Companion targets for its chat / health /
		 * conversation HTTP calls (`/index.php/apps/{chatAppId}/api/...`). This is
		 * the single configuration point for switching the chat backend — see
		 * composables/aiChatConfig.js. Defaults to `hermiq`.
		 *
		 * Per hydra ADR-034 "Amendment 2026-07-05" the agent engine moved from
		 * OpenRegister to Hermiq and the default flipped to `hermiq`
		 * (`chat-appid-default-flip`). Deployments riding OpenRegister's compat
		 * window (openregister#305) can pass `chatAppId="openregister"` explicitly.
		 *
		 * @type {string}
		 */
		chatAppId: {
			type: String,
			default: DEFAULT_CHAT_APP_ID,
		},

		/**
		 * Whether the manifest is still loading from the backend.
		 * Typically wired to `useAppManifest().isLoading`. Defaults to
		 * false so that apps using only the bundled manifest skip the
		 * loading phase.
		 *
		 * @type {boolean}
		 */
		isLoading: {
			type: Boolean,
			default: false,
		},

		/**
		 * Custom-component registry consumed by CnPageRenderer for
		 * `type: "custom"` pages and slot overrides. Empty by default.
		 *
		 * @type {object}
		 */
		customComponents: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Cell-formatter registry. Map of formatter-id →
		 * `(value, row, property) => string|number`. Resolves the
		 * `pages[].config.columns[].formatter` ids that index/logs pages
		 * declare, so per-column value formatting (status-label maps,
		 * "days in step", currency, …) lives in small pure data functions
		 * instead of bespoke `type:"custom"` table views. Provided to
		 * descendant CnDataTable / CnCellRenderer via inject (`cnFormatters`).
		 * Empty by default — a column with no `formatter`, or an app that
		 * passes no `formatters`, renders exactly as before.
		 *
		 * @type {object}
		 */
		formatters: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Cell-widget registry. Map of widget-id → Vue component, rendered
		 * for a column that declares `pages[].config.columns[].widget`. The
		 * component receives `{ value, row, property, formatted, ...widgetProps }`.
		 * The library ships one built-in id, `"badge"` (renders `CnStatusBadge`);
		 * consumer entries cover everything else (status pills with custom
		 * colour maps, inline toggles, link cells, …). Provided to descendant
		 * `CnDataTable` / `CnCellRenderer` via inject (`cnCellWidgets`). Empty
		 * by default — a column with no `widget` renders as before.
		 *
		 * @type {object}
		 */
		cellWidgets: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Pluggable knowledge-base search providers (#91 Wave 3). Map of
		 * provider-key → provider object (`{ search(query, opts), externalOpen? }`),
		 * merged OVER the library built-ins (`default`) and provided to
		 * descendant `CnKbSearchWidget` via inject (`cnKbSearchProviders`).
		 * A `kb-search` widget selects its provider by `content.provider`;
		 * an app talking to a bespoke KB backend (the xwiki proxy) registers
		 * its client here — the library ships only the `default` endpoint
		 * provider + the seam. Empty by default (the built-in `default`
		 * provider then serves every `kb-search` widget).
		 *
		 * @type {object}
		 */
		kbSearchProviders: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Translate function provided by the consuming app. The library
		 * never imports `t()` from a specific app, so the consumer
		 * passes its own translator. Typically a closure over the
		 * Nextcloud `t()` mixin pre-bound to the app id, e.g.
		 * `(key) => t(appId, key)`.
		 *
		 * Defaults to an identity function so untranslated keys surface
		 * visibly rather than crashing.
		 *
		 * Note: the prop is named `translate` (not `t`) to avoid
		 * shadowing the global `t()` method that Conduction apps
		 * install via `Vue.mixin({ methods: { t, n } })`. The provide
		 * key is `cnTranslate`.
		 *
		 * @type {(key: string) => string}
		 */
		translate: {
			type: Function,
			default: (key) => key,
		},

		/**
		 * The environment this instance is: `development`, `test`, `acceptance` or
		 * `production`. An app fills it from its own instance setting when it has
		 * one; it wins over the active organisation's `environment` field. A
		 * non-production environment is named in a banner on every screen that
		 * cannot be dismissed, and the tab title gets a prefix (`[DEV]`, `[TEST]`,
		 * `[ACC]`). Production, an unknown value or no value shows nothing.
		 *
		 * @type {string}
		 */
		environment: {
			type: String,
			default: '',
		},

		/**
		 * The language labels are shown in. Defaults to the user's Nextcloud
		 * language; buildiq's preview passes the maker's pick so the preview can
		 * read another language than the designer around it. The label lookup tries
		 * `manifest.i18n.labels[language]` (then its base, `en_GB` to `en`), then the
		 * host `translate`, then the text as written.
		 *
		 * @type {string}
		 */
		language: {
			type: String,
			default: '',
		},

		/**
		 * Listener for diagnostics: called with one report per request, render
		 * error, unknown component and binding problem (`{ kind, at, pageId, ... }`).
		 * Also provided as `cnDiagnostics`. Reports never hold a body, header, query
		 * value or user id; the library sends nothing itself. Without it no report
		 * is built and no timing is taken.
		 *
		 * @type {(report: object) => void}
		 */
		diagnostics: {
			type: Function,
			default: null,
		},

		/**
		 * Labels for the app's notification rules, shown in the
		 * user-settings notification pane instead of the rule keys. Keyed
		 * `<schema>.<key>` (or just `<key>`); values are already translated
		 * strings, e.g. `{ 'case.caseAssigned': t('dossiq', 'A case is
		 * assigned to me') }`, or per-locale maps `{ nl, en }`. A rule's own
		 * `label` from OpenRegister wins; a rule with no label anywhere reads
		 * as its key split into words, never as the raw key.
		 *
		 * @type {{[key: string]: (string|object)}}
		 * @spec openspec/specs/notification-preferences/spec.md
		 */
		notificationLabels: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Show the quiet-hours block in the user settings' notification
		 * pane. It reads and saves OpenRegister's per-user delivery window
		 * (`/api/notification-delivery-window`), which applies to every app
		 * on the instance. Off by default.
		 *
		 * @type {boolean}
		 * @spec openspec/specs/notification-preferences/spec.md#requirement-the-notification-pane-can-show-quiet-hours-from-openregisters-delivery-window
		 */
		quietHours: {
			type: Boolean,
			default: false,
		},

		/**
		 * List of permission strings the current user holds. Forwarded
		 * to CnAppNav's permission filter.
		 *
		 * @type {Array<string>}
		 */
		permissions: {
			type: Array,
			default: () => [],
		},

		/**
		 * Page-type registry. Map of `pages[].type` → Vue component.
		 * Provided to descendant CnPageRenderer instances via inject.
		 * When omitted, the renderer falls back to the library's
		 * `defaultPageTypes`. Apps with custom page types pass a merged
		 * map: `{ ...defaultPageTypes, report: MyReportPage }`.
		 *
		 * @type {object|null}
		 */
		pageTypes: {
			type: Object,
			default: null,
		},

		/**
		 * Component registry for v2 manifests. Map of registry key →
		 * `{ kind, component, ...kindMetadata }`. Provided to descendants
		 * via Vue provide under key `cnRegistry`. Validated at `mounted()`
		 * time — unknown `kind` throws `RegistryKindError`; missing required
		 * kind-metadata emits `console.warn`.
		 *
		 * Recognised kinds: `widget`, `modal`, `page`, `form-field`,
		 * `cell-renderer`, the slot-component kinds `header`, `actions`,
		 * `tab`, `section` (mounted into named page slots), and the function
		 * kinds `handler` (a manifest `actions[]` / `bulkActions[]` /
		 * `headerActions[]` handler) and `create-override`. See spec
		 * REQ-MVR-002.
		 *
		 * @type {object}
		 */
		registry: {
			type: Object,
			default: () => ({}),
		},

		/**
		 * Required Nextcloud apps for this Conduction app to function.
		 * Default `['openregister']` — every fleet app stores its data
		 * in OpenRegister, so the guard is on by default. Consumer apps
		 * that don't need OpenRegister (the styleguide, the docs site,
		 * future utility apps) opt out via `:requires-apps="[]"`.
		 *
		 * On `mounted()`, CnAppRoot calls `getCapabilities()` from
		 * `@nextcloud/capabilities` exactly once and compares the
		 * returned capability keys against this list. When ANY entry
		 * is missing, CnAppRoot renders an `<NcEmptyContent>` (the
		 * default) or the consumer's `#or-missing` slot.
		 *
		 * Multi-app future-proofing free: a future docudesk-derived app
		 * needing both can declare
		 * `:requires-apps="['openregister', 'openconnector']"`.
		 *
		 * Network failure on `getCapabilities()` (admin-restricted,
		 * offline, CORS) falls through to the renderer rather than
		 * blocking the app on a flaky check — the data layer surfaces
		 * the actual failure when API calls hit OpenRegister.
		 *
		 * See REQ-OR-1..REQ-OR-7 of cnapproot-app-availability-guard.
		 *
		 * @type {Array<string>}
		 */
		requiresApps: {
			type: Array,
			default: () => ['openregister'],
		},

		/**
		 * The look the app is drawn in: `board` or `nextcloud`. Empty falls back
		 * to the manifest's top-level `look`, then `nextcloud`. Provided to
		 * descendants as `cnLook`.
		 *
		 * @type {''|'board'|'nextcloud'}
		 */
		look: {
			type: String,
			default: '',
		},

		/**
		 * The brand block (`{ logo, emblem, name, caption, alt, placement }`)
		 * the board look draws at the start of Nextcloud's header. Empty falls back
		 * to the manifest's `nav.brand`. `placement: "nav"` keeps the block
		 * in the navigation.
		 *
		 * @type {object|null}
		 */
		brand: {
			type: Object,
			default: null,
		},

		/**
		 * Title rendered at the top of the user-settings modal
		 * (NcAppSettingsDialog `name` prop). Defaults to the
		 * translated string "User settings"; pass a custom label
		 * (e.g. "Decidiq preferences") to override per app.
		 *
		 * @type {string}
		 */
		userSettingsTitle: {
			type: String,
			default: '',
		},

		/**
		 * Deprecated and ignored: the board user-settings dialog draws no
		 * line above its title (DqPersoonlijkeInstellingen).
		 *
		 * @deprecated
		 * @type {string}
		 */
		userSettingsEyebrow: {
			type: String,
			default: '',
		},

		/**
		 * Deprecated and ignored: the board user-settings dialog draws no
		 * sentence under its title (DqPersoonlijkeInstellingen).
		 *
		 * @deprecated
		 * @type {string}
		 */
		userSettingsSubtitle: {
			type: String,
			default: '',
		},

		/**
		 * Board look: Nextcloud's own personal settings, listed first in the
		 * user-settings navigation as links, `[{ label, section? | href?, icon? }]`
		 * (`section` is a personal settings section id). With any, the app's
		 * sections sit under one entry named after the app. Labels go through
		 * the app's `translate`.
		 *
		 * @type {Array<object>}
		 */
		userSettingsNextcloudLinks: {
			type: Array,
			default: () => [],
		},

		/**
		 * The sections of the user-settings modal, in the order they are
		 * drawn. Keys: `app` (the content of the `#user-settings-sections`
		 * and `#user-settings` slots), `views`, `notifications`,
		 * `credentials`, `walkthrough`, `setup` (admins only: run the setup
		 * wizard again) and `integrations`. A key that is left out is not
		 * drawn, so `['app', 'credentials', 'walkthrough']` hides the
		 * notifications pane and the integrations section. Unknown keys are
		 * ignored. The app's slot content is always drawn: without `app` in
		 * the list it comes first.
		 *
		 * `null` (the default) keeps what each slot always did: all
		 * defaults after the `#user-settings-sections` content, or only the
		 * `#user-settings` content and the integrations section when an app
		 * fills that older slot.
		 *
		 * @type {Array<string>|null}
		 */
		userSettingsSections: {
			type: Array,
			default: null,
		},

		/**
		 * Title rendered at the top of the admin-settings modal
		 * (NcAppSettingsDialog `name` prop). Defaults to the
		 * translated string "Administration"; pass a custom label
		 * (e.g. "Pipelinq administration") to override per app.
		 *
		 * @type {string}
		 */
		adminSettingsTitle: {
			type: String,
			default: '',
		},

		/**
		 * Initial active organisation UUID (multi-tenancy-context). When
		 * set, the provided `useTenantContext()` mounts with this UUID
		 * already active so the first render stamps the right
		 * `X-OpenRegister-Organisation` header and the top-bar
		 * `CnTenantBadge` shows the right name immediately. Updates via
		 * `useTenantContext().setActiveTenant()` from any descendant.
		 *
		 * @type {string|null}
		 */
		initialOrganisationUuid: {
			type: String,
			default: null,
		},

		/**
		 * Initial active organisation entity (multi-tenancy-context).
		 * When set, surfaces the resolved name + slug for the badge
		 * without a second fetch.
		 *
		 * @type {object|null}
		 */
		initialOrganisation: {
			type: Object,
			default: null,
		},
	},

	emits: ['setup-complete', 'setup-wizard-dismissed', 'walkthrough-complete'],

	/**
	 * Component-instance state for the capabilities guard.
	 *
	 * - `capabilitiesLoading`: `true` only when the prop says we need
	 *   to check (i.e. `requiresApps.length > 0`). Apps that opt out
	 *   via `:requires-apps="[]"` see this initialise to `false`, so
	 *   no spinner flashes and the renderer mounts on the first
	 *   render. Apps that need the guard see `true` initially; the
	 *   `mounted()` hook runs the check and flips to `false`.
	 * - `missingApps`: the list of `requiresApps` entries NOT
	 *   present in the capabilities payload. When empty, the
	 *   renderer mounts; when non-empty, the empty-state renders.
	 * - `guardError`: stores the caught error so consumers
	 *   inspecting the component instance can introspect failures.
	 *   The error path falls through to the renderer regardless.
	 */
	/**
	 * Auto-mount the first-open support note unless the host opted out
	 * with `:support-dialog="false"`. Per-user persistence via the app's
	 * preferences endpoint (localStorage fallback inside the composable).
	 * Returns no refs when disabled, so the `v-if="cnSupportVisible"` in
	 * the template stays false.
	 *
	 * @param {object} props Component props (reads `appId`, `supportDialog`).
	 * @return {object} `{ cnSupportVisible, cnSupportHide }` or `{}` when disabled.
	 */
	setup(props) {
		// Mount the multi-tenancy context provider so descendants can
		// reach the shared `activeOrganisationUuid` / `setActiveTenant`
		// via `useTenantContext()` (composable) or the
		// `tenantContextMixin` (Options API). The provider is mounted
		// even on single-tenant apps so consumers can opt-in later
		// without restructuring their CnAppRoot wrapper.
		const tenantContext = provideTenantContext(
			props.initialOrganisationUuid || null,
			props.initialOrganisation || null,
		)

		// Off when the host opts out (`:support-dialog="false"`) OR the manifest's
		// support block is explicitly disabled (the "Show the support note on
		// first open" toggle in Buildiq's editor). Omitting the block keeps the
		// default-on first-open behaviour.
		const manifestSupportDisabled = !!(props.manifest && props.manifest.support
			&& typeof props.manifest.support === 'object'
			&& props.manifest.support.enabled === false)
		const supportPair = (props.supportDialog === false || manifestSupportDisabled)
			? {}
			: (() => {
					const { visible, hide } = useSupportDialog(props.appId, { persistence: 'server' })
					return { cnSupportVisible: visible, cnSupportHide: hide }
				})()

		// In-app editing (ADR-041) + the raw/reactive boundary (audit item 9,
		// `manifest-markraw-reactivity`). `baseRef` is the SINGLE reactive holder
		// for the manifest — it reconciles the prop read path and the editor's
		// live source into one wrap site. It is a `shallowRef`, NOT a `ref`: a
		// plain `ref(obj)` deep-observes the whole immutable manifest graph (up to
		// ~434 KB of nested objects) at boot for a structure the renderer only
		// ever reads. `shallowRef` holds the manifest RAW — `isReactive(baseRef
		// .value) === false` — so ordinary navigation and rendering never trigger
		// per-node observer conversion. The ADR-041 editor opts the live manifest
		// into deep reactivity IN PLACE on edit-enter (see `useManifestEditor`),
		// preserving object identity so already-mounted renderers see the edits;
		// on the next manifest publish the watch below re-installs a fresh raw
		// manifest, returning the read path to non-reactive.
		const baseRef = shallowRef(props.manifest)
		const manifestEditor = useManifestEditor(baseRef, {
			persist: (delta) => (typeof props.persistManifestDelta === 'function'
				? props.persistManifestDelta(delta)
				: undefined),
		})
		watch(() => props.manifest, (m) => {
			if (!manifestEditor.editing.value) {
				baseRef.value = m
			}
		})
		// One shared install/enable action for the or-missing guard and the
		// soft-dependency banners (REQ-DIA-3 / REQ-DIA-6). `depInstalling` /
		// `depInstallError` are the composable refs, returned top-level so the
		// template auto-unwraps them; `installAndEnable` is called from the
		// `installDependency` method.
		const appInstaller = useAppInstaller()

		const { available: buildiqAvailable } = useBuildiqEditAvailability()
		// A manifest may opt OUT of the Buildiq in-app edit button by setting
		// `openbuildEditable: false` (e.g. Buildiq's own pages — an app does not
		// edit itself with itself). Default true: omitting the flag keeps the
		// button wherever the Buildiq app is enabled (ADR-041). The manifest key
		// keeps its `openbuild` spelling — it is shipped manifest data.
		const buildiqEditable = computed(() => buildiqAvailable.value && props.manifest?.openbuildEditable !== false)

		// Scoped NL Design token-set theming (scoped-theme-applier). Watches the
		// SAME editing/props branch `cnManifest`'s getter already uses, so the
		// applied theme tracks whichever manifest is currently effective —
		// including an in-app live-preview editing session (ADR-041) — with no
		// separate wiring needed for that case. `apply()` is a progressive
		// enhancement: nldesign absent/unreachable/non-conformant degrades
		// silently to default styling, never a throw (REQ-STA-1/REQ-STA-3).
		const scopedTheme = useScopedTheme()
		watch(
			() => (manifestEditor.editing.value ? manifestEditor.source.value : props.manifest)?.runtime?.theme,
			() => scopedTheme.apply(
				manifestEditor.editing.value ? manifestEditor.source.value : props.manifest,
				props.appId,
			),
			{ deep: true, immediate: true },
		)

		// The environment this instance is: the app's own setting, else the active organisation's.
		const { environment: environmentName } = useEnvironment({ environment: () => props.environment, tenant: tenantContext })

		return {
			...supportPair,
			environmentName,
			cnTenantContext: tenantContext,
			manifestEditor,
			buildiqAvailable: buildiqEditable,
			appInstaller,
			depInstalling: appInstaller.installing,
			depInstallError: appInstaller.error,
			cnScopedTheme: scopedTheme,
		}
	},

	/**
	 * Component-instance state for the capabilities guard.
	 *
	 * - `capabilitiesLoading`: `true` only when the prop says we need
	 *   to check (i.e. `requiresApps.length > 0`). Apps that opt out
	 *   via `:requires-apps="[]"` see this initialise to `false`, so
	 *   no spinner flashes and the renderer mounts on the first
	 *   render. Apps that need the guard see `true` initially; the
	 *   `mounted()` hook runs the check and flips to `false`.
	 * - `missingApps`: the list of `requiresApps` entries NOT
	 *   present in the capabilities payload. When empty, the
	 *   renderer mounts; when non-empty, the empty-state renders.
	 * - `guardError`: stores the caught error so consumers
	 *   inspecting the component instance can introspect failures.
	 *   The error path falls through to the renderer regardless.
	 */
	data() {
		const willCheck = Array.isArray(this.requiresApps) && this.requiresApps.length > 0
		return {
			// The running send of this app's offline-form queue (drainOfflineForms), or null.
			offlineDrain: null,
			// Saved views this user added to the menu (per-user preference).
			// One object for the whole session, so the provide hands out a
			// live reference: `entries` changes, the holder does not.
			savedViewMenuLoaded: false,
			savedViewMenu: {
				entries: [],
				toggle: (entry) => this.toggleSavedViewMenu(entry),
				sync: (page, views) => this.syncSavedViewMenu(page, views),
				set: (entries) => this.setSavedViewMenu(entries),
			},

			// Nextcloud's own header, present on a server-rendered page; the
			// brand block goes into it (CnBrandBar). Read once at creation so
			// the navigation never draws a block that then moves.
			headerPresent: typeof document !== 'undefined' && !!document.getElementById('header'),
			// Set when CnBrandBar finds the header gone: the navigation draws the block.
			headerMissing: false,
			// thematiq's light layout (`--thematiq-light-layout: 1` on the root) draws
			// the top bar brand on every page itself. Read once at creation, as above.
			thematiqLightLayout: thematiqDrawsTopBarBrand(),
			capabilitiesLoading: willCheck,
			missingApps: [],
			guardError: null,
			/**
			 * Reactive holder that descendants write into to mount
			 * their embedded index sidebar at NcContent level. Shared
			 * via provide(); see the `cnIndexSidebarConfig` provide
			 * docs for the contract.
			 */
			cnIndexSidebarConfig: { value: null },
			/** Whether the hoisted index sidebar has been open once (it mounts then and stays). */
			indexSidebarOpened: false,
			/**
			 * Reactive AI context. Provided to all descendants via
			 * provide('cnAiContext'). Page components overwrite fields
			 * in their created() + watch() to give the companion
			 * per-page context. The same object reference is stable
			 * across the lifetime of CnAppRoot.
			 *
			 * Shape: CnAiContext (hydra-locked TypeScript interface)
			 *   { appId, pageKind, objectUuid?, registerSlug?,
			 *     schemaSlug?, route? }
			 */
			cnAiContext: reactive({
				appId: this.appId || 'unknown',
				pageKind: 'custom',
				route: { path: (typeof window !== 'undefined' ? window.location.pathname : '') },
			}),

			/**
			 * Reactive holder for the pages editor's register/schema
			 * data sources. Provided as `cnDataSourcesState`.
			 *
			 * The object reference is STABLE for the lifetime of
			 * CnAppRoot — `refreshDataSources()` mutates its fields and
			 * never reassigns it. That is load-bearing: provide() runs
			 * once, so a value provided from a prop can never change
			 * (which is exactly why the legacy `cnDataSources` snapshot
			 * goes stale). Descendants read `.value`, mirroring how they
			 * already unwrap `cnOpenBuildAvailable` / `cnEditingBody`.
			 *
			 * `value` holds the `{ registers: [...] }` payload (seeded
			 * from the `dataSources` snapshot when one is passed), and
			 * `hasLoader` lets descendants render the pickers instead of
			 * free-text fields before the first fetch resolves.
			 */
			dataSourcesState: {
				value: this.dataSources || null,
				loading: false,
				error: null,
				hasLoader: typeof this.dataSourcesLoader === 'function',
			},

			/**
			 * Reactive `{ [register]: { [schema]: number } }` map of
			 * object-store totals — one entry per unique
			 * `(register, schema)` pair declared on a menu item with
			 * `count: "auto"`. Provided to descendants as
			 * `cnMenuCounts`; CnAppNav reads from it inside its
			 * `resolveCount()` to render `NcCounterBubble` badges.
			 *
			 * Populated by `_hydrateMenuCounts()` at mount. Wrapped in
			 * `Vue.observable` so direct property writes
			 * (`this.cnMenuCounts[register][schema] = total`) are
			 * picked up by CnAppNav's reactive render.
			 */
			cnMenuCounts: reactive({}),
			/**
			 * Reactive `{ [menuItemId]: number }` map of filtered totals, one
			 * per menu entry whose `count` is an object. Provided to
			 * descendants as `cnMenuItemCounts`. Populated by
			 * `_hydrateMenuItemCounts()` at mount.
			 */
			cnMenuItemCounts: reactive({}),
			/**
			 * Open state of the host NcAppSettingsDialog. Toggled
			 * to `true` by the provided `cnOpenUserSettings()`
			 * method (CnAppNav binds this to manifest entries with
			 * `action: "user-settings"`); the dialog flips it back
			 * via its `update:open` event.
			 */
			userSettingsOpen: false,
			/**
			 * Id of the dependency whose install/enable action is currently
			 * in flight (REQ-DIA-3 / REQ-DIA-6). Drives the per-button spinner
			 * so, with several soft-dependency banners on screen, only the
			 * clicked one shows busy. `null` when nothing is installing.
			 *
			 * @type {string|null}
			 */
			installingDepId: null,
			/**
			 * Id of the dependency whose last install/enable attempt failed —
			 * scopes the inline soft-dependency banner error to that dep even
			 * after `installingDepId` clears on settle.
			 *
			 * @type {string|null}
			 */
			erroredDepId: null,
			/**
			 * Ids of SOFT dependencies whose in-shell banner the user has
			 * dismissed (REQ-DIA-6). Seeded synchronously from `localStorage`
			 * (`cn-soft-dep-dismissed:{appId}:{depId}`) so a previously
			 * dismissed notice never flashes on mount; a fresh dismissal pushes
			 * the id here (reactive hide) and persists the key.
			 *
			 * @type {Array<string>}
			 */
			dismissedSoftDeps: (() => {
				const out = []
				try {
					const deps = Array.isArray(this.manifest?.dependencies)
						? this.manifest.dependencies
						: []
					for (const entry of deps) {
						const isObject = entry !== null && typeof entry === 'object'
						const id = isObject ? entry.id : entry
						const required = isObject ? entry.required !== false : true
						if (required || typeof id !== 'string' || id === '') {
							continue
						}
						if (window.localStorage.getItem('cn-soft-dep-dismissed:' + this.appId + ':' + id)) {
							out.push(id)
						}
					}
				} catch {
					// localStorage unavailable (private mode) — nothing dismissed.
				}
				return out
			})(),

			/**
			 * Session-only flag: the user dismissed (or finished) the non-gating
			 * setup wizard during THIS page load. The durable answer lives in
			 * `localStorage` and is read through `isSetupWizardDismissed()` —
			 * deliberately NOT seeded here, because `manifest` can still be
			 * replaced by `useAppManifest`'s async backend merge and a seed
			 * would then have been checked against a stale `setup.version`.
			 *
			 * @type {boolean}
			 */
			setupWizardDismissed: false,
			/**
			 * Whether the non-gating setup wizard overlay is currently open.
			 * Flips true once (auto-open) when only optional steps are unmet
			 * and the user hasn't already dismissed this manifest version; the
			 * user can reopen later from wherever the host surfaces it (e.g.
			 * admin settings), independent of this auto-open state.
			 *
			 * @type {boolean}
			 */
			setupWizardOpen: false,
			/** The step `?setup=<stepId>` asked the setup wizard to open on; '' for its own start. */
			setupStartStep: '',
			/**
			 * The user's last-seen walkthrough app version (ADR-043).
			 *
			 * Seeded SYNCHRONOUSLY from the per-browser localStorage mirror so
			 * nothing flashes, then overwritten by the `walkthroughConfigKey`
			 * watcher from the authoritative per-user preference addressed by
			 * `manifest.walkthrough.completionConfigKey`. `''` means the user
			 * has never completed or dismissed the tour.
			 *
			 * @type {string}
			 */
			walkthroughSeenVersionValue: readLocalWalkthroughSeenVersion(this.appId),
			/**
			 * Where the user is in an unfinished tour (`{ tourId, stepId,
			 * index, version }`), or null. Seeded from the local mirror, then
			 * replaced by the per-user `<completionConfigKey>-progress`
			 * preference. The tour resumes at this step on the next visit.
			 *
			 * @type {object|null}
			 */
			walkthroughProgressValue: readLocalWalkthroughProgress(this.appId),
			/**
			 * Whether `walkthroughSeenVersionValue` is settled. Starts `true`
			 * when the manifest declares no `completionConfigKey` (the local
			 * read above is already the final answer) and `false` when it does,
			 * so the overlay waits for the server round trip instead of
			 * auto-opening a tour the user already finished on another device.
			 *
			 * @type {boolean}
			 */
			walkthroughSeenResolved: !(this.manifest
				&& this.manifest.walkthrough
				&& this.manifest.walkthrough.completionConfigKey),

			/**
			 * Whether the setup status has finished loading at least once.
			 * Stays `true` across later refreshes.
			 *
			 * @type {boolean}
			 */
			setupStatusSettled: false,

			/**
			 * Key of the currently active modal (opened via cnOpenModal).
			 * null when no modal is open.
			 *
			 * @type {string|null}
			 */
			activeModalKey: null,
			/**
			 * Props forwarded to the active modal component.
			 *
			 * @type {object}
			 */
			activeModalProps: {},
			/**
			 * Local holder for the object-sidebar channel. Lives on
			 * this CnAppRoot instance (Vue.observable so descendant
			 * writes via inject trigger re-renders); the `provide()`
			 * block exposes it under the `objectSidebarState` key.
			 *
			 * CnDetailPage flips `active: true` + fills the object
			 * coordinates in its `syncSidebarState()`; we render the
			 * hoisted CnObjectSidebar when both `objectType` and
			 * `objectId` are non-empty AND the consumer hasn't
			 * supplied a `#sidebar` slot AND no ancestor already
			 * owns the channel.
			 */
			localObjectSidebarState: reactive({
				active: false,
				open: false,
				objectType: '',
				objectId: '',
				title: '',
				subtitle: '',
				register: '',
				schema: '',
				// The loaded object, published by CnDetailPage so the hoisted
				// sidebar's data/metadata tab widgets get it as `objectData`.
				// Pre-declared here so Vue 2 keeps it reactive.
				object: null,
				// The resolved schema OBJECT, for the `data` tab widget.
				schemaObject: null,
				hiddenTabs: [],
				tabs: undefined,
				// Host-requested active tab id (e.g. a detail-page "Linked
				// apps" row deep-linking into a specific leaf). null = let
				// the sidebar pick its own default.
				requestedTab: null,
			}),

			/**
			 * Local holder for the index-sidebar channel. Distinct
			 * reference from `localObjectSidebarState` so the
			 * `sidebarState`-first inject in CnIndexPage never
			 * leaks an `active: true` write into the object-sidebar
			 * channel.
			 */
			localIndexSidebarState: reactive({
				active: false,
				open: false,
				searchValue: '',
				activeFilters: {},
				facetData: null,
				facetableFields: [],
				facetableConfig: null,
			}),
		}
	},

	computed: {
		/**
		 * Whether the hoisted index sidebar is open now.
		 *
		 * @return {boolean}
		 */
		indexSidebarOpenNow() {
			const config = this.cnIndexSidebarConfig.value
			return Boolean(config && config.props && config.props.open)
		},

		/**
		 * Mount the hoisted index sidebar once it first opens: closed, it was
		 * a hidden panel built on every index page.
		 *
		 * @return {boolean}
		 */
		mountsIndexSidebar() {
			return Boolean(this.cnIndexSidebarConfig.value) && (this.indexSidebarOpened || this.indexSidebarOpenNow)
		},

		/**
		 * Whether the AI companion is mounted: `aiCompanion` is on and its chat
		 * backend app is installed for this user. Without the backend the
		 * companion renders nothing, so its chunk (~270 KB) is not loaded at all.
		 *
		 * @spec openspec/specs/ai-companion/spec.md#requirement-the-companion-does-not-probe-a-backend-that-is-not-installed
		 * @return {boolean}
		 */
		mountsAiCompanion() {
			return this.aiCompanion === true && isAppInstalled(this.chatAppId || DEFAULT_CHAT_APP_ID)
		},

		/**
		 * The look the app is drawn in: the `look` prop, else the manifest's
		 * root `look`, else `nextcloud`. `board` puts `cn-look-board` on the
		 * root element.
		 *
		 * @return {string} `board` or `nextcloud`.
		 */
		resolvedLook() {
			return (this.look || this.manifest?.look) === 'board' ? 'board' : 'nextcloud'
		},

		/**
		 * The brand CnBrandBar draws in the header: the `brand` prop, else the manifest's
		 * `nav.brand`, read into one shape.
		 *
		 * @return {object|null} The resolved brand, or null.
		 */
		resolvedBrandBlock() {
			return resolveBrand(this.brand || this.manifest?.nav?.brand, (text) => this.manifestTranslate(text))
		},

		/**
		 * Whether CnBrandBar draws the brand block in Nextcloud's header: the
		 * board look, a brand that can be drawn, a placement other than `nav`,
		 * and a `#header` to put it in. Without `#header` the navigation draws it.
		 *
		 * @spec openspec/changes/screens-brand-block-top-bar/specs/layout-components/spec.md#requirement-the-board-look-draws-the-brand-block-in-the-nextcloud-header
		 * @return {boolean}
		 */
		brandInHeader() {
			return this.resolvedLook === 'board'
				&& !this.thematiqLightLayout
				&& !this.headerMissing
				&& this.headerPresent
				&& !!this.resolvedBrandBlock
				&& this.resolvedBrandBlock.placement !== 'nav'
		},

		/**
		 * Whether thematiq's light layout carries the brand in the top bar in
		 * CnBrandBar's place: the board look, a brand that can be drawn and a
		 * placement other than `nav`, on a page where thematiq draws its own
		 * top bar brand. CnBrandBar then does not render and CnAppNav does not
		 * draw the block either, so the shell is the same as on every other page.
		 *
		 * @spec openspec/changes/screens-brand-block-top-bar/specs/layout-components/spec.md#requirement-under-thematiqs-light-layout-the-top-bar-brand-is-thematiqs
		 * @return {boolean}
		 */
		brandInThematiqHeader() {
			return this.resolvedLook === 'board'
				&& this.thematiqLightLayout
				&& !!this.resolvedBrandBlock
				&& this.resolvedBrandBlock.placement !== 'nav'
		},

		/**
		 * The line on the search field in Nextcloud's header: the manifest's
		 * `nav.searchPlaceholder`, translated, under the board look on a page
		 * with a header. Empty otherwise, and then the field keeps Nextcloud's line.
		 *
		 * @spec openspec/changes/archive/2026-12-05-screens-board-top-bar-search/specs/layout-components/spec.md#requirement-the-board-look-names-what-the-header-search-finds
		 * @return {string}
		 */
		headerSearchLabel() {
			const key = this.manifest?.nav?.searchPlaceholder
			if (this.resolvedLook !== 'board' || !this.headerPresent || typeof key !== 'string' || key === '') {
				return ''
			}
			return this.manifestTranslate(key)
		},

		/**
		 * The label lookup provided as `cnTranslate`: the manifest's own
		 * translations for the language first, then the host `translate`, then the
		 * text as written. It reads the live manifest (the editor's working copy
		 * while editing) and the language on every call.
		 *
		 * @return {Function} `(text, vars) => string`
		 */
		manifestTranslate() {
			return createManifestTranslate({
				getManifest: () => (this.manifestEditor ? this.manifestEditor.source.value : this.manifest),
				getLanguage: () => this.language || getLanguage(),
				translate: (text, vars) => this.translate(text, vars),
				library: (text, vars) => t('nextcloud-vue', text, vars),
				hasTranslation: (text) => appCatalogHas(this.appId, text),
			})
		},

		/**
		 * The per-user preference reader and writer for this app, built from
		 * the manifest's `personalisation` block.
		 *
		 * One group per app, shared by every descendant through the
		 * `cnUserPreferences` provide, so a list holding a row order and the
		 * preferences screen showing it are looking at the same thing.
		 *
		 * @return {object} The group from useUserPreferences.
		 * @spec openspec/specs/index-page/spec.md
		 */
		userPreferences() {
			return useUserPreferences(this.appId, {
				personalisation: this.manifest?.personalisation || {},
			})
		},

		/**
		 * The component to render as this page's sidebar.
		 *
		 * Two sources, in order:
		 *  1. `pages[].sidebarComponent` on the routed manifest page, resolved
		 *     here — see `resolvePageSidebarComponent()` for why it cannot be
		 *     resolved by the renderer that declares it.
		 *  2. The injected `cnPageSidebarComponent` holder, kept so an app that
		 *     genuinely provides one from an ANCESTOR still works.
		 *
		 * A consumer's own `#sidebar` slot content always wins over both, via
		 * Vue's standard slot mechanic.
		 *
		 * @return {import('vue').Component|null} The component, or null.
		 */
		pageSidebarComponent() {
			return this.resolvePageSidebarComponent() ?? this.cnPageSidebarComponent?.value ?? null
		},

		/**
		 * Whether the current user is an OWNER of this app — the gate for
		 * the admin-settings nav entry + dialog (admin-settings-owner-gating
		 * capability). Deliberately NOT `OC.isUserAdmin()`: a Nextcloud
		 * super-admin who is not an app owner does not see the admin
		 * surface, and an app owner who is not a super-admin does.
		 *
		 * PRIMARY signal: `manifest.runtime.user.isOwner === true`, a
		 * read-only projection the backend computes via
		 * `PermissionResolver::matchesCaller(...['owners'])` (D5) — the
		 * reliable path for the ordinary manifest-render case.
		 *
		 * FALLBACK: a non-empty intersection of the caller's groups
		 * (`openbuild.currentUserGroups` initial state) with the owner GIDs
		 * parsed from the `permissions` prop using the same `group:<gid>` /
		 * bare-GID grammar as per-item `permission` narrowing — for hosts
		 * (e.g. an OpenBuilt virtual app) that pass the app's
		 * `Application.permissions.owners` principals through `permissions`
		 * rather than (or in addition to) the backend runtime.user
		 * projection. Read via `loadState` initial-state, never DOM
		 * data-attributes (hydra initial-state gate).
		 *
		 * @return {boolean}
		 */
		isOwner() {
			const runtime = this.manifest && this.manifest.runtime
			const runtimeUser = runtime && typeof runtime.user === 'object' && runtime.user !== null
				? runtime.user
				: null
			if (runtimeUser && runtimeUser.isOwner === true) {
				return true
			}
			return this.ownerGroupsIntersect
		},

		/**
		 * Caller's Nextcloud group GIDs, published by Buildiq's
		 * `DashboardController::publishCurrentUserGroups()` initial state.
		 * Read via `loadState`, never DOM attributes. Defensive try/catch
		 * mirrors `serverAppStatuses` — hosts without the initial-state key
		 * (non-Buildiq hosts, tests) simply resolve to an empty list, so the
		 * fallback gate stays false rather than throwing.
		 *
		 * Initial state is namespaced by the PUBLISHING app's id, which moved
		 * from `openbuild` to `buildiq`, so both are tried. A miss is silent:
		 * `loadState` with a default returns the default, the gate reads
		 * false, and nothing reports a stale key. Drop `openbuild` once no
		 * supported install ships the old app id.
		 *
		 * @return {Array<string>}
		 */
		currentUserGroups() {
			try {
				const groups = loadState('buildiq', 'currentUserGroups', null)
					?? loadState('openbuild', 'currentUserGroups', [])
				return Array.isArray(groups) ? groups : []
			} catch {
				return []
			}
		},

		/**
		 * Owner GIDs parsed from the `permissions` prop using the existing
		 * per-item permission grammar (`group:<gid>` or a bare GID). Not
		 * every `permissions` entry is necessarily an owner GID (a host may
		 * also pass unrelated permission strings) — this is a best-effort
		 * parse, and only feeds the FALLBACK gate; the PRIMARY signal is
		 * `runtime.user.isOwner`.
		 *
		 * @return {Array<string>}
		 */
		ownerGidsFromPermissions() {
			if (!Array.isArray(this.permissions)) {
				return []
			}
			return this.permissions
				.filter((p) => typeof p === 'string' && p.length > 0)
				.map((p) => (p.startsWith('group:') ? p.slice('group:'.length) : p))
		},

		/**
		 * Whether `currentUserGroups` and `ownerGidsFromPermissions`
		 * intersect — the FALLBACK half of `isOwner`.
		 *
		 * @return {boolean}
		 */
		ownerGroupsIntersect() {
			const groups = this.currentUserGroups
			const owners = this.ownerGidsFromPermissions
			if (groups.length === 0 || owners.length === 0) {
				return false
			}
			return groups.some((g) => owners.includes(g))
		},

		/**
		 * Whether any page of the manifest offers saved views.
		 *
		 * @return {boolean}
		 */
		offersSavedViews() {
			const pages = this.manifest && Array.isArray(this.manifest.pages) ? this.manifest.pages : []
			return pages.some((page) => page && page.type === 'index' && pageOffersSavedViews(page.config))
		},

		/**
		 * The manifest the default `<CnAppNav>` renders — the editor's working
		 * `source` while in-app editing, else the live `manifest` prop. Passed to
		 * CnAppNav as a REACTIVE prop (not left to the provide/inject fallback):
		 * Vue 2 `inject` resolves the provided `cnManifest` getter once at the
		 * child's create time, so an async manifest update (e.g. a backend
		 * `/api/manifest` delta merged in by `useAppManifest`) never reaches the
		 * injected value. Binding the prop makes the nav update reactively.
		 * Mirrors the `cnManifest` provide getter so deep descendants stay
		 * consistent with the menu.
		 *
		 * @return {object}
		 */
		menuManifest() {
			const m = this.manifestEditor ? this.manifestEditor.source.value : this.manifest
			// Raw/reactive boundary (audit item 9). The manifest is held raw at
			// boot (CnAppRoot's shallowRef), so the default CnAppNav establishes
			// its render dependencies against a NON-reactive `menu` at first
			// render. When the in-app editor opts the manifest into reactivity on
			// edit-enter (`useManifestEditor.enter()` → `reactive()` in place),
			// CnAppNav would otherwise keep its stale dep-less render and miss live
			// menu edits. Handing it a FRESH wrapper identity while editing forces
			// one re-render that re-subscribes to the now-reactive `menu` array, so
			// menu add/label/reorder edits render live exactly as before — while
			// the spread's `menu` is the SAME reactive array, so in-place edits
			// flow through. Outside edit mode the live manifest is returned BY
			// IDENTITY (regression guard: the CnAppNav prop must === the manifest
			// prop for async backend-merge updates — see the reactive-menu tests).
			if (this.manifestEditor && this.manifestEditor.editing.value && m && typeof m === 'object') {
				return { ...m }
			}
			// An app that offers saved views ends its menu with the "My views"
			// group: the user's pinned views, or one line saying how to add one.
			// Any other app gets its live manifest by identity.
			if (m && typeof m === 'object' && Array.isArray(m.menu) && (this.savedViewMenu.entries.length > 0 || this.offersSavedViews)) {
				return { ...m, menu: withSavedViewMenu(m.menu, this.savedViewMenu.entries, { showEmpty: this.offersSavedViews }) }
			}
			return m
		},

		/**
		 * Active object-sidebar holder for the auto-mount block.
		 * Mirrors the local holder; if an ancestor already provides
		 * `objectSidebarState`, the auto-mount is suppressed by
		 * `shouldAutoMountObjectSidebar`, so this getter is only
		 * read when we own the channel.
		 *
		 * @return {object}
		 */
		effectiveObjectSidebarState() {
			return this.localObjectSidebarState
		},

		/**
		 * Which mode the auto-mounted CnObjectSidebar runs in.
		 *
		 * CnObjectSidebar treats `tabs` and `useRegistry` as mutually
		 * exclusive and warns when it gets both. This mount site passes
		 * `:tabs` unconditionally, so leaving `useRegistry` at its default
		 * `true` warned on every detail page that publishes tabs — advice no
		 * consumer could act on, since they never see this element. Published
		 * tabs mean tabs mode, which is what the sidebar picks anyway.
		 *
		 * @return {boolean}
		 */
		objectSidebarUseRegistry() {
			const tabs = this.effectiveObjectSidebarState?.tabs
			return !(Array.isArray(tabs) && tabs.length > 0)
		},

		/**
		 * Decide whether THIS CnAppRoot should render the hoisted
		 * CnObjectSidebar. False when:
		 * - the consumer fills `#sidebar` (their slot owns the rail);
		 * - an ancestor already provides `objectSidebarState`
		 *   (ancestor renders its own sidebar);
		 * - `localObjectSidebarState.active` is false (default);
		 * - `objectType` + `objectId` are both empty (defense-in-
		 *   depth against CnIndexPage's fallback writing `active:
		 *   true` into the wrong channel — see
		 *   CnAppRootObjectSidebar.spec.js for the regression).
		 *
		 * @return {boolean}
		 */
		shouldAutoMountObjectSidebar() {
			if (this.$slots && this.$slots.sidebar) {
				return false
			}
			if (this.$slots && this.$slots.sidebar) {
				return false
			}
			if (this.ancestorObjectSidebarState) {
				return false
			}
			const holder = this.localObjectSidebarState
			if (!holder || !holder.active) {
				return false
			}
			const hasObjectCoordinates = !!(holder.objectType && holder.objectId)
			return hasObjectCoordinates
		},

		/**
		 * Resolved support-dialog config — the manifest's `support` block
		 * (authored in Buildiq's "Edit support & donation" editor) overlaid
		 * by any host-supplied `supportDialog` override object, so app authors
		 * can configure the donation/support note entirely from the UI while a
		 * host can still override per-mount.
		 *
		 * @return {object}
		 */
		cnSupportConfig() {
			const fromManifest = (this.manifest && this.manifest.support && typeof this.manifest.support === 'object')
				? this.manifest.support
				: {}
			const fromProp = (this.supportDialog && typeof this.supportDialog === 'object')
				? this.supportDialog
				: {}
			return { ...fromManifest, ...fromProp }
		},

		/**
		 * App display name for the support note — host override, else the
		 * capitalised `appId` (e.g. `pipelinq` → `Pipelinq`).
		 *
		 * @return {string}
		 */
		cnSupportAppName() {
			if (this.cnSupportConfig.appName) {
				return this.cnSupportConfig.appName
			}
			return this.appId
				? this.appId.charAt(0).toUpperCase() + this.appId.slice(1)
				: ''
		},

		/**
		 * App Store listing URL — host override, else the conventional
		 * `apps.nextcloud.com/apps/{appId}`.
		 *
		 * @return {string}
		 */
		cnSupportAppStoreUrl() {
			return this.cnSupportConfig.appStoreUrl
				|| ('https://apps.nextcloud.com/apps/' + this.appId)
		},

		/**
		 * Feature-request URL — host override, else the new-issue link on
		 * the app's own forge. Derived from the SAME resolved repo and
		 * forge the actions menu uses, rather than a second hardcoded
		 * host: this spelled out `codeberg.org/Conduction/{appId}` and so
		 * kept pointing at the unmaintained mirror after the fleet moved
		 * back to GitHub, while the menu's link had already moved.
		 *
		 * @return {string}
		 */
		cnSupportFeatureRequestUrl() {
			if (this.cnSupportConfig.featureRequestUrl) {
				return this.cnSupportConfig.featureRequestUrl
			}
			const { baseUrl } = resolveForge(this.resolvedFeatureRequestForge)
			return `${baseUrl}/${this.resolvedFeatureRequestRepo}/issues/new`
		},

		/**
		 * Pass-through of any other `CnSupportDialog` props supplied in
		 * the `supportDialog` override object (donateUrl, supportUrl,
		 * conductionUrl, appsUrl, founderName/title/avatar/profile,
		 * bodyParagraphs). Lets a host re-sign the note without forking.
		 *
		 * @return {object}
		 */
		cnSupportOverrides() {
			const cfg = this.cnSupportConfig
			const passthrough = ['title', 'donateUrl', 'supportUrl', 'conductionUrl', 'appsUrl', 'founderName', 'founderTitle', 'founderAvatarUrl', 'founderProfileUrl', 'bodyParagraphs', 'buttons']
			const out = {}
			for (const key of passthrough) {
				if (cfg[key] !== undefined) {
					out[key] = cfg[key]
				}
			}
			return out
		},

		/**
		 * Whether the `CnCommandPalette` auto-mount is active — `true`, or
		 * an override object (per the `supportDialog` Boolean|Object
		 * convention above).
		 *
		 * @return {boolean}
		 */
		cnCommandPaletteVisible() {
			return this.commandPalette === true || (!!this.commandPalette && typeof this.commandPalette === 'object')
		},

		/**
		 * Prop overrides supplied via the `commandPalette` object form,
		 * spread onto `CnCommandPalette` OVER the auto-wired `manifest` /
		 * `router` / `app-id` — so an app can override e.g. `objectSearch`
		 * or `shortcut` without losing the zero-config navigation source.
		 *
		 * @return {object}
		 */
		cnCommandPaletteOverrides() {
			return (this.commandPalette && typeof this.commandPalette === 'object') ? this.commandPalette : {}
		},

		/**
		 * Per-dependency status, computed once per `appId` declared in
		 * `manifest.dependencies`. Reading the value here triggers the
		 * useAppStatus composable for each id; results are cached
		 * module-side so subsequent reads are free.
		 */
		dependencyStatuses() {
			const deps = Array.isArray(this.manifest?.dependencies)
				? this.manifest.dependencies
				: []
			// HARD/SOFT dependency model (REQ-DIA-4/REQ-DIA-5). Each manifest
			// entry is normalised to `{ id, required, name, status }`:
			//  - string        → HARD (`required: true`), name = id
			//  - { id, required?, name? } → `required` defaults to true;
			//    `required: false` marks a SOFT (optional) dependency.
			return deps
				.map((entry) => {
					const isObject = entry !== null && typeof entry === 'object'
					const id = isObject ? entry.id : entry
					if (typeof id !== 'string' || id === '') {
						return null
					}
					const required = isObject ? entry.required !== false : true
					const name = (isObject && entry.name) || id
					return { id, required, name, status: useAppStatus(id) }
				})
				.filter((entry) => entry !== null)
		},

		/**
		 * App statuses injected by the PHP boot() via IInitialStateService.
		 * Keyed by app id: { installed: bool, enabled: bool }.
		 * Falls back to {} when not injected (non-pipelinq consumers, tests).
		 */
		serverAppStatuses() {
			try {
				const statuses = loadState(this.appId, 'dependency_statuses', {})
				return statuses
			} catch {
				return {}
			}
		},

		unresolvedDependencies() {
			return this.dependencyStatuses
				.filter(({ id, status }) => {
					const server = this.serverAppStatuses[id]
					if (server !== undefined) {
						return !server.installed || !server.enabled
					}
					return !status.installed.value || !status.enabled.value
				})
				.map(({ id, required, name }) => {
					const server = this.serverAppStatuses[id]
					if (server !== undefined) {
						// Server data available: correctly distinguish the two states.
						// enabled: false → installed but disabled (→ "Enable")
						// enabled: undefined → not installed (→ "Install")
						return {
							id,
							name,
							required,
							category: server.category ?? 'featured',
							enabled: server.installed ? false : undefined,
						}
					}
					// No server data and the JS heuristic cannot tell not-installed
					// from installed-but-disabled. Default to the safe "not
					// installed" shape (enabled: undefined → "Install and enable"):
					// a genuinely-missing app must never be mislabelled "Enable".
					return { id, name, required, category: 'featured', enabled: undefined }
				})
		},

		/**
		 * Unresolved HARD dependencies — the app cannot run without these,
		 * so their presence gates the shell behind the blocking
		 * `dependency-missing` phase / `CnDependencyMissing` screen
		 * (REQ-DIA-5).
		 *
		 * @return {Array<object>} Unresolved entries with `required === true`.
		 */
		unresolvedHardDependencies() {
			return this.unresolvedDependencies.filter((dep) => dep.required)
		},

		/**
		 * Unresolved SOFT dependencies — optional integrations whose
		 * absence must NOT block the shell. Each surfaces as a dismissible
		 * in-shell `NcNoteCard` banner (REQ-DIA-6), filtered here to those
		 * not yet dismissed in `localStorage`.
		 *
		 * @return {Array<object>} Undismissed unresolved entries with
		 *   `required === false`.
		 */
		unresolvedSoftDependencies() {
			return this.unresolvedDependencies
				.filter((dep) => !dep.required)
				.filter((dep) => !this.dismissedSoftDeps.includes(dep.id))
		},

		/**
		 * The soft-dependency notices actually RENDERED in the shell. Empty
		 * unless the deprecated `softDependencyNotices` prop is switched back
		 * on — the banners now live in admin settings
		 * (`CnLeafDependencySettings`) instead of above every index page.
		 * `unresolvedSoftDependencies` itself is untouched and still exposed,
		 * so an app rendering its own surface from it keeps working.
		 *
		 * @return {Array<object>}
		 */
		visibleSoftDependencyNotices() {
			return this.softDependencyNotices ? this.unresolvedSoftDependencies : []
		},

		/**
		 * First-time-setup status for this app (ADR-042), or null when the
		 * manifest declares no `setup` block. Calls useSetupStatus inside the
		 * computed so the returned refs stay reactive (same pattern as
		 * unresolvedDependencies → useAppStatus).
		 */
		setupState() {
			if (!this.appId || !this.manifest || !this.manifest.setup || this.manifest.setup.enabled === false) {
				return null
			}
			return useSetupStatus(this.appId, this.manifest)
		},

		/**
		 * Whether a REQUIRED setup step is unmet — the app shell is gated to
		 * the setup wizard until this clears. Never gates while the status is
		 * still loading (avoids a flash before the answer is known).
		 */
		setupGating() {
			const s = this.setupState
			return !!s && s.loading.value === false && s.requiredUnmet.value.length > 0
		},

		/**
		 * Whether the setup status is still loading. `false` when the manifest
		 * declares no setup block.
		 */
		setupStatusLoading() {
			const s = this.setupState
			return !!s && s.loading.value !== false
		},

		/**
		 * Whether the setup wizard should be OFFERED (non-gating) because
		 * every required step is met but at least one ACTIONABLE optional step
		 * isn't (REQ-SETUP-NV-012). Never true while the gating phase is active —
		 * required-unmet already renders `CnSetupWizard` itself.
		 *
		 * Two independent guards keep this from being permanently true, because
		 * a step can look "unmet" for two unrelated reasons:
		 *
		 * 1. Only steps the server POSITIVELY REPORTED count. An app may declare
		 *    optional steps its SetupController never reports a status key for —
		 *    pipelinq's `demo-data` run-action is one — and such a step is
		 *    UNKNOWN, not outstanding. Auto-opening on it parked the wizard over
		 *    the app on every fresh browser profile even though
		 *    `/api/setup/status` answered `200 {completed:true}`, which read as
		 *    "the setup gate never clears" and timed out every UI e2e spec in the
		 *    consuming app.
		 *
		 *    This guard used to be a blanket short-circuit on the server's
		 *    `completed` flag — a BLUNTER instrument aimed at the same target,
		 *    which overshot. `completed` means "no REQUIRED step is
		 *    outstanding", so it is true for every correctly-configured app, and
		 *    suppressing on it hid reported-and-undone OPTIONAL steps too.
		 *    Dossiq declares a `seed` step whose controller answers
		 *    `{done: false}` — genuinely outstanding, genuinely actionable — and
		 *    the wizard offering it never opened, leaving the app with no
		 *    reachable demo-data affordance at all. `completed` is still honoured
		 *    as a NEGATIVE signal (a server saying "unfinished" is believed
		 *    outright); it just no longer overrides a step the server explicitly
		 *    reported as not done.
		 *
		 * 2. `info` and `summary` steps are excluded: the server has nothing to
		 *    persist for them, so they report `done: false` forever and would
		 *    keep this permanently true (auto-prompting fully-configured users)
		 *    even when `completed` is absent or false.
		 *
		 * Neither guard subsumes the other — (1) is about steps the server never
		 * reports, (2) about steps it can never mark done — so both are needed.
		 *
		 * 3. On-demand steps (`onDemand: true`) are excluded too: they run only
		 *    when the user asks (learniq's "Remove the example data"), so they
		 *    are never outstanding work.
		 *
		 * @return {boolean} True when an actionable optional step is genuinely outstanding.
		 */
		optionalSetupPending() {
			const s = this.setupState
			if (!s || s.loading.value !== false) {
				return false
			}
			if (s.requiredUnmet.value.length > 0) {
				return false
			}
			// When the server itself says setup is UNFINISHED, take it at its word:
			// every unmet optional step is fair game, reported or not.
			//
			// When it says setup IS complete, only steps it positively reported
			// as `{done: false}` are outstanding. An unreported step is unknown,
			// and prompting on unknown is what parked the wizard over pipelinq.
			const outstanding = s.completed.value === true
				? (s.optionalUnmetReported ? s.optionalUnmetReported.value : [])
				: s.optionalUnmet.value
			// On-demand steps (`onDemand: true`) run only when the user asks,
			// so they are never outstanding and never reason to open the wizard.
			return outstanding.some((st) => st.type !== 'info' && st.type !== 'summary' && st.onDemand !== true)
		},

		/**
		 * Ids of setup steps the server already reports done. Passed to
		 * `CnSetupWizard` so a freshly (re)mounted wizard resumes at the
		 * first actually-unmet step instead of restarting from the top —
		 * the wizard's own local state only tracks the current session.
		 *
		 * @return {Array<string>}
		 */
		setupCompletedStepIds() {
			const s = this.setupState
			return s ? s.steps.value.filter((st) => st.done).map((st) => st.id) : []
		},

		/**
		 * The manifest's `section: "integrations"` menu entries — the links
		 * that leave this app for another one, rendered in the Integrations
		 * section of the per-user settings modal rather than in the navigation
		 * (ADR-110).
		 *
		 * Applies the SAME `permission` and `visibleIf` rules CnAppNav applies
		 * to nav entries, for two reasons. Skipping `permission` would surface
		 * an admin-only link to everyone, and skipping `visibleIf.appInstalled`
		 * would list a link to an app that is not installed — a guaranteed
		 * 404 presented as a feature. That second case is the whole reason
		 * these entries are worth gating: unlike a nav entry pointing at this
		 * app's own route, a cross-app link can be dead through no fault of
		 * this app.
		 *
		 * Only clickable entries qualify: `href` is what makes a row a link,
		 * and a group with children has no meaning in a flat settings section.
		 *
		 * @return {Array<object>} Ordered, filtered integration entries.
		 */
		integrationEntries() {
			const items = (this.manifest && this.manifest.menu) || []
			return items
				.filter((item) => item.section === 'integrations')
				.filter((item) => typeof item.href === 'string' && item.href !== '')
				.filter((item) => this.passesIntegrationPermission(item))
				.filter((item) => this.passesIntegrationVisibleIf(item))
				.slice()
				.sort((a, b) => {
					const aHas = typeof a.order === 'number'
					const bHas = typeof b.order === 'number'
					if (aHas && !bHas) {
						return -1
					}
					if (!aHas && bHas) {
						return 1
					}
					if (!aHas && !bHas) {
						return 0
					}
					return a.order - b.order
				})
		},

		/**
		 * Whether the user-settings dialog offers "Run the setup wizard again":
		 * only to an admin, and only when the manifest declares enabled setup
		 * steps.
		 *
		 * @return {boolean}
		 */
		offersSetupRestart() {
			const setup = this.manifest && this.manifest.setup
			return this.isAdmin && !!setup && setup.enabled !== false
				&& Array.isArray(setup.steps) && setup.steps.length > 0
		},

		/**
		 * Whether the manifest declares an enabled walkthrough with at least one
		 * tour (ADR-043). Drives the non-gating CnWalkthrough overlay in the shell.
		 *
		 * @return {boolean} True when a walkthrough should mount.
		 */
		walkthroughEnabled() {
			const w = this.manifest && this.manifest.walkthrough
			return !!(w && w.enabled !== false && Array.isArray(w.tours) && w.tours.length > 0)
		},

		/**
		 * The per-user preference key holding the last app version whose tour the
		 * user has seen (`manifest.walkthrough.completionConfigKey`). Empty when
		 * the manifest declares none, in which case persistence stays per-browser.
		 *
		 * @return {string} The preference key, or ''.
		 */
		walkthroughConfigKey() {
			const w = this.manifest && this.manifest.walkthrough
			return (w && typeof w.completionConfigKey === 'string' && w.completionConfigKey) || ''
		},

		/**
		 * Whether the setup flow holds the walkthrough back: the setup status
		 * has not settled yet (an outstanding optional step may still open the
		 * wizard), or the non-gating setup wizard is open. The gating setup
		 * phase needs no check here, it replaces the shell (and the tour with
		 * it) outright. Apps without a `setup` block settle immediately, so
		 * this is `false` for them from the first render.
		 *
		 * @return {boolean} True while the tour must wait for setup.
		 */
		walkthroughHeldForSetup() {
			return !this.setupStatusSettled || this.setupWizardOpen
		},

		/**
		 * The user's last-seen app version for walkthrough composition. Resolved
		 * from the per-user `completionConfigKey` preference (cross-device) with
		 * the localStorage mirror as fallback; CnAppRoot writes BOTH on completion
		 * or dismissal, so a returning user is not shown the tour again.
		 *
		 * @return {string} The last-seen version, or '' for a fresh user.
		 */
		walkthroughSeenVersion() {
			return this.walkthroughSeenVersionValue
		},

		/**
		 * Cross-app / refresh resume token parsed from the URL query
		 * (`cn_resume_tour` / `cn_resume_step`), or null.
		 *
		 * @return {object|null} `{ tourId, stepId }` or null.
		 */
		walkthroughResume() {
			try {
				const p = new URLSearchParams(window.location.search)
				const tourId = p.get('cn_resume_tour')
				if (tourId) {
					return { tourId, stepId: p.get('cn_resume_step') || '' }
				}
			} catch {
				// No URL token; fall through to the remembered progress.
			}
			// An unfinished tour continues at the step the user reached,
			// unless the user paused it: then it waits for "Continue".
			const progress = this.walkthroughProgressValue
			return progress && !progress.paused ? { tourId: progress.tourId, stepId: progress.stepId } : null
		},

		/**
		 * Whether the user paused the tour (X, ESC or the dim). A paused tour
		 * stays hidden across page loads until the user picks "Continue".
		 *
		 * @spec openspec/specs/cn-walkthrough/spec.md
		 * @return {boolean} True while the saved progress is paused.
		 */
		walkthroughPaused() {
			return !!(this.walkthroughProgressValue && this.walkthroughProgressValue.paused)
		},

		/**
		 * Where an unfinished tour stands, for the settings section: "You're at
		 * step 3 of 7: Open a case" (dossiq#5345). Empty without progress or
		 * when the step is no longer in the manifest.
		 *
		 * @return {string} The line.
		 */
		walkthroughStepLine() {
			const progress = this.walkthroughProgressValue
			const tours = this.manifest && this.manifest.walkthrough && this.manifest.walkthrough.tours
			if (!progress || !Array.isArray(tours)) {
				return ''
			}
			const tour = tours.find((entry) => entry && entry.id === progress.tourId)
			const steps = tour && Array.isArray(tour.steps) ? tour.steps : []
			const index = steps.findIndex((step) => step && step.id === progress.stepId)
			if (index === -1) {
				return ''
			}
			const vars = { n: index + 1, m: steps.length }
			const title = steps[index].title ? this.translate(steps[index].title) : ''
			if (!title) {
				return translateUnescaped('nextcloud-vue', 'You\'re at step {n} of {m}', vars)
			}
			return translateUnescaped('nextcloud-vue', 'You\'re at step {n} of {m}: {title}', { ...vars, title })
		},

		phase() {
			if (this.isLoading) {
				return 'loading'
			}
			// Only unresolved HARD dependencies block the shell (REQ-DIA-5);
			// unresolved SOFT dependencies surface as a non-blocking in-shell
			// banner and let the app advance to setup/shell.
			if (this.unresolvedHardDependencies.length > 0) {
				return 'dependency-missing'
			}
			if (this.setupGating) {
				return 'setup'
			}
			return 'shell'
		},

		/**
		 * Default link surfaced by the missing-app empty-state action.
		 * Points at the OpenRegister integration page in the Nextcloud
		 * app store. Replaceable per consumer via the `#or-missing`
		 * slot.
		 */
		orStoreLink() {
			return OR_STORE_LINK
		},

		/**
		 * Whether the current user is a Nextcloud admin. Only admins can
		 * hit `settings/apps/enable`, so both dependency surfaces branch on
		 * this: admins get the in-place install/enable action, non-admins
		 * get "ask your administrator" copy (REQ-DIA-2 / REQ-DIA-3).
		 *
		 * ALSO passed to CnAppNav as `is-admin` to gate visibility of the
		 * "Admin settings" link to `/settings/admin/<appId>` (ADR-079 §3).
		 * Read from `getCurrentUser()?.isAdmin` (`@nextcloud/auth`), never
		 * the legacy `OC.isUserAdmin()` global. Presentation only — the
		 * access boundary is Nextcloud's settings framework, which refuses
		 * that page server-side for non-admins. A DIFFERENT signal from
		 * `isOwner` (which means "owns this app", not "administers this
		 * instance"); the two must not be conflated.
		 *
		 * @return {boolean}
		 */
		isAdmin() {
			try {
				return getCurrentUser()?.isAdmin === true
			} catch {
				return false
			}
		},

		/**
		 * The missing app the or-missing guard's primary install/enable
		 * action targets — the first entry of `missingApps` (typically
		 * `openregister`). Empty string when nothing is missing.
		 *
		 * @return {string}
		 */
		orMissingPrimaryApp() {
			return this.missingApps[0] || ''
		},

		/**
		 * Human-readable list of the missing apps for the guard copy.
		 *
		 * @return {string}
		 */
		missingAppsLabel() {
			return this.missingApps.join(', ')
		},

		/**
		 * Guard title — the translated `app-availability.title`, or a
		 * sensible English default when the key is untranslated (REQ-DIA-7).
		 *
		 * @return {string}
		 */
		orMissingTitle() {
			return this.availabilityCopy('app-availability.title', 'Required app not available')
		},

		/**
		 * Guard description — translated `app-availability.description` or an
		 * English default naming the missing app(s) (REQ-DIA-7).
		 *
		 * @return {string}
		 */
		orMissingDescription() {
			return this.availabilityCopy(
				'app-availability.description',
				`This app requires ${this.missingAppsLabel || 'another Nextcloud app'} to be installed and enabled.`,
			)
		},

		/**
		 * Fallback store-link label — translated `app-availability.action`
		 * or an English default (REQ-DIA-7).
		 *
		 * @return {string}
		 */
		orMissingActionLabel() {
			return this.availabilityCopy('app-availability.action', 'Open app settings')
		},

		/**
		 * Admin install button label for the or-missing guard.
		 *
		 * @return {string}
		 */
		orMissingInstallLabel() {
			return this.availabilityCopy('app-availability.install', 'Install and enable')
		},

		/**
		 * Non-admin "ask your administrator" copy for the or-missing guard
		 * (REQ-DIA-3), naming the missing app(s).
		 *
		 * @return {string}
		 */
		orMissingAskAdmin() {
			return this.availabilityCopy(
				'app-availability.ask-admin',
				`Ask your administrator to enable ${this.missingAppsLabel || 'the required app'}.`,
			)
		},

		/**
		 * Soft-dependency install-action label (app not installed).
		 *
		 * @return {string}
		 */
		softDepInstallLabel() {
			return this.availabilityCopy('app-availability.soft.install', 'Install and enable')
		},

		/**
		 * Soft-dependency enable-action label (installed but disabled).
		 *
		 * @return {string}
		 */
		softDepEnableLabel() {
			return this.availabilityCopy('app-availability.soft.enable', 'Enable')
		},

		/**
		 * Soft-dependency dismiss-action label.
		 *
		 * @return {string}
		 */
		softDepDismissLabel() {
			return this.availabilityCopy('app-availability.soft.dismiss', 'Dismiss')
		},

		/**
		 * Repo target for the built-in feature-request deep link.
		 * Provided to descendants under the `cnFeatureRequestRepo`
		 * inject key. Reads `manifest.nav.featureRequestRepo` when set;
		 * falls back to `ConductionNL/<appId>` — the convention for
		 * every Conduction app on GitHub, which is where DEFAULT_FORGE
		 * points. The fallback used the Codeberg org slug `Conduction`
		 * while the forge default was Codeberg; the forge moved back to
		 * GitHub and this did not, so every app that configures nothing
		 * — which is every app, no fleet manifest sets
		 * `nav.featureRequestRepo` — resolved to a github.com org that
		 * does not exist. Deriving it from `appId` is what keeps this
		 * right per app: no consumer hardcodes its own slug, and an app
		 * whose repo is named differently sets the manifest field.
		 * GitHub resolves repo-name casing, so a lowercase `appId`
		 * reaches a CamelCase repo. Returns empty string when no
		 * `appId` is available (defensive — should never happen since
		 * `appId` is a required prop).
		 *
		 * @return {string}
		 */
		resolvedFeatureRequestRepo() {
			const explicit = this.manifest?.nav?.featureRequestRepo
			if (typeof explicit === 'string' && explicit.length > 0) {
				return explicit
			}
			if (!this.appId) {
				return ''
			}
			return `ConductionNL/${this.appId}`
		},

		/**
		 * Forge config for the built-in feature-request deep link,
		 * provided under the `cnFeatureRequestForge` inject key. Reads
		 * `manifest.nav.forge` and merges it over the Codeberg default,
		 * so a manifest may set just `type` (e.g. back to `github`) or
		 * also `baseUrl` (self-hosted Forgejo/Gitea).
		 *
		 * @return {{type: string, baseUrl: string}}
		 */
		resolvedFeatureRequestForge() {
			const cfg = this.manifest?.nav?.forge
			return { ...DEFAULT_FORGE, ...(cfg && typeof cfg === 'object' ? cfg : {}) }
		},

		resolvedUserSettingsTitle() {
			return this.userSettingsTitle || this.libraryCopy('User settings')
		},

		/**
		 * The app's name as the reader reads it: `appDisplayName` or the
		 * manifest's `name` through the app's translate, else the name
		 * Nextcloud's app menu shows (localised), else the id with a capital.
		 * Used for the user settings dialog, the setup wizard and the
		 * credentials section; never for NcContent's `appName`, which also
		 * keys the stored list-pane width (`pane-list-size-<appName>`).
		 *
		 * @spec openspec/specs/app-root/spec.md#requirement-the-app-chrome-shows-the-apps-localised-name
		 * @return {string}
		 */
		shownAppName() {
			const given = this.appDisplayName || (this.manifest && this.manifest.name) || ''
			return appShownName(this.appId, given ? this.translate(given) : '')
		},

		/**
		 * The props of the user-settings dialog: `NcAppSettingsDialog`'s, or
		 * under the board look CnUserSettingsDialog's (title, the app's name
		 * for the note under the sections, and the Nextcloud links).
		 *
		 * @spec openspec/specs/user-settings-board-dialog/spec.md#requirement-the-user-settings-dialog-takes-the-board-look
		 * @return {object}
		 */
		userSettingsDialogProps() {
			if (this.resolvedLook !== 'board') {
				return { open: this.userSettingsOpen, showNavigation: true, name: this.resolvedUserSettingsTitle }
			}
			const props = {
				open: this.userSettingsOpen,
				title: this.resolvedUserSettingsTitle,
				appName: this.shownAppName,
			}
			if (this.userSettingsEyebrow) {
				props.eyebrow = this.translate(this.userSettingsEyebrow)
			}
			if (this.userSettingsSubtitle) {
				props.subtitle = this.translate(this.userSettingsSubtitle)
			}
			if (Array.isArray(this.userSettingsNextcloudLinks) && this.userSettingsNextcloudLinks.length > 0) {
				props.nextcloudLinks = this.userSettingsNextcloudLinks.map((link) => ({ ...link, label: this.translate(link?.label || '') }))
			}
			return props
		},

		/**
		 * Title for the admin-settings modal. Prop override, else the
		 * translated "Administration". Mirrors `resolvedUserSettingsTitle`.
		 *
		 * @return {string}
		 */
		resolvedAdminSettingsTitle() {
			return this.adminSettingsTitle || this.translate('Administration')
		},

		/**
		 * Section heading for the walkthrough-replay block in user settings.
		 *
		 * @return {string}
		 */
		restartWalkthroughSectionName() {
			return this.libraryCopy('Walkthrough')
		},

		/**
		 * Explanatory line above the restart-walkthrough button.
		 *
		 * @return {string}
		 */
		restartWalkthroughHint() {
			return this.libraryCopy('Take the guided tour of this app again.')
		},

		/**
		 * Label for the restart-walkthrough button in user settings.
		 *
		 * @return {string}
		 */
		restartWalkthroughLabel() {
			return this.libraryCopy('Restart walkthrough')
		},

		/**
		 * Label for continuing an unfinished tour at the remembered step.
		 *
		 * @return {string}
		 */
		continueWalkthroughLabel() {
			return t('nextcloud-vue', 'Continue where you left off')
		},

		/**
		 * Label for restarting an unfinished tour from the first step.
		 *
		 * @return {string}
		 */
		startOverWalkthroughLabel() {
			return t('nextcloud-vue', 'Start over')
		},

		/**
		 * Resolve the active modal's Vue component from the registry.
		 * Returns null when no modal is open or the key no longer resolves.
		 *
		 * @return {object|null}
		 */
		activeModalComponent() {
			if (!this.activeModalKey) {
				return null
			}
			const entry = resolveModalEntry(this.registry, this.activeModalKey)
			return (entry && entry.component) ? entry.component : null
		},

		/**
		 * Listeners for the open registry modal: it closes on `close` and
		 * `update:open`, and an entry with `navigateOn` also closes it and
		 * opens that page when the named event arrives.
		 *
		 * @return {object}
		 */
		activeModalListeners() {
			const close = () => {
				this.activeModalKey = null
			}
			const listeners = { close, 'update:open': close }
			const entry = this.activeModalKey ? resolveModalEntry(this.registry, this.activeModalKey) : null
			const navigateOn = entry && entry.navigateOn
			if (navigateOn && typeof navigateOn.event === 'string' && navigateOn.event !== '') {
				listeners[navigateOn.event] = (payload) => {
					close()
					const target = resolveModalNavigateTarget(navigateOn, payload)
					if (target && this.$router && typeof this.$router.push === 'function') {
						this.$router.push(target)
					}
				}
			}
			const refreshOn = entry && entry.refreshOn
			if (typeof refreshOn === 'string' && refreshOn !== '') {
				// `refreshOn`: the modal's event that means it saved, so the page's
				// list and widgets reload (cn:page:refresh) and the modal closes.
				// On the same event as navigateOn, both happen.
				const navigate = listeners[refreshOn]
				listeners[refreshOn] = (payload) => {
					emitBusEvent('cn:page:refresh', { reason: 'modal-saved', modal: this.activeModalKey })
					if (typeof navigate === 'function') {
						navigate(payload)
					} else {
						close()
					}
				}
			}
			return listeners
		},
	},

	watch: {
		indexSidebarOpenNow(open) {
			if (open) {
				this.indexSidebarOpened = true
			}
		},

		// The manifest's runtime block can arrive after the first render (the backend merge).
		'manifest.runtime.features': function() {
			this.syncFeatureFlags()
		},

		/**
		 * Switch the board-look rules on before the first render in the board look.
		 *
		 * @spec openspec/specs/library-stylesheet/spec.md#requirement-the-board-look-rules-are-active-only-where-the-board-look-is-used
		 */
		resolvedLook: {
			immediate: true,
			handler(value) {
				if (value === 'board') {
					enableBoardLookStyle()
				}
			},
		},

		// Only an app with a page that offers saved views reads the list,
		// once, when such a page first appears in the manifest.
		offersSavedViews: {
			immediate: true,
			handler(offers) {
				if (offers && !this.savedViewMenuLoaded) {
					this.savedViewMenuLoaded = true
					this.loadSavedViewMenu()
				}
			},
		},

		/**
		 * Close a registry modal when the route changes.
		 *
		 * `cnOpenModal` sets `activeModalKey` and only the modal's own `close`
		 * clears it, so navigating away left the dialog mounted over the new
		 * page — open "New lead" on a dashboard, click through to another page,
		 * and the dialog follows you there, still covering the content.
		 * A query-only change on the same page is not navigating away: an
		 * index page opens its create modal on `?action=create` and then drops
		 * that parameter, which closed the modal it had just opened.
		 *
		 * @param {object} to The new route.
		 * @param {object} from The previous route.
		 */
		$route(to, from) {
			if (to && from && to.path === from.path) {
				return
			}
			this.activeModalKey = null
		},

		/**
		 * Open the setup wizard again when the address asks for it
		 * (`?setup=open`), also after it was finished or dismissed, so a menu
		 * entry or a link can offer "set up again". `?setup=<stepId>` opens it
		 * at that step. Ignored for an app without setup steps.
		 *
		 * @spec openspec/specs/setup-wizard/spec.md#requirement-the-address-can-open-the-setup-wizard
		 * @spec openspec/specs/setup-wizard/spec.md#requirement-the-address-can-open-the-setup-wizard-at-a-step
		 */
		'$route.query.setup': {
			immediate: true,
			/**
			 * @param {string|undefined} value The `setup` query value.
			 * @spec openspec/specs/setup-wizard/spec.md#requirement-the-address-can-open-the-setup-wizard
			 */
			handler(value) {
				const setup = this.manifest && this.manifest.setup
				if (!setup || setup.enabled === false || !Array.isArray(setup.steps) || setup.steps.length === 0) {
					return
				}
				if (value === 'open') {
					this.setupStartStep = ''
					this.setupWizardOpen = true
				} else if (typeof value === 'string' && setup.steps.some((step) => step && step.id === value)) {
					// `?setup=<stepId>` opens the wizard at that step.
					this.setupStartStep = value
					this.setupWizardOpen = true
				}
			},
		},

		/**
		 * Auto-open the non-gating setup wizard once optional-unmet becomes
		 * true, unless the user already dismissed this manifest version.
		 * `immediate: true` so a fresh mount that's already optional-unmet
		 * opens it without waiting for a later reactive change.
		 */
		optionalSetupPending: {
			immediate: true,
			handler(pending) {
				if (pending && !this.isSetupWizardDismissed()) {
					this.setupWizardOpen = true
				}
			},
		},

		/**
		 * Resolve the per-user walkthrough completion preference whenever the
		 * declared `completionConfigKey` appears or changes (ADR-043).
		 * `immediate: true` covers the common static-manifest case; the watch
		 * also covers a manifest that arrives asynchronously, where a
		 * mount-time-only read would have found no key and let the tour open
		 * for a user who already finished it.
		 */
		walkthroughConfigKey: {
			immediate: true,
			handler(key) {
				if (!key) {
					this.walkthroughSeenResolved = true
					return
				}
				this.walkthroughSeenResolved = false
				this.resolveWalkthroughSeenVersion()
			},
		},

		diagnostics() {
			this.syncDiagnostics()
		},

		'$route.name': function() {
			clearReportedDiagnostics()
			this.syncPageCredential()
		},

		'$route.params.token': function() {
			this.syncPageCredential()
		},

		setupStatusLoading: {
			immediate: true,
			handler(loading) {
				if (!loading) {
					this.setupStatusSettled = true
				}
			},
		},
	},

	created() {
		this.installNavigationGuard()
		this.installPageCredentialInterceptor()
		this.syncPageCredential()
		this.syncDiagnostics()
		// Feature toggles: the manifest's declarations and the server's merged map (initial state `features`).
		this.syncFeatureFlags()
	},

	/** @spec openspec/specs/issue-report-dialog/spec.md#requirement-the-bug-report-can-carry-recent-errors-and-logs */
	mounted() {
		// Keep the page's last uncaught errors, which a bug report can include.
		installBrowserErrorCapture()
		// Nested modals: without this every `.modal-mask` in the app shares one
		// z-index, so two open dialogs tie and the painting order falls back to
		// DOM order between two nodes teleported to <body> — clicks aimed at the
		// top dialog get swallowed by the one underneath. Installed on the app
		// root (not per dialog) because the colliding dialogs are not all ours:
		// the consuming app's own NcDialogs need the same layering, and
		// @nextcloud/vue exposes no z-index prop. Reference-counted, so the
		// nested CnAppRoot in Buildiq's BuilderHost is safe.
		installModalStack()

		// `?cn_edit=1` (the buildiq square on the app's admin page) opens the
		// app in edit mode, once Buildiq reports itself available.
		this.$watch(() => this.buildiqAvailable, (available) => this.enterEditFromUrl(available), { immediate: true })

		// Guard against silently losing unsaved in-app edits. The manifest
		// editor stays `dirty` for the whole Save (the persist PUT can take a
		// few seconds), so a refresh mid-save would drop the edit before the
		// write lands; this warns the user while there are unsaved/in-flight
		// changes. Registered before the early-return so it always installs.
		window.addEventListener('beforeunload', this.onBeforeUnload)
		window.addEventListener(OBJECTS_CHANGED_EVENT, this.onObjectsChanged)

		// manifest-offline-block D7: an app with offline forms sends what they
		// queued, on mount while online and each time the connection returns.
		window.addEventListener('online', this.drainOfflineForms)
		this.drainOfflineForms()

		// Opt-out fast-path: empty `requiresApps` already initialised
		// `capabilitiesLoading` to `false` in data(); skip the check.
		if (!Array.isArray(this.requiresApps) || this.requiresApps.length === 0) {
			this._validateRegistry()
			this._warnCustomComponentsDeprecation()
			this._hydrateMenuCounts()
			this._hydrateMenuItemCounts()
			return
		}

		try {
			// Use useAppStatus which checks OC.appswebroots first — Nextcloud
			// populates that map for every enabled app regardless of which
			// folder it lives in (apps/, custom-apps/, custom_apps/). Falling
			// back to getCapabilities() alone misses apps that do not register
			// an ICapability (OpenRegister being the primary example).
			this.missingApps = this.requiresApps.filter((id) => {
				const { installed } = useAppStatus(id)
				return !installed.value
			})
		} catch (err) {
			// eslint-disable-next-line no-console
			console.warn(
				'[CnAppRoot] Failed to check app availability for the app-availability guard:',
				err,
			)
			this.guardError = err
			this.missingApps = []
		} finally {
			this.capabilitiesLoading = false
		}

		this._validateRegistry()
		this._warnCustomComponentsDeprecation()
		this._hydrateMenuCounts()
		this._hydrateMenuItemCounts()
	},

	beforeUnmount() {
		if (this.removeNavigationGuard) {
			this.removeNavigationGuard()
			this.removeNavigationGuard = null
		}
		if (this.pageCredentialInterceptor !== undefined && this.pageCredentialInterceptor !== null) {
			axios.interceptors?.request?.eject?.(this.pageCredentialInterceptor)
			this.pageCredentialInterceptor = null
		}
		if (this.pageCredentialErrorInterceptor !== undefined && this.pageCredentialErrorInterceptor !== null) {
			axios.interceptors?.response?.eject?.(this.pageCredentialErrorInterceptor)
			this.pageCredentialErrorInterceptor = null
		}
		setPageCredential('')
		if (this.removeDiagnostics) {
			this.removeDiagnostics()
			this.removeDiagnostics = null
		}
		window.removeEventListener('beforeunload', this.onBeforeUnload)
		window.removeEventListener(OBJECTS_CHANGED_EVENT, this.onObjectsChanged)
		window.removeEventListener('online', this.drainOfflineForms)
		this.cnScopedTheme.teardown(this.appId)
		// Scope the side effect to the shell's lifetime. Layers already written
		// stay on screen (see `uninstallModalStack`), so a dialog outliving the
		// shell does not lose its stacking.
		uninstallModalStack()
	},

	methods: {
		/**
		 * An integration link's URL: an instance path through generateUrl(), so
		 * it works without pretty URLs; anything unresolvable as written (dossiq#5364).
		 *
		 * @param {string} href The manifest href.
		 * @return {string}
		 */
		integrationHref(href) {
			return resolveManifestHref(href) || href
		},

		/**
		 * Whether the shell's panels cover the whole content area, so the
		 * backdrop blur NcContent puts behind them cannot show: the board look
		 * (it paints CnAppNav opaque), the shell phase, and the library's own
		 * navigation or none. Chromium blurs a covered backdrop anyway, which
		 * costs a software compositor 110-195 ms per frame. A method, not a
		 * computed: `$slots` is not reactive.
		 *
		 * @spec openspec/specs/app-root/spec.md#requirement-a-board-look-shell-draws-no-backdrop-blur-it-cannot-show
		 * @return {boolean} True when the root may drop the blur.
		 */
		isOpaqueShell() {
			return this.resolvedLook === 'board'
				&& !this.capabilitiesLoading
				&& this.missingApps.length === 0
				&& this.phase === 'shell'
				&& (this.isMenuHidden() || !this.$slots.menu)
		},

		/**
		 * Whether a default-look shell blurs its navigation only: NcContent
		 * blurs the whole content area, but only the see-through CnAppNav
		 * shows it (NcAppContent and the sidebars are opaque). Same picture,
		 * about a third of the software compositor's per-frame cost. A
		 * `#menu` override keeps NcContent's blur.
		 *
		 * @spec openspec/changes/default-look-nav-blur/specs/app-root/spec.md
		 * @return {boolean} True when the blur moves to the navigation.
		 */
		isNavBlurShell() {
			return this.resolvedLook !== 'board'
				&& !this.capabilitiesLoading
				&& this.missingApps.length === 0
				&& this.phase === 'shell'
				&& !this.isMenuHidden()
				&& !this.$slots.menu
		},

		/**
		 * Feature toggles: the manifest's declarations and the server's merged
		 * map, from initial state `features` or else the manifest's
		 * `runtime.features` (OpenRegister's manifest endpoint adds it).
		 */
		syncFeatureFlags() {
			const runtime = this.manifest && this.manifest.runtime && this.manifest.runtime.features
			setFeatureFlags({
				declarations: this.manifest && this.manifest.features,
				values: readFeatureState(this.appId) ?? (runtime && typeof runtime === 'object' ? runtime : null),
			})
		},

		/**
		 * Enter edit mode when the URL asks for it (`cn_edit=1`) and Buildiq
		 * is available, then drop the parameter so a reload stays out of it.
		 *
		 * @param {boolean} available Whether Buildiq editing is available.
		 * @return {void}
		 * @spec openspec/specs/admin-buildiq-square/spec.md#requirement-the-app-opens-in-edit-mode-from-the-admin-square
		 */
		enterEditFromUrl(available) {
			if (!available || !this.manifestEditor || typeof window === 'undefined') {
				return
			}
			const url = new URL(window.location.href)
			if (url.searchParams.get('cn_edit') !== '1') {
				return
			}
			url.searchParams.delete('cn_edit')
			window.history.replaceState(window.history.state, '', url.toString())
			if (!this.manifestEditor.editing.value) {
				this.manifestEditor.enter()
			}
		},

		/**
		 * Read the saved views this user added to the menu.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/changes/archive/2026-12-05-saved-views-manage-and-defaults/tasks.md#task-7
		 */
		async loadSavedViewMenu() {
			const read = this.userPreferences && this.userPreferences.read
			if (typeof read !== 'function') {
				return
			}
			try {
				this.savedViewMenu.entries = normalizeSavedViewMenu(await read(SAVED_VIEW_MENU_KEY, []))
			} catch {
				// No menu entries; the views themselves are unaffected.
				return
			}
			this._hydrateSavedViewMenuCounts()
		},

		/**
		 * Add a saved view to the menu, or remove it, and store the list.
		 *
		 * @param {{id: string, page: string, name: string, badge?: object}} entry The view.
		 * @return {Promise<void>}
		 * @spec openspec/changes/archive/2026-12-05-saved-views-manage-and-defaults/tasks.md#task-7
		 */
		async toggleSavedViewMenu(entry) {
			this.savedViewMenu.entries = toggleSavedViewMenuEntry(this.savedViewMenu.entries, entry)
			this._hydrateSavedViewMenuCounts()
			await this.writeSavedViewMenu()
		},

		/**
		 * Bring one page's menu entries in line with the views it lists, and
		 * store the list only when that changed something.
		 *
		 * @param {string} page The page's route name.
		 * @param {Array<object>} views The views the page lists.
		 * @return {Promise<void>}
		 * @spec openspec/changes/archive/2026-12-05-saved-views-manage-and-defaults/tasks.md#task-7
		 */
		async syncSavedViewMenu(page, views) {
			const next = syncSavedViewMenu(this.savedViewMenu.entries, page, views)
			if (JSON.stringify(next) === JSON.stringify(this.savedViewMenu.entries)) {
				return
			}
			this.savedViewMenu.entries = next
			this._hydrateSavedViewMenuCounts()
			await this.writeSavedViewMenu()
		},

		/**
		 * Replace the list (reordered, entries removed or added) and store it.
		 *
		 * @param {Array<object>} entries The new list, in menu order.
		 * @return {Promise<void>}
		 * @spec openspec/specs/saved-view-menu-settings/spec.md#requirement-a-user-orders-and-picks-the-views-in-their-menu
		 */
		async setSavedViewMenu(entries) {
			this.savedViewMenu.entries = normalizeSavedViewMenu(entries)
			this._hydrateSavedViewMenuCounts()
			await this.writeSavedViewMenu()
		},

		/** @return {Promise<void>} Store the list in the user's preferences. */
		async writeSavedViewMenu() {
			const write = this.userPreferences && this.userPreferences.write
			if (typeof write === 'function') {
				await write(SAVED_VIEW_MENU_KEY, this.savedViewMenu.entries)
			}
		},

		/** Listen for the host's `diagnostics` function while it is set; adds this root's page id. */
		syncDiagnostics() {
			if (this.removeDiagnostics) {
				this.removeDiagnostics()
				this.removeDiagnostics = null
			}
			if (typeof this.diagnostics === 'function') {
				this.removeDiagnostics = addDiagnosticsListener((report) => {
					const name = this.$route ? this.$route.name : null
					this.diagnostics({ ...report, pageId: name === undefined || name === null ? null : String(name) })
				})
			}
		},

		/**
		 * Permission gate for an Integrations entry — deliberately identical
		 * to `CnAppNav.passesPermission`, including the "no permissions prop
		 * means do not filter" escape. The two surfaces read the same
		 * `menu[]` array, so a rule that held in the nav and not here would
		 * mean an entry's visibility changed purely by being relocated.
		 *
		 * @param {object} item The menu entry.
		 * @return {boolean} True when the entry may render.
		 */
		passesIntegrationPermission(item) {
			if (!item.permission) {
				return true
			}
			if (!this.permissions || this.permissions.length === 0) {
				return true
			}
			return this.permissions.includes(item.permission)
		},

		/**
		 * `visibleIf` gate for an Integrations entry, mirroring
		 * `CnAppNav.passesVisibleIf`. `appInstalled` matters more here than
		 * anywhere else in the manifest: it is what stops the section
		 * advertising a link into an app the instance does not have.
		 *
		 * @param {object} item The menu entry.
		 * @return {boolean} True when the entry may render.
		 */
		passesIntegrationVisibleIf(item) {
			const condition = item.visibleIf
			if (!condition || typeof condition !== 'object') {
				return true
			}
			if (condition.appInstalled && !isAppInstalled(condition.appInstalled)) {
				return false
			}
			const runtime = (this.manifest && this.manifest.runtime) || null
			return passesContextPredicates(condition, runtime)
		},

		/**
		 * Re-fetch the pages editor's register/schema data sources via the
		 * `dataSourcesLoader` prop. Provided to descendants as
		 * `cnRefreshDataSources`; the pages-editor modals call it on open.
		 *
		 * Mutates `dataSourcesState` in place (never reassigns it — see the
		 * stable-identity contract in `data()`). A refresh already in flight
		 * is reused rather than duplicated, so two modals opening at once
		 * issue one fetch. The previous list stays in `value` while a refresh
		 * runs and survives a failure, so the user can keep editing against
		 * the last known-good data instead of an empty dropdown.
		 *
		 * @return {Promise<void>} Resolves when the refresh settles. Never rejects.
		 */
		async refreshDataSources() {
			if (typeof this.dataSourcesLoader !== 'function') {
				return
			}
			if (this._dataSourcesInFlight) {
				return this._dataSourcesInFlight
			}

			this.dataSourcesState.loading = true
			this.dataSourcesState.error = null

			// Wrapped so a loader that throws synchronously is handled
			// identically to one that returns a rejecting promise.
			this._dataSourcesInFlight = (async () => {
				try {
					const next = await this.dataSourcesLoader()
					this.dataSourcesState.value = next || { registers: [] }
				} catch (e) {
					this.dataSourcesState.error = e
					// Keep the last good `value` — a failed refresh must not
					// blank a list the user is mid-edit against.
				} finally {
					this.dataSourcesState.loading = false
					this._dataSourcesInFlight = null
				}
			})()

			return this._dataSourcesInFlight
		},

		/**
		 * Resolve a custom `adminSettings` entry's `component` key against
		 * the same registries `CnBodySections.resolveSectionComponent` /
		 * `CnPageRenderer.resolveCustomComponent` use for slot components:
		 * the v2 `registry` prop (any kind exposing a `.component`) wins,
		 * falling back to the legacy `customComponents` map. Returns `null`
		 * (renders nothing) when neither has the key registered.
		 *
		 * @param {string} key The entry's `component` registry key.
		 * @return {import('vue').Component|null}
		 */
		/**
		 * Resolve the routed manifest page's `sidebarComponent`.
		 *
		 * Resolved HERE rather than received from `CnPageRenderer`, which is
		 * why the manifest key works at all. The renderer *provides*
		 * `cnPageSidebarComponent` and this component *injects* it — but the
		 * renderer is our descendant, and provide/inject only flows downward,
		 * so that value could never reach this slot. `pages[].sidebarComponent`
		 * was dead config for every app that tried it (#528).
		 *
		 * The route name is the page id (the same match `_hydrateMenuCounts`
		 * uses), and the component name resolves through the same registries
		 * every other slot component uses.
		 *
		 * @return {import('vue').Component|null} The sidebar component, or null.
		 */
		resolvePageSidebarComponent() {
			const page = this.routedManifestPage()
			if (!page || typeof page.sidebarComponent !== 'string' || page.sidebarComponent === '') {
				return null
			}

			// `sidebar.show: false` suppresses the rail entirely, so a page
			// declaring both is contradictory; visibility wins, matching what
			// CnPageRenderer already warns about.
			if (page?.sidebar?.show === false) {
				return null
			}

			// In the board look a flow page is CnFlowBoard, which carries the
			// flow's controls behind its own side panel button.
			const pageLook = page.config?.look === 'board' || page.config?.look === 'nextcloud' ? page.config.look : this.resolvedLook
			if (pageLook === 'board' && defaultPageSidebars[page.type]) {
				return null
			}

			return this.resolveAdminSettingsComponent(page.sidebarComponent)
		},

		/**
		 * The manifest page the current route names (the route name is the page id), or null.
		 *
		 * @return {object|null} The routed page.
		 */
		routedManifestPage() {
			const routeName = this.$route?.name
			if (!routeName) {
				return null
			}
			return (this.manifest?.pages ?? []).find((p) => p?.id === routeName) ?? null
		},

		/**
		 * Whether the routed page owns the whole window: `chrome: "none"`, or a
		 * `public` page, which an anonymous visitor opens and so gets no app
		 * navigation, sidebar or companion. The shell decides; pages never branch on the host.
		 *
		 * @spec openspec/changes/public-and-chromeless-pages/specs/app-root/spec.md
		 * @return {boolean} True when the shell draws no app chrome for this page.
		 */
		isChromelessPage() {
			const page = this.routedManifestPage()
			return page !== null && (page.chrome === 'none' || page.public === true)
		},

		/**
		 * Hand the routed public page's `:token` to the transport as its bearer
		 * credential, and clear it on every other page. Widgets never read the token.
		 *
		 * @spec openspec/changes/public-and-chromeless-pages/specs/app-root/spec.md
		 * @return {void}
		 */
		syncPageCredential() {
			const page = this.routedManifestPage()
			const token = page?.public === true ? this.$route?.params?.token : ''
			setPageCredential(typeof token === 'string' ? token : '')
		},

		/**
		 * Add the routed public page's token as the bearer credential to every
		 * request through `@nextcloud/axios`, which the endpoint sources and
		 * actions use; nothing is added on any other page.
		 *
		 * @spec openspec/changes/public-and-chromeless-pages/specs/app-root/spec.md
		 * @return {void}
		 */
		installPageCredentialInterceptor() {
			if (typeof axios?.interceptors?.request?.use !== 'function') {
				return
			}
			this.pageCredentialInterceptor = axios.interceptors.request.use((config) => {
				const token = currentPageCredential()
				// Only to this origin: a widget that calls another host never gets the token.
				if (token !== '' && isSameOriginRequest(config.url, config.baseURL)) {
					config.headers = { ...(config.headers || {}), Authorization: `Bearer ${token}` }
				}
				return config
			})
			// A failed request's error carries its config into every log line that
			// prints it; the token leaves it once the request is done.
			if (typeof axios.interceptors.response?.use === 'function') {
				this.pageCredentialErrorInterceptor = axios.interceptors.response.use((response) => response, (error) => {
					const token = currentPageCredential()
					const headers = error?.config?.headers
					if (token !== '' && headers && typeof headers.Authorization === 'string' && headers.Authorization.includes(token)) {
						headers.Authorization = 'Bearer [redacted]'
					}
					return Promise.reject(error)
				})
			}
		},

		/**
		 * The handle a guarded page holds and releases navigation with; made once per root.
		 *
		 * @return {{hold: () => void, release: () => void, isHeld: () => boolean}} The handle.
		 */
		ensureNavigationGuard() {
			if (!this.navigationGuardHandle) {
				let held = false
				this.navigationGuardHandle = {
					hold: () => { held = true },
					release: () => { held = false },
					isHeld: () => held,
				}
			}
			return this.navigationGuardHandle
		},

		/**
		 * Keep the router on a page declaring `guard: true` while the page holds
		 * navigation through the injected `cnNavigationGuard` (`hold()` /
		 * `release()`); a page without the declaration can never block the router.
		 *
		 * @spec openspec/changes/public-and-chromeless-pages/specs/app-root/spec.md
		 * @return {void}
		 */
		installNavigationGuard() {
			const guard = this.ensureNavigationGuard()
			if (!this.$router || typeof this.$router.beforeEach !== 'function') {
				return
			}
			this.removeNavigationGuard = this.$router.beforeEach((to, from) => {
				const page = (this.manifest?.pages ?? []).find((p) => p?.id === from?.name)
				if (page?.guard === true && guard.isHeld() && to?.name !== from?.name) {
					return false
				}
				return true
			})
		},

		/**
		 * Whether the app navigation is left out: the `hideMenu` prop, or a chromeless page.
		 *
		 * @return {boolean} True when no navigation renders.
		 */
		isMenuHidden() {
			return this.hideMenu || this.isChromelessPage()
		},

		resolveAdminSettingsComponent(key) {
			if (typeof key !== 'string' || key === '') {
				return null
			}
			const reg = (this.registry && this.registry[key]) || null
			if (reg && reg.component) {
				return reg.component
			}
			const legacy = this.customComponents && this.customComponents[key]
			return legacy || null
		},

		/**
		 * The keys of the user-settings sections to draw, in order. A method
		 * rather than a computed, because which slots an app fills is read
		 * from `$slots`, which a computed does not track.
		 *
		 * @return {Array<string>} Keys out of `USER_SETTINGS_SECTIONS`.
		 * @spec openspec/specs/user-settings-sections/spec.md#requirement-the-user-settings-dialog-keeps-its-default-sections-next-to-the-apps-own
		 */
		userSettingsSectionOrder() {
			const replaces = Boolean(this.$slots['user-settings'])
			const adds = Boolean(this.$slots['user-settings-sections'])
			let order
			if (Array.isArray(this.userSettingsSections)) {
				order = [...new Set(this.userSettingsSections.filter((key) => USER_SETTINGS_SECTIONS.includes(key)))]
			} else if (replaces) {
				// `setup` draws only for an admin of an app with setup steps.
				order = ['app', 'setup', 'integrations']
			} else {
				order = [...USER_SETTINGS_SECTIONS]
			}
			if ((replaces || adds) && !order.includes('app')) {
				order.unshift('app')
			}
			return order
		},

		/**
		 * Copy for a part of the user settings dialog the library draws itself
		 * (its title, the credentials and walkthrough sections). The library's
		 * own catalogue answers first, because the app's catalogue may give
		 * the same English word another meaning: learniq translates
		 * "Credentials" as "Diploma's" for its own records, and the dialog
		 * showed that above the vault pane. Only when the library has no
		 * translation in the user's language does the host `translate` get a
		 * turn, then the text as written.
		 *
		 * @param {string} key The English source string.
		 * @return {string} The translated copy.
		 * @spec openspec/specs/dutch-user-settings-dialog/spec.md#requirement-the-user-settings-dialog-reads-dutch-for-a-dutch-reader
		 */
		libraryCopy(key) {
			const own = t('nextcloud-vue', key)
			if (typeof own === 'string' && own !== '' && own !== key) {
				return own
			}
			const host = this.translate(key)
			return typeof host === 'string' && host !== '' ? host : key
		},

		/**
		 * Return the translated copy for `key`, or `fallback` when the
		 * `translate` prop leaves the key unchanged (its default is the
		 * identity function and no consumer app defines the
		 * `app-availability.*` keys). Keeps real l10n working for apps that
		 * DO supply the strings while guaranteeing English prose otherwise
		 * (REQ-DIA-7).
		 *
		 * @param {string} key The i18n key.
		 * @param {string} fallback The English default.
		 * @return {string}
		 */
		availabilityCopy(key, fallback) {
			const translated = this.translate(key)
			return (translated === undefined || translated === null || translated === key)
				? fallback
				: translated
		},

		/**
		 * Install-and-enable (or enable) a missing dependency via the shared
		 * `useAppInstaller` (REQ-DIA-3 / REQ-DIA-6). Marks the dependency
		 * busy for the per-button spinner, reloads on success (a freshly
		 * installed app's assets only exist after a full load), and on
		 * failure leaves `depInstallError` set so the store link stays as a
		 * fallback.
		 *
		 * @param {string} id The Nextcloud app id to install/enable.
		 * @return {Promise<void>}
		 */
		async installDependency(id) {
			if (!id) {
				return
			}
			this.installingDepId = id
			this.erroredDepId = null
			try {
				await this.appInstaller.installAndEnable(id)
				window.location.reload()
			} catch {
				// Error is surfaced inline via `depInstallError`; the store
				// link remains available as a manual fallback. A cancelled
				// password confirmation also lands here (no error text).
				this.erroredDepId = id
			} finally {
				this.installingDepId = null
			}
		},

		/**
		 * Dismiss a soft-dependency banner (REQ-DIA-6). Persists the
		 * dismissal under `cn-soft-dep-dismissed:{appId}:{depId}` and hides
		 * the banner reactively. Independent per dependency.
		 *
		 * @param {string} id The soft dependency's app id.
		 * @return {void}
		 */
		dismissSoftDep(id) {
			try {
				window.localStorage.setItem('cn-soft-dep-dismissed:' + this.appId + ':' + id, '1')
			} catch {
				// Best-effort persistence (private mode / no storage).
			}
			if (!this.dismissedSoftDeps.includes(id)) {
				this.dismissedSoftDeps.push(id)
			}
		},

		/**
		 * Heading for a soft-dependency banner.
		 *
		 * @param {object} dep The normalised dependency `{ id, name, ... }`.
		 * @return {string}
		 */
		softDepHeading(dep) {
			return this.availabilityCopy('app-availability.soft.heading', `Optional: ${dep.name}`)
		},

		/**
		 * Body text for a soft-dependency banner.
		 *
		 * @param {object} dep The normalised dependency `{ id, name, ... }`.
		 * @return {string}
		 */
		softDepText(dep) {
			return this.availabilityCopy(
				'app-availability.soft.description',
				`${dep.name} unlocks optional features in this app but is not installed or enabled.`,
			)
		},

		/**
		 * Non-admin "ask your administrator" copy for a soft-dependency
		 * banner.
		 *
		 * @param {object} dep The normalised dependency `{ id, name, ... }`.
		 * @return {string}
		 */
		softDepAskAdmin(dep) {
			return this.availabilityCopy('app-availability.soft.ask-admin', `Ask your administrator to enable ${dep.name}.`)
		},

		/**
		 * Warn before unload when the manifest editor has unsaved (or still-
		 * persisting) changes, so a refresh can't silently discard an in-app
		 * edit. No-op when not editing / nothing dirty.
		 *
		 * @param {BeforeUnloadEvent} event The browser beforeunload event.
		 * @return {string|undefined} A non-empty string triggers the native prompt.
		 */
		/**
		 * Send the submissions this app's offline forms queued on the device.
		 *
		 * Only rows whose register and schema one of the manifest's offline
		 * forms writes are replayed: another app's rows on the same device
		 * wait for that app. A manifest without offline forms does nothing
		 * and never loads the offline core; nor does a browser that is
		 * offline. One drain at a time: an `online` event during a drain
		 * returns the running one.
		 *
		 * @spec openspec/specs/manifest-offline/spec.md#requirement-an-offline-form-queues-its-submission-and-the-root-sends-it
		 * @return {Promise<object|null>} The drain tally, or null when nothing was sent.
		 */
		drainOfflineForms() {
			const pairs = new Set(offlineForms(this.manifest).map((form) => `${form.register}::${form.schema}`))
			if (pairs.size === 0 || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
				return Promise.resolve(null)
			}
			if (this.offlineDrain) {
				return this.offlineDrain
			}
			this.offlineDrain = (async () => {
				try {
					const [{ drainQueue }, { resolveDeviceId }] = await Promise.all([
						import('../../integrations/offline/syncReplayService.js'),
						import('../../integrations/offline/offlineDb.js'),
					])
					return await drainQueue(resolveDeviceId(), {}, { filter: (row) => pairs.has(`${row.register}::${row.schema}`) })
				} catch (error) {
					// eslint-disable-next-line no-console
					console.warn('[CnAppRoot] Sending the offline queue failed; it is tried again when the connection returns:', error)
					return null
				} finally {
					this.offlineDrain = null
				}
			})()
			return this.offlineDrain
		},

		onBeforeUnload(event) {
			const editor = this.manifestEditor
			const dirtyRef = editor && editor.dirty
			const dirty = dirtyRef && typeof dirtyRef === 'object' && 'value' in dirtyRef ? dirtyRef.value : dirtyRef
			if (!dirty) {
				return undefined
			}
			// The standard cross-browser incantation to trigger the prompt.
			event.preventDefault()
			event.returnValue = ''
			return ''
		},

		/**
		 * Re-fetch setup status after the wizard reports completion so the
		 * phase flips from `setup` to `shell` without a page reload.
		 *
		 * @return {void}
		 */
		onSetupComplete() {
			// Finishing counts as dismissal. A user may legitimately reach Finish
			// with an optional step still un-done (Next skips optional steps), and
			// the server keeps reporting it unmet — so without this the wizard
			// auto-opens again on every visit. Cancel must not be the only way to
			// get peace.
			this.persistSetupWizardDismissal(true)
			if (this.setupState && typeof this.setupState.refresh === 'function') {
				this.setupState.refresh()
			}
			// NOT closing here: CnSetupWizard has just flipped CnWizardDialog into
			// its result phase ("Setup complete."). Unmounting now would swallow it.
			// The result phase's Close emits `@close` → dismissSetupWizard().
			/**
			 * @event setup-complete Emitted after the gating setup wizard reports
			 * completion and the status has been re-fetched.
			 */
			this.$emit('setup-complete')
		},

		/**
		 * Dismiss the non-gating optional-setup wizard (REQ-SETUP-NV-012) and
		 * unmount it.
		 *
		 * @return {void}
		 */
		dismissSetupWizard() {
			this.persistSetupWizardDismissal(false)
			this.setupWizardOpen = false
			this.setupStartStep = ''
		},

		/**
		 * `localStorage` key holding the non-gating setup wizard's dismissal for
		 * the manifest's CURRENT `setup.version`. Read at use time rather than
		 * cached, so an async manifest merge that bumps the version is honoured.
		 *
		 * @return {string}
		 */
		setupWizardDismissKey() {
			const version = (this.manifest && this.manifest.setup && this.manifest.setup.version) || 0
			return 'cn-setup-wizard-dismissed:' + this.appId + ':' + version
		},

		/**
		 * Whether the non-gating setup wizard has already been dismissed for
		 * this manifest `setup.version` — this session or a previous visit.
		 *
		 * @return {boolean}
		 */
		isSetupWizardDismissed() {
			if (this.setupWizardDismissed || this.isSetupWizardDismissedOnServer()) {
				return true
			}
			try {
				return window.localStorage.getItem(this.setupWizardDismissKey()) === '1'
			} catch {
				return false
			}
		},

		/**
		 * Whether the app's setup status says the wizard was closed, so it
		 * stays closed in every browser and on every device. The status
		 * (`GET /api/setup/status`) may carry `dismissed: true`, or the
		 * `setup.version` it was closed at (`dismissed: 2`), which re-opens the
		 * wizard after a version bump. An app whose status carries neither
		 * keeps today's per-browser behaviour. An app may also answer the
		 * outstanding steps itself when it records the close (OpenRegister's
		 * `dismiss-setup`), which needs nothing here.
		 *
		 * @spec openspec/specs/cn-setup-wizard/spec.md
		 * @return {boolean} True when the server recorded the close for this version.
		 */
		isSetupWizardDismissedOnServer() {
			const s = this.setupState
			const status = s && s.status && s.status.value
			const dismissed = status && typeof status === 'object' ? status.dismissed : undefined
			if (dismissed === true) {
				return true
			}
			if (typeof dismissed === 'number' && Number.isFinite(dismissed)) {
				const version = (this.manifest && this.manifest.setup && this.manifest.setup.version) || 0
				return dismissed >= version
			}
			return false
		},

		/**
		 * The setup action that records a closed wizard on the server, from
		 * `manifest.setup.dismissAction`, or '' when the app declares none.
		 *
		 * @spec openspec/specs/cn-setup-wizard/spec.md
		 * @return {string} The action id.
		 */
		setupDismissAction() {
			const action = this.manifest && this.manifest.setup && this.manifest.setup.dismissAction
			return typeof action === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(action) ? action : ''
		},

		/**
		 * Record the setup wizard as closed for this manifest `setup.version`
		 * so it doesn't auto-open again: in this browser (localStorage) and,
		 * when the manifest declares `setup.dismissAction`, on the server
		 * through the app's own setup action endpoint
		 * (`POST /apps/{appId}/api/setup/action/{dismissAction}`, admin-only
		 * like every setup endpoint, so the record is per instance). Then
		 * emits `setup-wizard-dismissed`. Once per page load: finishing
		 * records it, and the result screen's Close that follows does not
		 * post again.
		 *
		 * @spec openspec/specs/cn-setup-wizard/spec.md
		 * @param {boolean} [finished] True when the user finished the wizard, false when they closed it.
		 * @return {void}
		 */
		persistSetupWizardDismissal(finished = false) {
			try {
				window.localStorage.setItem(this.setupWizardDismissKey(), '1')
			} catch {
				// Best-effort persistence (private mode / no storage).
			}
			if (this.setupWizardDismissed) {
				return
			}
			this.setupWizardDismissed = true
			const action = this.setupDismissAction()
			if (action) {
				try {
					Promise.resolve(axios.post(generateUrl(`/apps/${this.appId}/api/setup/action/${action}`), { finished: finished === true }))
						.catch(() => { /* the local record still holds in this browser */ })
				} catch {
					// Never let a failed record break the close.
				}
			}
			/**
			 * @event setup-wizard-dismissed Emitted once when the user closes or finishes the setup wizard.
			 * @type {{ appId: string, version: number, finished: boolean }}
			 */
			this.$emit('setup-wizard-dismissed', {
				appId: this.appId,
				version: (this.manifest && this.manifest.setup && this.manifest.setup.version) || 0,
				finished: finished === true,
			})
		},

		/**
		 * Resolve the user's last-seen walkthrough version from the per-user
		 * `completionConfigKey` preference before the overlay is allowed to
		 * mount (ADR-043, REQ-WALK-NV-004). Without a declared key the value
		 * seeded synchronously in `data()` is already final.
		 *
		 * Never rejects: an absent endpoint / unauthenticated user falls back to
		 * the localStorage mirror inside the loader.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/cn-walkthrough/spec.md#requirement-a-page-may-carry-the-walkthrough-preferences
		 */
		async resolveWalkthroughSeenVersion() {
			if (!this.walkthroughEnabled || !this.walkthroughConfigKey) {
				this.walkthroughSeenResolved = true
				return
			}
			try {
				// A page that carries both preferences in its initial state
				// (`walkthrough_preferences`) needs neither GET.
				const preloaded = readPreloadedWalkthroughPreferences(this.appId)
				const [seen, progress] = await Promise.all([
					loadWalkthroughSeenVersion(this.appId, this.walkthroughConfigKey, { preloaded: preloaded.seen }),
					loadWalkthroughProgress(this.appId, this.walkthroughConfigKey, { preloaded: preloaded.progress }),
				])
				this.walkthroughSeenVersionValue = seen
				this.walkthroughProgressValue = progress
			} finally {
				this.walkthroughSeenResolved = true
			}
		},

		/**
		 * Persist the current app version as the user's last-seen walkthrough
		 * version (so an upgrade later surfaces only newer steps) and notify.
		 *
		 * Writes BOTH the localStorage mirror and — when the manifest declares
		 * `walkthrough.completionConfigKey` — the per-user preference the load
		 * path reads, so completing or dismissing the tour actually sticks for
		 * that user instead of re-opening on the next visit.
		 *
		 * @return {void}
		 */
		onWalkthroughComplete() {
			const v = normaliseSeenVersion((this.manifest && this.manifest.version) || '1.0.0')
			this.walkthroughSeenVersionValue = v
			this.walkthroughSeenResolved = true
			// Fire-and-forget: the loader never rejects and the local mirror is
			// already written, so a failed PUT must not surface as an error.
			persistWalkthroughSeenVersion(this.appId, this.walkthroughConfigKey, v)
			// A finished or skipped tour has nothing to continue.
			if (this.walkthroughProgressValue) {
				this.walkthroughProgressValue = null
				persistWalkthroughProgress(this.appId, this.walkthroughConfigKey, null)
			}
			/**
			 * @event walkthrough-complete Emitted when the walkthrough finishes or is dismissed.
			 */
			this.$emit('walkthrough-complete')
		},

		/**
		 * Remember where the user is in the tour, so a reload or a restart
		 * entry continues there (local mirror + per-user preference).
		 *
		 * @spec openspec/specs/cn-walkthrough/spec.md
		 * @spec openspec/specs/walkthrough-autostart-and-countdown-dutch/spec.md#requirement-a-tour-that-opens-on-its-own-opens-once
		 * @param {object} progress `{ tourId, stepId, index }` from CnWalkthrough.
		 * @return {void}
		 */
		onWalkthroughProgress(progress) {
			if (!progress || !progress.tourId) {
				return
			}
			// A fresh tour that opens on its own is recorded as paused at its
			// first step, so a user who never touches it does not get it again
			// on every page load; "Continue" in the settings brings it back.
			// Kept out of memory so the open tour runs on as it is.
			if (progress.index === 0 && !this.walkthroughProgressValue) {
				persistWalkthroughProgress(this.appId, this.walkthroughConfigKey, {
					tourId: progress.tourId,
					stepId: progress.stepId || '',
					index: 0,
					version: String((this.manifest && this.manifest.version) || ''),
					paused: true,
				})
				return
			}
			const value = {
				tourId: progress.tourId,
				stepId: progress.stepId || '',
				index: progress.index || 0,
				version: String((this.manifest && this.manifest.version) || ''),
			}
			this.walkthroughProgressValue = value
			persistWalkthroughProgress(this.appId, this.walkthroughConfigKey, value)
		},

		/**
		 * Remember that the user paused the tour, at the step they were on,
		 * so the next page load keeps it hidden until they pick "Continue".
		 *
		 * @spec openspec/specs/cn-walkthrough/spec.md
		 * @param {object} [where] `{ tourId, stepId, index }` from CnWalkthrough.
		 * @return {void}
		 */
		onWalkthroughPause(where) {
			const current = this.walkthroughProgressValue || {}
			const tourId = (where && where.tourId) || current.tourId
			if (!tourId) {
				return
			}
			const value = {
				tourId,
				stepId: (where && where.tourId) ? (where.stepId || '') : (current.stepId || ''),
				index: (where && where.tourId && Number.isInteger(where.index)) ? where.index : (current.index || 0),
				version: String((this.manifest && this.manifest.version) || ''),
				paused: true,
			}
			this.walkthroughProgressValue = value
			persistWalkthroughProgress(this.appId, this.walkthroughConfigKey, value)
		},

		/**
		 * Clear the paused mark when the user continues the tour. The step
		 * stays; the next step change writes fresh progress anyway.
		 *
		 * @spec openspec/specs/cn-walkthrough/spec.md
		 * @return {void}
		 */
		unpauseWalkthroughProgress() {
			const progress = this.walkthroughProgressValue
			if (!progress || !progress.paused) {
				return
			}
			const value = { ...progress }
			delete value.paused
			this.walkthroughProgressValue = value
			persistWalkthroughProgress(this.appId, this.walkthroughConfigKey, value)
		},

		/**
		 * Continue an unfinished tour from the user-settings dialog: show a
		 * paused tour again, or start the remembered tour at its step.
		 *
		 * @spec openspec/specs/cn-walkthrough/spec.md
		 * @return {void}
		 */
		continueWalkthroughFromSettings() {
			this.userSettingsOpen = false
			if (!this.walkthroughEnabled) {
				return
			}
			setTimeout(() => {
				const wt = useWalkthrough(this.appId, this.manifest)
				const progress = this.walkthroughProgressValue
				this.unpauseWalkthroughProgress()
				if (wt.resumePaused()) {
					return
				}
				if (progress) {
					wt.resumeAt(progress.tourId, progress.stepId)
				}
			}, 50)
		},

		/**
		 * Reopen the setup wizard from the user-settings dialog (admins only).
		 * Closes the dialog first, then opens the non-gating wizard at its own
		 * start, exactly as `?setup=open` does. Steps the server reports done
		 * stay done, so reopening writes nothing by itself.
		 *
		 * @return {void}
		 * @spec openspec/changes/setup-wizard-restart-from-user-settings/specs/setup-wizard/spec.md
		 */
		restartSetupWizardFromSettings() {
			this.userSettingsOpen = false
			if (!this.offersSetupRestart) {
				return
			}
			// Same pause as the walkthrough replay: let the dialog close first.
			setTimeout(() => {
				this.setupStartStep = ''
				this.setupWizardOpen = true
			}, 50)
		},

		/**
		 * Replay the product tour from the user-settings dialog. Closes the
		 * dialog first, then restarts the first declared tour on the next tick
		 * — the modal must finish unmounting before the tour overlay paints, or
		 * the spotlight anchors against the closing modal. Mirrors the
		 * `cnReplayWalkthrough` provide method (same useWalkthrough cache, so
		 * the rendered CnWalkthrough genuinely re-fires).
		 *
		 * @return {void}
		 */
		restartWalkthroughFromSettings() {
			this.userSettingsOpen = false
			if (!this.walkthroughEnabled) {
				return
			}
			// 50ms lets the dialog's close animation settle so the tour
			// re-appears cleanly over the app shell, not the closing modal.
			setTimeout(() => {
				const id = this.manifest.walkthrough.tours[0] && this.manifest.walkthrough.tours[0].id
				if (id) {
					this.unpauseWalkthroughProgress()
					useWalkthrough(this.appId, this.manifest).restart(id)
				}
			}, 50)
		},

		/**
		 * Validate every entry in the `registry` prop at mount time.
		 *
		 * - Unknown `kind` throws `RegistryKindError` (hard error; developer
		 *   must fix the registration).
		 * - Known `kind` with missing required metadata emits `console.warn`
		 *   (soft error; the widget still renders with defaults).
		 */
		_validateRegistry() {
			const registry = this.registry || {}
			for (const [key, entry] of Object.entries(registry)) {
				if (!entry || typeof entry !== 'object') {
					continue
				}

				const kind = entry.kind

				if (!KNOWN_REGISTRY_KINDS.includes(kind)) {
					throw new RegistryKindError(key, kind)
				}

				const requiredFields = REGISTRY_KIND_REQUIRED_FIELDS[kind]
				for (const field of requiredFields) {
					if (!Object.hasOwn(entry, field)) {
						// eslint-disable-next-line no-console
						console.warn(`[CnAppRoot] Registry entry "${key}" (kind: "${kind}") is missing required metadata field "${field}".`)
					}
				}
			}
		},

		/**
		 * Emit a single console.warn per mount when both a non-empty
		 * customComponents prop AND a v2 manifest are present.
		 *
		 * Uses an instance flag `_customComponentsWarnedOnce` to prevent
		 * repeat warnings on re-render.
		 */
		_warnCustomComponentsDeprecation() {
			if (this._customComponentsWarnedOnce) {
				return
			}

			const hasCustomComponents = this.customComponents
				&& typeof this.customComponents === 'object'
				&& Object.keys(this.customComponents).length > 0

			const isV2Manifest = this.manifest
				&& typeof this.manifest.$schema === 'string'
				&& this.manifest.$schema.includes('app-manifest-v2')

			if (hasCustomComponents && isV2Manifest) {
				// eslint-disable-next-line no-console
				console.warn('CnAppRoot: `customComponents` prop is deprecated when using v2 manifests. '
					+ 'Use the `registry` prop instead (see ADR-036).')
				this._customComponentsWarnedOnce = true
			}
		},

		/**
		 * Scan the manifest for `count: "auto"` menu entries (top-level
		 * AND nested children) AND `count: "auto"` `nav-card-grid` widget
		 * entries (`pages[].widgets[]`, ADR-044 §4 cards-collapse), and
		 * hydrate `this.cnMenuCounts` from
		 * `useObjectStore().getPagination(slug).total` for each unique
		 * `(register, schema)` pair whose resolved page is `type: "index"`.
		 *
		 * The `nav-card-grid` walk exists because `applyMenuRemovals`
		 * deletes a cards-collapse group's former leaf items from `menu`
		 * entirely once they're relocated into a card page — without this
		 * second walk, `cnMenuCounts` would never contain the
		 * register/schema pairs those cards need, and their
		 * `count: "auto"` would silently show no badge even though the
		 * underlying data exists.
		 *
		 * Triggers one `fetchCollection(slug, { _limit: 1 })` per pair so
		 * the store's pagination cache is warmed. Subsequent CnIndexPage
		 * mounts reuse the same store entry (no extra round-trip).
		 *
		 * Failures are non-fatal — missing Pinia (no `pinia` plugin
		 * installed on the Vue instance), unregistered type slugs, or
		 * network errors all degrade gracefully to "no badge".
		 *
		 * @return {void}
		 * @private
		 */
		_hydrateMenuCounts() {
			const menu = this.manifest?.menu ?? []
			const pages = this.manifest?.pages ?? []

			const collectAutoTargets = (items) => {
				const targets = []
				for (const item of items ?? []) {
					if (item?.count === 'auto' && item?.route) {
						const page = pages.find((p) => p.id === item.route)
						if (page?.type === 'index' && page?.config?.register && page?.config?.schema) {
							targets.push({ register: page.config.register, schema: page.config.schema })
						}
					}
					if (Array.isArray(item?.children)) {
						targets.push(...collectAutoTargets(item.children))
					}
				}
				return targets
			}

			/**
			 * Collect `(register, schema)` targets from every `nav-card-grid`
			 * widget's `props.entries[]` across all pages, for entries
			 * declaring `count: "auto"` with a `route` resolving to an
			 * index page.
			 *
			 * @return {Array<{register: string, schema: string}>}
			 */
			const collectNavCardGridTargets = () => {
				const targets = []
				for (const page of pages) {
					for (const widget of page?.widgets ?? []) {
						if (widget?.widgetKey !== 'nav-card-grid') {
							continue
						}
						for (const entry of widget?.props?.entries ?? []) {
							if (entry?.count !== 'auto' || !entry?.route) {
								continue
							}
							const target = pages.find((p) => p.id === entry.route)
							if (target?.type === 'index' && target?.config?.register && target?.config?.schema) {
								targets.push({ register: target.config.register, schema: target.config.schema })
							}
						}
					}
				}
				return targets
			}

			const pairs = [...collectAutoTargets(menu), ...collectNavCardGridTargets()]
			if (pairs.length === 0) {
				return
			}

			// De-duplicate by (register, schema).
			const seen = new Set()
			const uniquePairs = []
			for (const pair of pairs) {
				const key = `${pair.register}|${pair.schema}`
				if (seen.has(key)) {
					continue
				}
				seen.add(key)
				uniquePairs.push(pair)
			}

			// Prefer ONE batched round-trip (audit item 26): shillinq's nav
			// alone hits ~dozens of unique (register, schema) pairs, each of
			// which was a separate `?_limit=1` request at boot. On an
			// OpenRegister without the batch route (404) or any error, fall
			// back to the per-entry store path below so badges still render.
			this._hydrateMenuCountsBatched(uniquePairs).catch(() => {
				this._hydrateMenuCountsPerEntry(uniquePairs)
			})
		},

		/**
		 * Fetch the total of every menu entry (top level and children) whose
		 * `count` is an object `{ register, schema, filter? }`, with the
		 * filter's tokens (`@me`, `@today`, ...) resolved at fetch time, the
		 * total written to `cnMenuItemCounts[item.id]`: the answer of a counts
		 * batch the page already has out for the same list and filter
		 * (countsInFlight), else the shared counts batch (batchedListCount: the
		 * entries asked in the same task go out as one `POST objects/counts`),
		 * else one `?_limit=1` read through axios, not the object store,
		 * so the index page's whole-schema total in the store is left alone.
		 * Failures leave the badge unrendered. Given a changed register and
		 * schema, only the entries counting that list are read again.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-menu-entry-counts-a-filtered-list
		 * @param {{register?: string|null, schema?: string|null}|null} [changed] The list that changed; null reads every count.
		 * @return {void}
		 * @private
		 */
		_hydrateMenuItemCounts(changed = null) {
			const register = changed?.register ?? null
			const schema = changed?.schema ?? null
			const collect = (items) => {
				const out = []
				for (const item of items ?? []) {
					const count = item?.count
					if (count && typeof count === 'object' && typeof item.id === 'string' && count.register && count.schema) {
						out.push(item)
					}
					if (Array.isArray(item?.children)) {
						out.push(...collect(item.children))
					}
				}
				return out
			}
			const items = [...collect(this.manifest?.menu), ...this._savedViewMenuCountItems()]
				.filter((item) => (register === null || item.count.register === register) && (schema === null || item.count.schema === schema))
			// A badge counting `@myTeam` waits for the team; the others wait with it, so
			// they are asked in one task and share one counts batch instead of a GET each.
			if (items.some((item) => countsMyTeam(item.count.filter))) {
				loadMyTeam().catch(() => '').then(() => items.forEach((item) => this._fetchMenuItemCount(item)))
				return
			}
			items.forEach((item) => this._fetchMenuItemCount(item))
		},

		/**
		 * The "My views" menu entries whose view asks for a filtered count
		 * (`overrides.badge`), as `{ id, count }` under the menu entry's id.
		 *
		 * @spec openspec/specs/saved-views-ui/spec.md#requirement-a-view-in-the-menu-can-show-a-count
		 * @return {Array<{id: string, count: {register: string, schema: string, filter?: object}}>}
		 * @private
		 */
		_savedViewMenuCountItems() {
			return (this.savedViewMenu?.entries || [])
				.filter((e) => e.badge && e.badge.count && typeof e.badge.count === 'object')
				.map((e) => ({ id: `${SAVED_VIEW_MENU_PREFIX}${e.id}`, count: e.badge.count }))
		},

		/**
		 * Fetch the count of every "My views" entry that shows one.
		 *
		 * @spec openspec/specs/saved-views-ui/spec.md#requirement-a-view-in-the-menu-can-show-a-count
		 * @return {void}
		 * @private
		 */
		_hydrateSavedViewMenuCounts() {
			for (const item of this._savedViewMenuCountItems()) {
				this._fetchMenuItemCount(item)
			}
		},

		/**
		 * Objects changed outside the list showing them (`cn:objects-changed`,
		 * see `dispatchObjectsChanged`): read the filtered menu counts of that
		 * register and schema again, so a badge follows a claim, a close or a
		 * bulk action instead of keeping the number it had at mount. A signal
		 * without a register or schema reads every filtered count again.
		 *
		 * @spec openspec/specs/layout-components/spec.md#requirement-a-filtered-menu-count-follows-changed-objects
		 * @param {CustomEvent} event The signal, with `detail: { register, schema, id }`.
		 * @return {void}
		 */
		onObjectsChanged(event) {
			this._hydrateMenuItemCounts(event?.detail ?? null)
		},

		/**
		 * One filtered-count request for a menu entry; see
		 * `_hydrateMenuItemCounts`.
		 *
		 * @spec openspec/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-menu-entry-counts-a-filtered-list
		 * @param {{ id: string, count: { register: string, schema: string, filter?: object } }} item The menu entry.
		 * @return {Promise<void>}
		 * @private
		 */
		async _fetchMenuItemCount(item) {
			try {
				const { register, schema, filter } = item.count
				const raw = filter && typeof filter === 'object' ? filter : {}
				// `@myTeam` counts as the list filters: once the team is read,
				// every team the app answers, and without one no team at all.
				if (countsMyTeam(raw)) {
					await loadMyTeam()
				}
				const resolved = dropOptionalUnresolved(resolveFilterTokens(raw, {}))
				// A count the page already has out in a batch (the index page's tabs)
				// takes that answer instead of a request of its own.
				await afterCurrentTask()
				const onItsWay = countInFlight(countKey(register, schema, countFilterParams(resolved)))
				let total = onItsWay === undefined ? undefined : await onItsWay
				// The page's other badges asked in this task share one counts batch.
				if (total === undefined) {
					total = await batchedListCount(register, schema, resolved)
				}
				if (total === undefined) {
					const url = generateUrl(`/apps/openregister/api/objects/${encodeURIComponent(register)}/${encodeURIComponent(schema)}`)
					const { data } = await axios.get(url, { params: { _limit: 1, ...resolved } })
					total = data?.total
				}
				if (typeof total === 'number' && total >= 0) {
					this.cnMenuItemCounts[item.id] = total
				}
			} catch {
				// Non-fatal: the badge stays unrendered.
			}
		},

		/**
		 * Hydrate all menu counts with a single `POST /api/objects/counts`
		 * (OpenRegister batched-counts endpoint). Distributes each returned
		 * count into the reactive `cnMenuCounts` map. Rejects (so the caller
		 * falls back) on a non-2xx status, a missing/404 route, or a malformed
		 * response — never leaving a half-populated batch masquerading as done.
		 *
		 * @param {Array<{register: string, schema: string}>} uniquePairs Deduped pairs.
		 * @return {Promise<void>}
		 * @private
		 */
		async _hydrateMenuCountsBatched(uniquePairs) {
			const url = generateUrl('/apps/openregister/api/objects/counts')
			const { data } = await axios.post(url, {
				counts: uniquePairs.map(({ register, schema }) => ({ register, schema })),
			})
			const results = data?.results
			if (!Array.isArray(results)) {
				throw new Error('batched counts: malformed response')
			}
			for (const result of results) {
				const { register, schema, count } = result ?? {}
				if (typeof count !== 'number' || count < 0) {
					continue
				}
				if (!this.cnMenuCounts[register]) {
					this.cnMenuCounts[register] = {}
				}
				this.cnMenuCounts[register][schema] = count
			}
		},

		/**
		 * Legacy per-entry hydration: one `?_limit=1` store fetch per pair.
		 * The pre-batch behaviour, retained verbatim as the fallback for an
		 * OpenRegister without the batch route.
		 *
		 * @param {Array<{register: string, schema: string}>} uniquePairs Deduped pairs.
		 * @return {void}
		 * @private
		 */
		_hydrateMenuCountsPerEntry(uniquePairs) {
			let store
			try {
				store = useObjectStore()
			} catch {
				// No Pinia plugin installed (tests, isolated mounts) —
				// silently skip; CnAppNav renders no badge.
				return
			}
			if (!store) {
				return
			}

			for (const { register, schema } of uniquePairs) {
				const slug = `${register}-${schema}`
				this._fetchAndCacheCount(store, slug, register, schema)
			}
		},

		/**
		 * Fire-and-forget count fetch + cache writer. Registers the type
		 * with the store on demand (so the consuming app doesn't need to
		 * pre-register every counted slug), issues a `?_limit=1` index
		 * fetch, and writes the resulting `total` into `cnMenuCounts`.
		 *
		 * Errors are swallowed so a single broken endpoint cannot blank
		 * the entire navigation. The most common failure modes
		 * (unregistered type, network error, store unavailable) all leave
		 * the badge unrendered — which is the documented fallback.
		 *
		 * @param {object} store  The `useObjectStore()` result.
		 * @param {string} slug   The store's type slug (`${register}-${schema}`).
		 * @param {string} register OpenRegister register slug.
		 * @param {string} schema   OpenRegister schema slug.
		 * @return {Promise<void>}
		 * @private
		 */
		async _fetchAndCacheCount(store, slug, register, schema) {
			try {
				if (typeof store.registerObjectType === 'function'
					&& (!store.objectTypeRegistry || !store.objectTypeRegistry[slug])) {
					store.registerObjectType(slug, schema, register)
				}
				if (typeof store.fetchCollection === 'function') {
					await store.fetchCollection(slug, { _limit: 1 })
				}
				const pagination = typeof store.getPagination === 'function'
					? store.getPagination(slug)
					: null
				const total = pagination?.total
				if (typeof total === 'number' && total >= 0) {
					if (!this.cnMenuCounts[register]) {
						this.cnMenuCounts[register] = {}
					}
					this.cnMenuCounts[register][schema] = total
				}
			} catch {
				// Non-fatal — leave the badge unrendered.
			}
		},
	},
}
</script>

<style>
/* pageGround: the content area paints the page ground, the token the boards
   draw as the page background (NL Design System content surface, or
   Nextcloud's hover background), instead of the main-background panel.
   NcAppContent's id outranks its scoped rule. */
.cn-app-root--page-ground #app-content-vue {
	background-color: var(--nldesign-component-content-surface-background-color, var(--color-background-hover));
}

/* A board-look shell's panels are opaque, so NcContent's backdrop blur
   behind them cannot show; drop it (a covered blur still costs every frame).
   The id outranks NcContent's scoped rule. */
#content-vue.cn-app-root--opaque-shell {
	-webkit-backdrop-filter: none;
	backdrop-filter: none;
}

/* A chromeless page (`chrome: "none"` or a public page) owns the whole
   window: it covers Nextcloud's header and drops the content area's inset,
   margin and rounded corners. The id outranks NcContent's scoped rule. */
#content-vue.cn-app-root--chromeless {
	position: fixed;
	inset: 0;
	z-index: 2000;
	width: 100vw;
	height: 100dvh;
	margin: 0;
	border-radius: 0;
}

/* A default-look shell keeps NcContent's tint but blurs only the see-through
   navigation; the rest of the content area is covered by opaque panels. */
#content-vue.cn-app-root--nav-blur {
	-webkit-backdrop-filter: none;
	backdrop-filter: none;
}

#content-vue.cn-app-root--nav-blur .cn-app-root__nav {
	-webkit-backdrop-filter: var(--filter-background-blur, none);
	backdrop-filter: var(--filter-background-blur, none);
}

/* The environment banner runs along the top of the shell and cannot scroll away; the shell makes room for it. */
.cn-app-root--with-environment {
	position: relative;
	padding-top: 28px;
	box-sizing: border-box;
}

.cn-app-root__environment {
	position: absolute;
	inset-block-start: 0;
	inset-inline: 0;
	z-index: 9999;
}

.cn-app-root__capabilities-loading {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 100%;
	min-height: 100vh;
	background: var(--color-main-background);
}

.cn-app-root__or-missing {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 100%;
	min-height: 100vh;
	background: var(--color-main-background);
	color: var(--color-main-text);
}

.cn-app-root__or-missing-action {
	display: inline-block;
	padding: calc(1.5 * var(--default-grid-baseline)) calc(3 * var(--default-grid-baseline));
	border-radius: var(--border-radius);
	background: var(--color-primary-element);
	color: var(--color-primary-element-text);
	text-decoration: none;
}

.cn-app-root__or-missing-action:hover,
.cn-app-root__or-missing-action:focus {
	background: var(--color-primary-element-hover);
	text-decoration: underline;
}

.cn-app-root__walkthrough-hint {
	margin-bottom: 12px;
	color: var(--color-text-maxcontrast);
}

.cn-app-root__walkthrough-step {
	margin-bottom: 12px;
	font-weight: 600;
}

.cn-app-root__walkthrough-actions {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.cn-app-root__integrations-hint {
	margin-bottom: 12px;
	color: var(--color-text-maxcontrast);
}

.cn-app-root__integrations {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: calc(0.5 * var(--default-grid-baseline));
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-app-root__or-missing-error {
	margin: calc(2 * var(--default-grid-baseline)) 0 calc(1 * var(--default-grid-baseline));
	color: var(--color-error-text, var(--color-error));
}

.cn-app-root__or-missing-ask-admin {
	color: var(--color-text-maxcontrast);
}

.cn-app-root__soft-dep {
	margin: calc(2 * var(--default-grid-baseline));
}

.cn-app-root__soft-dep-body {
	display: flex;
	flex-direction: column;
	gap: var(--default-grid-baseline);
}

.cn-app-root__soft-dep-actions {
	display: flex;
	align-items: center;
	gap: calc(2 * var(--default-grid-baseline));
	flex-wrap: wrap;
}

.cn-app-root__soft-dep-ask-admin {
	color: var(--color-text-maxcontrast);
}

.cn-app-root__soft-dep-error {
	margin: 0;
	color: var(--color-error-text, var(--color-error));
}
</style>
