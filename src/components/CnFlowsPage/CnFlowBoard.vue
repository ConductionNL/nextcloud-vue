<!--
  CnFlowBoard — the flow editor in the board look: a page header with the
  flow's name, path and actions, then the canvas in a card beside an
  inspector card. Optionally a palette card on the left (`palette: column`).
  The same page shows one run when the route carries `?run=`: the canvas
  paints each step's outcome and the inspector holds the run's card and logs.

  The canvas itself is CnFlowDetail; this component only lays it out and adds
  what the board draws around it.

  SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
  SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-flow-board" :class="{ 'cn-flow-board--with-palette': showPalette, 'cn-flow-board--canvas': canvasLayout, 'cn-flow-board--full': fullLayout, 'cn-flow-board--run': store.inRunView, 'cn-flow-board--list': inList, 'cn-flow-board--list-panel': inList && inspectorShown }" data-testid="flow-board">
		<header class="cn-flow-board__header">
			<div class="cn-flow-board__heading">
				<h1 class="cn-flow-board__title" data-testid="flow-board-title">
					{{ titleText }}
				</h1>
				<span v-if="store.flow.id && fullLayout && !store.inRunView" class="cn-flow-board__toggle-row" data-testid="flow-board-enabled">
					<button type="button"
						role="switch"
						class="cn-flow-board__toggle"
						:aria-checked="store.flow.enabled !== false ? 'true' : 'false'"
						:aria-labelledby="toggleLabelId"
						data-testid="flow-board-enabled-switch"
						@click="onEnabledChange(store.flow.enabled === false)" />
					<span :id="toggleLabelId" class="cn-flow-board__toggle-label">
						{{ toggleLabel === 'fixed' || store.flow.enabled !== false ? t('nextcloud-vue', 'Active') : t('nextcloud-vue', 'Paused') }}
					</span>
				</span>
			</div>
			<div v-if="!store.inRunView || canvasLayout" class="cn-flow-board__actions">
				<template v-if="!store.inRunView">
					<NcButton v-if="testReady && !fullLayout"
						:disabled="store.dryRunning || !store.flow.id"
						data-testid="flow-board-test"
						@click="testOpen = true">
						<template #icon>
							<Autorenew :size="18" />
						</template>
						{{ testLabel }}
					</NcButton>
					<span v-if="store.flow.id && !fullLayout" class="cn-flow-board__toggle-row" data-testid="flow-board-enabled">
						<button type="button"
							role="switch"
							class="cn-flow-board__toggle"
							:aria-checked="store.flow.enabled !== false ? 'true' : 'false'"
							:aria-labelledby="toggleLabelId"
							data-testid="flow-board-enabled-switch"
							@click="onEnabledChange(store.flow.enabled === false)" />
						<span :id="toggleLabelId" class="cn-flow-board__toggle-label">
							{{ toggleLabel === 'fixed' || store.flow.enabled !== false ? t('nextcloud-vue', 'Active') : t('nextcloud-vue', 'Paused') }}
						</span>
					</span>
					<NcButton v-if="!fullLayout"
						:disabled="store.checking || !store.nodes.length"
						data-testid="flow-board-check"
						@click="store.check()">
						<template v-if="canvasLayout" #icon>
							<CheckCircleOutline :size="18" />
						</template>
						{{ t('nextcloud-vue', 'Check') }}
					</NcButton>
					<NcButton v-if="showRun"
						:disabled="store.running || !store.flow.id"
						data-testid="flow-board-run"
						@click="onRun">
						<template v-if="canvasLayout" #icon>
							<Play :size="18" />
						</template>
						{{ t('nextcloud-vue', 'Run') }}
					</NcButton>
				</template>
				<CnFlowViewSwitch v-if="listMode && fullLayout && !store.inRunView"
					v-model="activeView"
					class="cn-flow-board__views" />
				<CnBuildiqEditButton />
				<NcActions v-if="canvasLayout"
					class="cn-flow-board__more"
					:menuName="t('nextcloud-vue', 'More')"
					:forceName="true"
					data-testid="flow-board-more">
					<template #icon>
						<ChevronDown :size="20" />
					</template>
					<template v-if="store.inRunView">
						<NcActionButton data-testid="flow-board-more-play" @click="store.requestReplay()">
							<template #icon>
								<Replay :size="20" />
							</template>
							{{ t('nextcloud-vue', 'Play on the canvas') }}
						</NcActionButton>
						<NcActionButton data-testid="flow-board-more-back" @click="onBackToFlow">
							<template #icon>
								<ArrowLeft :size="20" />
							</template>
							{{ t('nextcloud-vue', 'Back to the flow') }}
						</NcActionButton>
					</template>
					<template v-else>
						<template v-if="fullLayout">
							<NcActionButton :disabled="store.checking || !store.nodes.length" data-testid="flow-board-more-check" @click="store.check()">
								<template #icon>
									<CheckCircleOutline :size="20" />
								</template>
								{{ t('nextcloud-vue', 'Check') }}
							</NcActionButton>
							<NcActionButton v-if="testReady"
								:disabled="store.dryRunning || !store.flow.id"
								data-testid="flow-board-more-test"
								@click="testOpen = true">
								<template #icon>
									<Autorenew :size="20" />
								</template>
								{{ testLabel }}
							</NcActionButton>
							<NcActionButton :disabled="!store.flow.id || exporting" data-testid="flow-board-more-export" @click="exportJson">
								<template #icon>
									<Download :size="20" />
								</template>
								{{ t('nextcloud-vue', 'Export as JSON') }}
							</NcActionButton>
							<NcActionButton :disabled="!store.flow.id" data-testid="flow-board-more-share" @click="openShare">
								<template #icon>
									<ShareVariant :size="20" />
								</template>
								{{ t('nextcloud-vue', 'Share') }}
							</NcActionButton>
							<NcActionButton :disabled="!store.flow.id" data-testid="flow-board-more-versions" @click="openVersions">
								<template #icon>
									<History :size="20" />
								</template>
								{{ t('nextcloud-vue', 'Versions') }}
							</NcActionButton>
							<NcActionButton :disabled="!store.flow.id || copying" data-testid="flow-board-more-copy" @click="onCopy">
								<template #icon>
									<ContentCopy :size="20" />
								</template>
								{{ t('nextcloud-vue', 'Copy') }}
							</NcActionButton>
							<NcActionButton :disabled="!store.flow.id" data-testid="flow-board-more-delete" @click="deleteOpen = true">
								<template #icon>
									<TrashCanOutline :size="20" />
								</template>
								{{ t('nextcloud-vue', 'Delete') }}
							</NcActionButton>
						</template>
						<NcActionButton data-testid="flow-board-more-runs" @click="showRuns = true">
							<template #icon>
								<History :size="20" />
							</template>
							{{ t('nextcloud-vue', 'Show runs') }}
						</NcActionButton>
						<NcActionButton v-if="lastRunUuid" data-testid="flow-board-more-last-run" @click="openRun(lastRunUuid)">
							<template #icon>
								<Replay :size="20" />
							</template>
							{{ t('nextcloud-vue', 'Open the last run on the canvas') }}
						</NcActionButton>
					</template>
				</NcActions>
				<NcButton v-if="!store.inRunView"
					variant="primary"
					:disabled="store.saving || !store.flow.name || store.graphLocked"
					data-testid="flow-board-save"
					@click="$emit('save')">
					<template #icon>
						<Check :size="18" />
					</template>
					{{ t('nextcloud-vue', 'Save') }}
				</NcButton>
			</div>
		</header>

		<CnDialog v-if="testOpen"
			:name="testLabel"
			data-testid="flow-board-test-dialog"
			@closing="testOpen = false">
			<p class="cn-flow-board__test-intro">
				{{ testIntro }}
			</p>
			<CnResourceSelect v-if="testSubjectReady"
				v-model="testRecord"
				:register="testSubject.register"
				:schema="testSubject.schema"
				:labelField="testSubject.labelField || 'title'"
				:inputLabel="t('nextcloud-vue', 'Record')"
				data-testid="flow-board-test-record" />
			<NcTextArea v-if="payloadTest"
				:modelValue="payloadText"
				:label="t('nextcloud-vue', 'Example payload')"
				:error="payloadInvalid"
				:helperText="payloadInvalid ? t('nextcloud-vue', 'This is not a JSON object.') : ''"
				resize="vertical"
				rows="6"
				data-testid="flow-board-test-payload"
				@update:modelValue="payloadText = $event" />
			<template #actions>
				<NcButton data-testid="flow-board-test-cancel" @click="testOpen = false">
					{{ t('nextcloud-vue', 'Cancel') }}
				</NcButton>
				<NcButton variant="primary"
					:disabled="!testCanRun || store.dryRunning"
					data-testid="flow-board-test-run"
					@click="runTest">
					{{ t('nextcloud-vue', 'Run test') }}
				</NcButton>
			</template>
		</CnDialog>

		<CnDialog v-if="deleteOpen"
			:name="t('nextcloud-vue', 'Delete this flow?')"
			data-testid="flow-board-delete-dialog"
			@closing="deleteOpen = false">
			<p>{{ t('nextcloud-vue', 'Delete {name}? This cannot be undone here.', { name: flowName }) }}</p>
			<template #actions>
				<NcButton data-testid="flow-board-delete-cancel" @click="deleteOpen = false">
					{{ t('nextcloud-vue', 'Cancel') }}
				</NcButton>
				<NcButton variant="error"
					:disabled="deleting"
					data-testid="flow-board-delete-confirm"
					@click="confirmDelete">
					{{ t('nextcloud-vue', 'Delete') }}
				</NcButton>
			</template>
		</CnDialog>

		<p v-if="canvasLayout && store.inRunView && runRecord"
			class="cn-flow-board__run-pills"
			data-testid="flow-board-run-pills">
			<CnStatusBadge :label="runStatus.label" :variant="runStatus.variant" />
			<CnStatusBadge v-if="runWarningCount > 0" :label="runWarningText" variant="warning" />
		</p>

		<p class="cn-flow-board__path" data-testid="flow-board-path">
			<CnStatusBadge v-if="pillText"
				class="cn-flow-board__pill"
				:label="pillText"
				:variant="pill ? pillVariant : 'default'" />
			<CnStatusBadge v-if="lastRunPill"
				class="cn-flow-board__pill"
				:label="lastRunPill"
				variant="default"
				data-testid="flow-board-last-run" />
			<template v-for="(crumb, index) in trailCrumbs" :key="index">
				<a :href="crumb.href" class="cn-flow-board__crumb" @click="onCrumbClick($event, crumb.path)">{{ crumb.label }}</a>
				<span aria-hidden="true"> / </span>
			</template>
			<template v-if="store.inRunView">
				<a :href="flowHref" class="cn-flow-board__crumb" @click="onCrumbClick($event, flowPath)">{{ flowName }}</a>
				<span aria-hidden="true"> / </span>
				<span>{{ runCrumb }}</span>
			</template>
			<span v-else>{{ flowName }}</span>
			<span v-if="metaText" class="cn-flow-board__meta"> · {{ metaText }}</span>
		</p>

		<CnFlowViewSwitch v-if="listMode && !fullLayout"
			v-model="activeView"
			class="cn-flow-board__views"
			note />

		<!-- @slot notice A notice under the path, such as a drift warning. Replaces the `notice` prop's card. -->
		<slot name="notice">
			<NcNoteCard v-if="notice && !store.inRunView"
				:type="noticeLevel"
				class="cn-flow-board__notice"
				data-testid="flow-board-notice">
				{{ noticeText }}
			</NcNoteCard>
		</slot>

		<NcNoteCard v-if="issuedWebhooks.length > 0 && !fullLayout"
			type="warning"
			class="cn-flow-board__notice"
			data-testid="flow-board-webhook-secrets">
			<p>{{ t('nextcloud-vue', 'Save the key now. After you close this, it is not shown again; it is stored encrypted.') }}</p>
			<dl v-for="hook in issuedWebhooks"
				:key="hook.node"
				class="cn-flow-board__webhook"
				:data-testid="`flow-board-webhook-${hook.node}`">
				<dt>{{ t('nextcloud-vue', 'Address') }}</dt>
				<dd><code>{{ hook.address }}</code></dd>
				<dt>{{ t('nextcloud-vue', 'Key') }}</dt>
				<dd><code data-testid="flow-board-webhook-secret">{{ hook.secret }}</code></dd>
			</dl>
			<NcButton variant="secondary" data-testid="flow-board-webhook-secrets-close" @click="store.dismissWebhookSecrets()">
				{{ t('nextcloud-vue', 'Close') }}
			</NcButton>
		</NcNoteCard>

		<div class="cn-flow-board__body">
			<aside v-if="showPalette"
				class="cn-flow-board__card cn-flow-board__palette"
				:aria-label="t('nextcloud-vue', 'Steps')"
				data-testid="flow-board-palette">
				<section v-for="group in paletteSections"
					:key="group.app"
					class="cn-flow-board__palette-group">
					<h4 class="cn-flow-board__palette-app">
						{{ group.name }}
					</h4>
					<ul class="cn-flow-board__palette-list">
						<li v-for="entry in group.entries" :key="entry.id">
							<button type="button"
								class="cn-flow-board__palette-step"
								:disabled="store.graphLocked"
								:data-testid="`flow-board-palette-${entry.id}`"
								@click="store.addNode(entry.id)">
								{{ entry.displayName || entry.label || entry.id }}
							</button>
						</li>
					</ul>
				</section>
				<button v-if="paletteCurated"
					type="button"
					class="cn-flow-board__palette-more"
					:disabled="store.graphLocked"
					data-testid="flow-board-palette-more"
					@click="stepPickerOpen = true">
					{{ t('nextcloud-vue', 'More steps') }}
				</button>
				<p v-if="paletteFootnote" class="cn-flow-board__palette-note">
					{{ paletteFootnote }}
				</p>
			</aside>
			<CnFlowStepPickerModal v-if="stepPickerOpen" @close="stepPickerOpen = false" />

			<section class="cn-flow-board__card cn-flow-board__canvas" :aria-label="inList ? t('nextcloud-vue', 'Flow steps') : t('nextcloud-vue', 'Flow canvas')">
				<CnFlowDetail :id="id"
					:app="app"
					:run="run"
					:layoutDirection="flowDirection === 'down' ? 'down' : 'right'"
					:fitMaxZoom="flowDirection === 'down' || fullLayout ? 1 : 0"
					:fitInset="canvasLayout ? canvasChromeInset : null"
					:nodeBadge="nodeLook === 'card' ? nodeBadge : null"
					:toolbarActions="false"
					:addStep="!showPalette"
					:edgeConditions="edgeConditions"
					:view="activeView"
					:readonlySteps="readonlyStepIds"
					:floating="fullLayout"
					stepPanel
					quietRun
					@save="$emit('save')"
					@run="onRun">
					<template v-if="canvasLayout && store.inRunView" #toolbar-start>
						<div class="cn-flow-board__legend-card"
							role="group"
							:aria-labelledby="legendTitleId"
							data-testid="flow-board-legend">
							<span :id="legendTitleId" class="cn-flow-board__legend-title">{{ t('nextcloud-vue', 'Outcome per step') }}</span>
							<ul class="cn-flow-board__legend-list">
								<li v-for="level in canvasLegend" :key="level.id" class="cn-flow-board__legend-item">
									<CnStatusBadge :label="level.label" :variant="level.variant" class="cn-flow-board__legend-pill">
										<span class="cn-flow-board__legend-swatch" aria-hidden="true" />
										{{ level.label }}
									</CnStatusBadge>
								</li>
								<li class="cn-flow-board__legend-item cn-flow-board__legend-route">
									<span class="cn-flow-board__legend-line cn-flow-board__legend-line--taken" aria-hidden="true" />
									{{ t('nextcloud-vue', 'Taken route') }}
								</li>
								<li class="cn-flow-board__legend-item cn-flow-board__legend-route cn-flow-board__legend-route--muted">
									<span class="cn-flow-board__legend-line" aria-hidden="true" />
									{{ t('nextcloud-vue', 'Not taken') }}
								</li>
							</ul>
						</div>
					</template>
					<template v-if="canvasLayout" #toolbar-end>
						<CnStatusBadge v-if="!store.inRunView"
							class="cn-flow-board__validity-pill"
							:label="validityPill"
							:variant="validityVariant"
							:title="validity.text"
							data-testid="flow-board-validity-pill" />
						<NcButton v-if="!fullLayout"
							variant="tertiary"
							class="cn-flow-board__panel-toggle"
							:aria-label="t('nextcloud-vue', 'Side panel')"
							:aria-pressed="inspectorShown ? 'true' : 'false'"
							:title="t('nextcloud-vue', 'Side panel')"
							data-testid="flow-board-panel-toggle"
							@click="togglePanel">
							<template #icon>
								<DockRight :size="20" />
							</template>
						</NcButton>
					</template>
				</CnFlowDetail>
				<CnFlowRunSummary v-if="canvasLayout && store.inRunView"
					class="cn-flow-board__run-card"
					:class="`cn-flow-board__run-card--${runStatus.variant}`"
					statusIcon
					:run="runRecord"
					:stepsTotal="store.nodes.length"
					:canRetry="canRetry"
					iconActions
					data-testid="flow-board-run-card"
					@back="onBackToFlow"
					@retry="onRetry" />
				<div v-if="store.inRunView && !canvasLayout"
					class="cn-flow-board__legend"
					data-testid="flow-board-legend">
					<span v-for="level in legend" :key="level.id" class="cn-flow-board__legend-item">
						<CnStatusBadge :label="level.label" :variant="level.variant" size="small" />
					</span>
				</div>
				<p v-else-if="!canvasLayout"
					class="cn-flow-board__validity"
					:class="`cn-flow-board__validity--${validity.tone}`"
					role="status"
					data-testid="flow-board-validity">
					{{ validity.text }}
				</p>
			</section>

			<aside v-if="inspectorShown" class="cn-flow-board__card cn-flow-board__inspector" data-testid="flow-board-inspector">
				<NcButton v-if="canvasLayout && !store.inRunView && !store.selectedNode"
					variant="tertiary"
					class="cn-flow-board__inspector-close"
					:aria-label="t('nextcloud-vue', 'Close the side panel')"
					:title="t('nextcloud-vue', 'Close the side panel')"
					data-testid="flow-board-inspector-close"
					@click="closePanel">
					<template #icon>
						<Close :size="20" />
					</template>
				</NcButton>
				<CnFlowDryRunResult v-if="store.dryRunResult && !store.inRunView"
					:result="store.dryRunResult"
					:card="payloadTest"
					@again="testAgain"
					@close="store.clearDryRun()" />
				<template v-else-if="store.inRunView">
					<CnFlowRunSummary v-if="!canvasLayout"
						:run="runRecord"
						:stepsTotal="store.nodes.length"
						:canRetry="canRetry"
						@back="onBackToFlow"
						@retry="onRetry" />
					<div class="cn-flow-board__tabs" role="tablist">
						<button v-for="tab in runTabs"
							:key="tab.id"
							type="button"
							role="tab"
							class="cn-flow-board__tab"
							:class="{ 'cn-flow-board__tab--active': runTab === tab.id }"
							:aria-selected="runTab === tab.id ? 'true' : 'false'"
							:data-testid="`flow-board-run-tab-${tab.id}`"
							@click="runTab = tab.id">
							{{ tab.label }}
							<span class="cn-flow-board__tab-count">{{ tab.count }}</span>
						</button>
					</div>
					<div v-if="canvasLayout && runTab === 'step' && selectedRunStep"
						class="cn-flow-board__run-step"
						data-testid="flow-board-run-step">
						<span class="cn-flow-board__step-kind">{{ stepKindText }}</span>
						<h3 class="cn-flow-board__card-title">
							{{ stepName }}
						</h3>
						<p class="cn-flow-board__run-step-meta">
							<CnStatusBadge :label="selectedRunStep.label" :variant="selectedRunStep.variant" size="small" />
							<span v-if="selectedRunStep.timing">{{ selectedRunStep.timing }}</span>
						</p>
					</div>
					<CnFlowStepLog :lines="runTab === 'step' ? selectedRunLines : allRunLines"
						:emptyText="runTab === 'step' && !store.selectedNodeId ? t('nextcloud-vue', 'Select a step on the canvas to see what it did.') : ''" />
					<template v-if="canvasLayout && runTab === 'step' && selectedRunStep">
						<p v-if="selectedRunStep.wentOn"
							class="cn-flow-board__run-step-note"
							data-testid="flow-board-run-step-note">
							<InformationOutline :size="18" />
							{{ t('nextcloud-vue', 'This step failed, but continue on error is on, so the run went on.') }}
						</p>
						<div class="cn-flow-board__run-step-actions">
							<NcButton data-testid="flow-board-run-edit-step" @click="onEditRunStep">
								{{ t('nextcloud-vue', 'Edit this step') }}
							</NcButton>
							<NcButton class="cn-button--tonal"
								data-testid="flow-board-run-play"
								@click="store.requestReplay()">
								<template #icon>
									<Replay :size="20" />
								</template>
								{{ t('nextcloud-vue', 'Play on the canvas') }}
							</NcButton>
						</div>
					</template>
				</template>
				<template v-else-if="store.selectedNode">
					<div v-if="canvasLayout" class="cn-flow-board__step-head">
						<div class="cn-flow-board__step-heading">
							<span class="cn-flow-board__step-kind" data-testid="flow-board-step-kind">{{ stepKindText }}</span>
							<h3 class="cn-flow-board__card-title" data-testid="flow-board-step-name">
								{{ stepName }}
							</h3>
						</div>
						<NcButton v-if="fullLayout"
							variant="tertiary"
							:aria-label="t('nextcloud-vue', 'Show help')"
							:aria-pressed="helpShown ? 'true' : 'false'"
							:title="t('nextcloud-vue', 'Show help')"
							data-testid="flow-board-help-toggle"
							@click="helpShown = !helpShown">
							<template #icon>
								<InformationOutline :size="20" />
							</template>
						</NcButton>
						<NcButton variant="tertiary"
							:aria-label="t('nextcloud-vue', 'Close the side panel')"
							:title="t('nextcloud-vue', 'Close the side panel')"
							data-testid="flow-board-inspector-close"
							@click="closePanel">
							<template #icon>
								<Close :size="20" />
							</template>
						</NcButton>
					</div>
					<CnFlowWebhookPanel v-if="fullLayout && selectedIsWebhook"
						:node="store.selectedNode"
						:issued="selectedWebhooks[0] || null"
						:locked="stepLocked"
						@rotate="onNewWebhookKey"
						@dismiss="store.dismissWebhookSecrets()" />
					<!-- @slot step-notice A notice on the selected step, `{ node }`. Replaces the admin only note. -->
					<slot name="step-notice" :node="store.selectedNode">
						<NcNoteCard v-if="selectedAdminStep" type="warning" data-testid="flow-board-admin-step">
							{{ t('nextcloud-vue', 'Only admins may use this action. You can read this step, but not change or save it; ask an admin.') }}
						</NcNoteCard>
					</slot>
					<NcTextField :modelValue="nameDraft === null ? stepName : nameDraft"
						:label="t('nextcloud-vue', 'Step name')"
						:disabled="stepLocked"
						data-testid="flow-board-step-name-field"
						@update:modelValue="nameDraft = $event"
						@blur="commitStepName"
						@keydown.enter="commitStepName" />
					<h3 v-if="!canvasLayout" class="cn-flow-board__card-title" data-testid="flow-board-step-name">
						{{ stepName }}
					</h3>
					<!-- The step type as a pill under the name (DqFlow "Beslistabel van OpenRegister"). -->
					<CnStatusBadge v-if="!canvasLayout"
						:label="stepTypePill"
						variant="purple"
						class="cn-flow-board__step-type"
						data-testid="flow-board-step-type" />
					<div v-if="stepFields.length > 0" class="cn-flow-board__settings">
						<div v-for="field in stepFields"
							:key="field.key"
							class="cn-flow-board__setting"
							:class="{ 'cn-flow-board__setting--card': canvasLayout && field.widget === 'switch' && field.description }"
							data-testid="flow-board-step-setting">
							<div v-if="canvasLayout && field.widget === 'switch' && field.description" class="cn-flow-board__setting-text">
								<span :id="`${toggleLabelId}-${field.key}`" class="cn-flow-board__setting-label">{{ field.label }}</span>
								<span v-if="helpVisible" class="cn-flow-board__setting-help" data-testid="flow-board-setting-help">{{ field.description }}</span>
							</div>
							<NcCheckboxRadioSwitch v-if="canvasLayout && field.widget === 'switch' && field.description"
								type="switch"
								:modelValue="field.value === true"
								:disabled="stepLocked"
								:aria-labelledby="`${toggleLabelId}-${field.key}`"
								@update:modelValue="setStepField(field, $event)" />
							<NcCheckboxRadioSwitch v-else-if="field.widget === 'switch'"
								type="switch"
								:modelValue="field.value === true"
								:disabled="stepLocked"
								@update:modelValue="setStepField(field, $event)">
								{{ field.label }}
							</NcCheckboxRadioSwitch>
							<NcSelect v-else-if="field.widget === 'select'"
								:modelValue="field.option"
								:options="field.options"
								:inputLabel="field.label"
								:clearable="false"
								:disabled="stepLocked"
								label="label"
								@update:modelValue="setStepField(field, $event ? $event.id : '')" />
							<NcTextArea v-else-if="field.widget === 'textarea'"
								:modelValue="fieldDraft(field)"
								:label="field.label"
								:disabled="stepLocked"
								resize="vertical"
								@update:modelValue="drafts[field.key] = $event"
								@blur="commitStepField(field)" />
							<NcTextField v-else
								:modelValue="fieldDraft(field)"
								:label="field.label"
								:disabled="stepLocked"
								@update:modelValue="drafts[field.key] = $event"
								@blur="commitStepField(field)"
								@keydown.enter="commitStepField(field)" />
							<span v-if="canvasLayout && helpVisible && field.description && field.widget !== 'switch'" class="cn-flow-board__setting-help" data-testid="flow-board-setting-help">{{ field.description }}</span>
						</div>
					</div>
					<dl v-if="stepOutcomes.length > 0" class="cn-flow-board__outcomes" data-testid="flow-board-step-outcomes">
						<div v-for="outcome in stepOutcomes" :key="outcome.id" class="cn-flow-board__outcome">
							<dt>{{ outcome.label }}</dt>
							<dd>{{ outcome.target }}</dd>
						</div>
					</dl>
					<div class="cn-flow-board__step-actions">
						<NcButton :disabled="selectedAdminStep"
							data-testid="flow-board-edit-step"
							@click="store.editingNodeId = store.selectedNodeId">
							{{ t('nextcloud-vue', 'Edit step') }}
						</NcButton>
						<NcButton v-if="lastRunUuid && !canvasLayout"
							variant="tertiary"
							data-testid="flow-board-open-last-run"
							@click="openRun(lastRunUuid)">
							{{ t('nextcloud-vue', 'Open the last run on the canvas') }}
						</NcButton>
					</div>
					<section v-if="store.flow.id" class="cn-flow-board__step-pin" data-testid="flow-board-step-pin">
						<h4 class="cn-flow-board__subtitle">
							{{ t('nextcloud-vue', 'Pinned output for tests') }}
						</h4>
						<span class="cn-flow-board__setting-help">{{ t('nextcloud-vue', 'A test uses this output instead of running the step. A live run always runs the step.') }}</span>
						<NcTextArea :modelValue="pinText"
							:label="t('nextcloud-vue', 'Output as JSON')"
							:disabled="stepLocked || store.pinning"
							resize="vertical"
							data-testid="flow-board-step-pin-field"
							@update:modelValue="pinDraft = $event" />
						<NcNoteCard v-if="pinError" type="error" data-testid="flow-board-step-pin-error">
							{{ pinError }}
						</NcNoteCard>
						<div class="cn-flow-board__step-actions">
							<NcButton :disabled="stepLocked || store.pinning || pinText.trim() === ''"
								data-testid="flow-board-step-pin-save"
								@click="savePin">
								{{ t('nextcloud-vue', 'Pin output') }}
							</NcButton>
							<NcButton v-if="selectedPin !== null"
								variant="tertiary"
								:disabled="stepLocked || store.pinning"
								data-testid="flow-board-step-pin-remove"
								@click="removePin">
								{{ t('nextcloud-vue', 'Remove pin') }}
							</NcButton>
						</div>
					</section>
					<section v-if="canvasLayout && !fullLayout" class="cn-flow-board__step-log cn-flow-board__step-log--open" data-testid="flow-board-step-log">
						<h4 class="cn-flow-board__subtitle">
							{{ t('nextcloud-vue', 'Recent log lines of this step') }}
						</h4>
						<CnFlowStepLog :lines="recentStepLines"
							withDay
							:emptyText="t('nextcloud-vue', 'This step has not run yet.')" />
						<a v-if="lastRunUuid"
							:href="hrefOf(flowPath) + '?run=' + encodeURIComponent(lastRunUuid)"
							class="cn-flow-board__step-log-link"
							data-testid="flow-board-open-last-run"
							@click.prevent="openRun(lastRunUuid)">
							{{ t('nextcloud-vue', 'Open the last run on the canvas') }}
						</a>
					</section>
					<details v-else class="cn-flow-board__step-log" data-testid="flow-board-step-log">
						<summary class="cn-flow-board__subtitle">
							{{ t('nextcloud-vue', 'Recent log lines of this step') }}
						</summary>
						<CnFlowStepLog :lines="recentStepLines"
							withDay
							:emptyText="t('nextcloud-vue', 'This step has not run yet.')" />
						<a v-if="fullLayout && lastRunUuid"
							:href="hrefOf(flowPath) + '?run=' + encodeURIComponent(lastRunUuid)"
							class="cn-flow-board__step-log-link"
							data-testid="flow-board-open-last-run"
							@click.prevent="openRun(lastRunUuid)">
							{{ t('nextcloud-vue', 'Open the last run on the canvas') }}
						</a>
					</details>
					<div class="cn-flow-board__step-footer">
						<NcButton variant="tertiary"
							:class="{ 'cn-flow-board__delete-step': canvasLayout }"
							:disabled="stepLocked"
							data-testid="flow-board-delete-step"
							@click="store.removeNode(store.selectedNodeId)">
							{{ t('nextcloud-vue', 'Delete step') }}
						</NcButton>
						<NcButton :variant="canvasLayout ? 'primary' : 'secondary'" data-testid="flow-board-done" @click="store.selectedNodeId = null">
							{{ t('nextcloud-vue', 'Done') }}
						</NcButton>
					</div>
				</template>
				<template v-else-if="fullLayout && versionsOpen">
					<NcButton variant="tertiary"
						:aria-label="t('nextcloud-vue', 'Close the side panel')"
						:title="t('nextcloud-vue', 'Close the side panel')"
						data-testid="flow-board-versions-close"
						@click="versionsOpen = false">
						<template #icon>
							<Close :size="20" />
						</template>
					</NcButton>
					<CnFlowLifecycleControls :showName="false" data-testid="flow-board-versions" />
				</template>
				<template v-else-if="fullLayout && shareOpen">
					<NcButton variant="tertiary"
						:aria-label="t('nextcloud-vue', 'Close the side panel')"
						:title="t('nextcloud-vue', 'Close the side panel')"
						data-testid="flow-board-share-close"
						@click="shareOpen = false">
						<template #icon>
							<Close :size="20" />
						</template>
					</NcButton>
					<CnFlowSharePanel data-testid="flow-board-share" />
				</template>
				<template v-else-if="showRuns">
					<NcButton variant="tertiary"
						class="cn-flow-board__runs-back"
						data-testid="flow-board-hide-runs"
						@click="showRuns = false">
						{{ t('nextcloud-vue', 'Back to the step settings') }}
					</NcButton>
					<CnFlowSidebar embedded />
				</template>
				<div v-else class="cn-flow-board__inspector-empty" data-testid="flow-board-inspector-empty">
					<p>{{ inList ? t('nextcloud-vue', 'Edit a step to see its settings.') : t('nextcloud-vue', 'Select a step on the canvas to see its settings.') }}</p>
					<NcButton variant="secondary"
						data-testid="flow-board-show-runs"
						@click="showRuns = true">
						{{ t('nextcloud-vue', 'Show runs') }}
					</NcButton>
				</div>
			</aside>
		</div>
	</div>
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import { translatePlural as n, translate as t } from '@nextcloud/l10n'
import { NcActionButton, NcActions, NcButton, NcCheckboxRadioSwitch, NcNoteCard, NcSelect, NcTextArea, NcTextField } from '@nextcloud/vue'
import ArrowLeft from 'vue-material-design-icons/ArrowLeft.vue'
import Autorenew from 'vue-material-design-icons/Autorenew.vue'
import Check from 'vue-material-design-icons/Check.vue'
import CheckCircleOutline from 'vue-material-design-icons/CheckCircleOutline.vue'
import ChevronDown from 'vue-material-design-icons/ChevronDown.vue'
import Close from 'vue-material-design-icons/Close.vue'
import ContentCopy from 'vue-material-design-icons/ContentCopy.vue'
import DockRight from 'vue-material-design-icons/DockRight.vue'
import Download from 'vue-material-design-icons/Download.vue'
import History from 'vue-material-design-icons/History.vue'
import InformationOutline from 'vue-material-design-icons/InformationOutline.vue'
import Play from 'vue-material-design-icons/Play.vue'
import Replay from 'vue-material-design-icons/Replay.vue'
import ShareVariant from 'vue-material-design-icons/ShareVariant.vue'
import TrashCanOutline from 'vue-material-design-icons/TrashCanOutline.vue'
import CnFlowStepPickerModal from '../../dialogs/CnFlowStepPickerModal.vue'
import CnBuildiqEditButton from '../CnBuildiqEditButton/CnBuildiqEditButton.vue'
import CnDialog from '../CnDialog/CnDialog.vue'
import CnFlowDetail from '../CnFlowDetail/CnFlowDetail.vue'
import CnFlowDryRunResult from '../CnFlowDetail/CnFlowDryRunResult.vue'
import CnFlowLifecycleControls from '../CnFlowDetail/CnFlowLifecycleControls.vue'
import CnFlowRunSummary from '../CnFlowDetail/CnFlowRunSummary.vue'
import CnFlowSharePanel from '../CnFlowDetail/CnFlowSharePanel.vue'
import CnFlowSidebar from '../CnFlowDetail/CnFlowSidebar.vue'
import CnFlowStepLog from '../CnFlowDetail/CnFlowStepLog.vue'
import CnFlowViewSwitch from '../CnFlowDetail/CnFlowViewSwitch.vue'
import CnFlowWebhookPanel from '../CnFlowDetail/CnFlowWebhookPanel.vue'
import CnResourceSelect from '../CnResourceSelect/CnResourceSelect.vue'
import { FLOW_RUN_ACTIVE_STATUSES, useFlowStore } from '../../composables/useFlowStore.js'
import { formatRelativeDate } from '../../utils/boardDate.js'
import { downloadJson } from '../../utils/downloadJson.js'
import { flowOutcomeLevels, flowRunBadge, flowRunDurationMs, flowRunLogLines, flowRunName, flowRunSteps, formatFlowDuration } from '../../utils/flowRunLog.js'
import { flowRunOutcome } from '../../utils/flowRunStatus.js'
import { appDisplayNames } from '../../utils/nextcloudApps.js'
import { overlayInset } from '../../utils/overlayInset.js'
import { normaliseSelectOptions } from '../../utils/selectOptions.js'
import { CnStatusBadge } from '../CnStatusBadge/index.js'

/** The node type of an incoming-webhook trigger. */
const WEBHOOK_TRIGGER_TYPE = 'openregister.trigger-webhook'

/**
 * The board-look flow editor and run view. CnFlowEditorPage renders it when
 * the app or page is in the board look; the Nextcloud look keeps the canvas
 * on its own with the app sidebar.
 */
export default {
	name: 'CnFlowBoard',

	components: { ArrowLeft, Autorenew, Check, CheckCircleOutline, ChevronDown, Close, DockRight, Download, History, InformationOutline, Play, Replay, ShareVariant, ContentCopy, TrashCanOutline, CnFlowSharePanel, CnFlowLifecycleControls, NcActionButton, NcActions, CnBuildiqEditButton, CnDialog, CnFlowDetail, CnFlowDryRunResult, CnResourceSelect, CnFlowRunSummary, CnFlowSidebar, CnFlowStepLog, CnFlowStepPickerModal, CnFlowViewSwitch, CnFlowWebhookPanel, CnStatusBadge, NcButton, NcCheckboxRadioSwitch, NcNoteCard, NcSelect, NcTextArea, NcTextField },

	props: {
		/** The flow uuid, or `new`. */
		id: { type: String, default: '' },
		/** The owning app, for a new flow and the list scope. */
		app: { type: String, default: null },
		/** The run to show, or ''. */
		run: { type: String, default: '' },
		/** Where the flow list lives; flows open at `<detailRoute>/<id>`. */
		detailRoute: { type: String, default: '/flows' },
		/** The list's name in the path ("Flows", "Settings / Flows"). */
		listLabel: { type: String, default: '' },
		/** `column` draws the step palette as a card on the left. */
		palette: { type: String, default: 'picker' },
		/** Free text under the path in the palette card. */
		paletteFootnote: { type: String, default: '' },
		/**
		 * The palette's groups as the page curates them, in order:
		 * `[{ app?, label?, tone?, entries: [{ type, label?, short? }] }]`.
		 * `type` is a catalogue id; `label` replaces the step's catalogue name
		 * and the group's app name; on the canvas (`nodeLook: card`) a step's
		 * pill reads the group's `pill` (else its name) and the step's `short`,
		 * in the group's `tone`. Steps the catalogue lacks are left out, and every other
		 * step stays behind "More steps". Empty draws the whole catalogue,
		 * grouped per app (DqFlow: four groups, nine steps).
		 */
		paletteGroups: { type: Array, default: () => [] },
		/**
		 * `card` draws each step as a card with its name and the pill of the
		 * app that does it ("dossiq · persoon vragen", DqFlow); default `type`
		 * keeps the type line over the name.
		 */
		nodeLook: { type: String, default: 'type' },
		/** `down` runs the steps top to bottom and opens them at their own size (DqFlow); default `right`, left to right and fitted. */
		flowDirection: { type: String, default: 'right' },
		/** An info notice under the path. */
		notice: { type: String, default: '' },
		/** The look of `notice`: `info`, `warning` or `error`. */
		noticeLevel: { type: String, default: 'info' },
		/**
		 * Steps only an admin may change, by node id or step type. Anyone else
		 * reads them: the list view offers no buttons on them and the step
		 * panel says why. This is the screen's side; the server decides.
		 */
		adminSteps: { type: Array, default: () => [] },
		/** Write a line's condition on the line when it has no name of its own. */
		edgeConditions: { type: Boolean, default: false },
		/** Offer the list view beside the canvas, with the Canvas / List switch. */
		listMode: { type: Boolean, default: false },
		/** The view on arrival when `listMode` is on: `canvas` or `list`. */
		view: { type: String, default: 'canvas' },
		/**
		 * Test the flow on an example payload (OrFlowTestrun): `true` opens an
		 * empty field, text opens it with that JSON. The result shows as the
		 * test run card. Without it only `testSubject` offers a test.
		 */
		testPayload: { type: [Boolean, String], default: false },
		/**
		 * Edit a published flow in place; Save publishes the edits as the next
		 * version, and runs already started keep theirs (DqFlow).
		 */
		saveAsVersion: { type: Boolean, default: false },
		/**
		 * Which of `trigger`, `steps`, `version` and `saved` the path names after
		 * the flow, in that order. `saved` adds when the flow was last saved to
		 * the version (PqFlow).
		 */
		metaParts: { type: Array, default: () => ['trigger', 'steps', 'version'] },
		/** A closing note after the path's meta ("changes apply to new cases"). */
		metaNote: { type: String, default: '' },
		/**
		 * The levels before the flow in the path, each its own link:
		 * `[{ label, href? }]` ("Settings" / "Flows"). A crumb without an
		 * `href` links to the flow list. Empty draws the one `listLabel` link.
		 */
		breadcrumb: { type: Array, default: () => [] },
		/** The pill at the start of the path row ("Case type flow"). */
		pill: { type: String, default: '' },
		/** The tone of `pill` ("teal" on DqFlow); a lifecycle pill stays neutral. */
		pillVariant: { type: String, default: 'default' },
		/**
		 * The records a test run can take as its subject: `{ register, schema,
		 * labelField?, label? }`. Draws a header button ("Testen met een zaak",
		 * DqFlow) that tries the saved flow with a picked record through
		 * OpenRegister's dry-run, changing and sending nothing.
		 */
		testSubject: { type: Object, default: null },

		/**
		 * `canvas` draws the page as boards PqFlow and PqFlowRun do: the actions
		 * under the title, the canvas without a frame, the validity and a side
		 * panel toggle in the canvas toolbar, the inspector as a closable
		 * floating panel and, in a run, its pills in the header and its card
		 * over the canvas. `full` builds on it: the canvas fills the page and
		 * floats (a "+" on every line, the bottom-right cluster), the heading
		 * floats top left with the Active switch, the view switch, Save and a
		 * More menu (Check, Test, Export as JSON, Share, runs) top right, and
		 * the inspector floats right only while something is open. `cards`
		 * (default) keeps the DqFlow grid.
		 */
		layout: { type: String, default: 'cards' },

		/**
		 * How the Active switch is named. `state` (default) names it after
		 * the flow's state, Active or Paused (PqFlow). `fixed` always names
		 * it Active and lets the switch show whether the flow runs (DqFlow).
		 */
		toggleLabel: { type: String, default: 'state' },
	},

	emits: ['save', 'run', 'retried'],

	setup() {
		return { store: useFlowStore() }
	},

	data() {
		return { payloadText: typeof this.testPayload === 'string' ? this.testPayload : '', activeView: this.listMode && this.view === 'list' ? 'list' : 'canvas', nameDraft: null, pinDraft: null, pinError: '', legendTitleId: `cn-flow-board-legend-${Math.random().toString(36).slice(2)}`, panelOpen: false, runPanelClosed: false, runTab: 'step', testOpen: false, testRecord: null, appNames: {}, showRuns: false, shareOpen: false, versionsOpen: false, helpShown: false, exporting: false, copying: false, deleteOpen: false, deleting: false, stepPickerOpen: false, drafts: {}, loadedOptions: {}, toggleLabelId: `cn-flow-board-toggle-${Math.random().toString(36).slice(2)}` }
	},

	computed: {
		/**
		 * The incoming-webhook triggers the last save gave a new key, with
		 * their address; shown once, the server never returns the key again.
		 *
		 * @spec openspec/changes/flow-calendar-and-webhook-triggers/specs/flow-engine/spec.md#requirement-an-incoming-webhook-trigger-starts-a-flow-from-a-signed-call-by-another-system
		 * @return {Array<{node: string, address: string, secret: string}>} The issued hooks
		 */
		issuedWebhooks() {
			const issued = this.store?.issuedWebhookSecrets || {}
			return Object.entries(issued)
				.filter(([, hook]) => hook && typeof hook.secret === 'string')
				.map(([node, hook]) => ({ node, address: String(hook.address || ''), secret: hook.secret }))
		},

		/**
		 * @spec openspec/specs/flow-board/spec.md#requirement-a-flow-page-can-be-laid-out-as-a-canvas-page
		 * @return {boolean} Whether the page is laid out as a canvas page.
		 */
		canvasLayout() {
			return this.layout === 'canvas' || this.fullLayout
		},

		/**
		 * The full canvas: the canvas fills the page, the header floats top
		 * left, the actions top right, and the inspector floats right only
		 * while something is open. It builds on the canvas layout.
		 *
		 * @spec openspec/changes/flow-full-canvas/specs/flow-board/spec.md
		 * @return {boolean} Whether the page is laid out as a full canvas.
		 */
		fullLayout() {
			return this.layout === 'full'
		},

		/** @return {boolean} Whether the settings' help lines show: always, except on a full canvas until the info toggle opens them. */
		helpVisible() {
			return !this.fullLayout || this.helpShown
		},

		/** @return {boolean} Whether the selected step is an incoming-webhook trigger. */
		selectedIsWebhook() {
			return this.store.selectedNode?.type === WEBHOOK_TRIGGER_TYPE
		},

		/** @return {Array<object>} The issued webhook keys of the selected step. */
		selectedWebhooks() {
			return this.issuedWebhooks.filter((hook) => hook.node === this.store.selectedNodeId)
		},

		/**
		 * Whether the inspector is drawn. Always in the card layout; on a canvas
		 * page while a run is open (until closed), or while a step, a test
		 * result or the runs are shown, or the toggle opened it.
		 *
		 * @spec openspec/specs/flow-board/spec.md#requirement-a-flow-page-can-be-laid-out-as-a-canvas-page
		 * @return {boolean}
		 */
		inspectorShown() {
			if (!this.canvasLayout) {
				return true
			}
			if (this.store.inRunView) {
				return !this.runPanelClosed
			}
			if (this.fullLayout) {
				return Boolean(this.store.selectedNode) || Boolean(this.store.dryRunResult) || this.showRuns || this.shareOpen || this.versionsOpen
			}
			return this.panelOpen || Boolean(this.store.selectedNode) || Boolean(this.store.dryRunResult) || this.showRuns
		},

		/** @return {string} The validity as a short pill label. */
		validityPill() {
			return {
				success: this.t('nextcloud-vue', 'Flow is valid'),
				warning: this.t('nextcloud-vue', 'Valid with warnings'),
				error: this.t('nextcloud-vue', 'Flow has errors'),
			}[this.validity.tone] || this.t('nextcloud-vue', 'Not checked yet')
		},

		/** @return {string} The validity pill's colour. */
		validityVariant() {
			return ['success', 'warning', 'error'].includes(this.validity.tone) ? this.validity.tone : 'default'
		},

		/** @return {{label: string, variant: string}} The run's status pill. */
		runStatus() {
			return flowRunBadge(this.runRecord)
		},

		/** @return {number} How many of the run's steps warned. */
		runWarningCount() {
			return this.runRecord ? flowRunSteps(this.runRecord).filter((step) => step.level === 'warning').length : 0
		},

		/** @return {string} The warning count pill's label. */
		runWarningText() {
			return this.runWarningCount === 1
				? this.t('nextcloud-vue', '1 step with a warning')
				: this.t('nextcloud-vue', '{count} steps with a warning', { count: this.runWarningCount })
		},

		/** @return {boolean} Whether a test subject is declared well enough to pick one. */
		testSubjectReady() {
			return Boolean(this.testSubject && this.testSubject.register && this.testSubject.schema)
		},

		/** @return {boolean} Whether the page tests on an example payload. */
		payloadTest() {
			return this.testPayload !== false
		},

		/** @return {boolean} Whether the test button is drawn. */
		testReady() {
			return this.testSubjectReady || this.payloadTest
		},

		/** @return {object|null} The example payload as data, null when the field holds no JSON object. */
		payloadValue() {
			try {
				const value = JSON.parse(this.payloadText)
				return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null
			} catch {
				return null
			}
		},

		/** @return {boolean} Whether the field holds text that is no JSON object. */
		payloadInvalid() {
			return this.payloadText.trim() !== '' && this.payloadValue === null
		},

		/** @return {boolean} Whether the dialog has something to try the flow on. */
		testCanRun() {
			return Boolean(this.testRecord) || this.payloadValue !== null
		},

		/** @return {string} The line at the top of the test dialog. */
		testIntro() {
			return this.testSubjectReady
				? t('nextcloud-vue', 'The saved flow is tried with the record you pick. Nothing is changed or sent.')
				: t('nextcloud-vue', 'The saved flow is tried with the example you enter. Nothing is changed or sent.')
		},

		/** @return {string} The test button's label: the page's own, else the library's. */
		testLabel() {
			const fallback = this.testSubjectReady ? t('nextcloud-vue', 'Test with a record') : t('nextcloud-vue', 'Test')

			return (this.testSubject && this.testSubject.label) || fallback
		},

		/** @return {boolean} Whether the palette card is drawn. */
		showPalette() {
			return this.palette === 'column' && !this.store.inRunView && !this.inList && !this.fullLayout
		},

		/** @return {Array<string>} The ids of the steps this viewer can only read. */
		readonlyStepIds() {
			if (this.adminSteps.length === 0 || getCurrentUser()?.isAdmin === true) {
				return []
			}

			return this.store.nodes.filter((node) => this.adminSteps.includes(node.id) || this.adminSteps.includes(node.type)).map((node) => node.id)
		},

		/** @return {boolean} Whether the selected step is one this viewer can only read. */
		selectedAdminStep() {
			return this.readonlyStepIds.includes(this.store.selectedNodeId)
		},

		/** @return {boolean} Whether the selected step cannot be changed here. */
		stepLocked() {
			return this.store.graphLocked || this.selectedAdminStep
		},

		/** @return {boolean} Whether the list view is on screen. */
		inList() {
			return this.activeView === 'list'
		},

		/** @return {string} The page title. */
		titleText() {
			return this.store.flow.name || this.t('nextcloud-vue', 'New flow')
		},

		/** @return {string} The flow's name in the path. */
		flowName() {
			return this.store.flow.name || this.t('nextcloud-vue', 'New flow')
		},

		/** @return {string} The pill text: the page's, else the lifecycle. */
		pillText() {
			if (this.pill) {
				return this.pill
			}
			const lifecycle = String(this.store.flow.lifecycleStatus || '')
			if (lifecycle === 'draft') {
				return this.t('nextcloud-vue', 'Draft')
			}
			if (lifecycle === 'deprecated') {
				return this.t('nextcloud-vue', 'Retired')
			}
			return ''
		},

		/**
		 * The path's links before the flow: the declared trail, else the one
		 * list link.
		 *
		 * @spec openspec/specs/flow-board/spec.md#requirement-the-flow-board-path-names-every-level-and-carries-the-pill
		 * @return {Array<{label: string, href: string, path: string}>} The crumbs.
		 */
		trailCrumbs() {
			const declared = (this.breadcrumb || []).filter((crumb) => crumb && typeof crumb.label === 'string' && crumb.label !== '')
			if (declared.length === 0) {
				return [{ label: this.listText, href: this.listHref, path: this.detailRoute }]
			}
			return declared.map((crumb) => (crumb.href
				? { label: crumb.label, href: crumb.href, path: '' }
				: { label: crumb.label, href: this.listHref, path: this.detailRoute }))
		},

		/**
		 * The notice with `{name}` filled with the flow's name.
		 *
		 * @spec openspec/specs/flow-board/spec.md#requirement-the-flow-board-notice-can-name-the-flow
		 * @return {string} The notice text.
		 */
		noticeText() {
			return String(this.notice || '').split('{name}').join(this.store.flow.name || '')
		},

		/** @return {string} The list label. */
		listText() {
			return this.listLabel || this.t('nextcloud-vue', 'Flows')
		},

		/** @return {string} The flow's own path. */
		flowPath() {
			return `${this.detailRoute}/${this.store.flow.id || this.id}`
		},

		/** @return {string} The list href. */
		listHref() {
			return this.hrefOf(this.detailRoute)
		},

		/** @return {string} The flow href. */
		flowHref() {
			return this.hrefOf(this.flowPath)
		},

		/**
		 * What the path says after the name: the trigger, the step count and
		 * the version in the editor; when the run started and how long it
		 * took in the run view.
		 *
		 * @return {string} The meta text.
		 */
		metaText() {
			if (this.store.inRunView) {
				const record = this.runRecord
				if (!record) {
					return ''
				}
				const parts = [formatRelativeDate(record.created, { withTime: true })]
				const duration = formatFlowDuration(flowRunDurationMs(record))
				if (duration) {
					parts.push(this.t('nextcloud-vue', 'done in {duration}', { duration }))
				}
				return parts.filter(Boolean).join(' · ')
			}
			const parts = []
			const shown = Array.isArray(this.metaParts) ? this.metaParts : []
			const trigger = this.triggerText
			if (trigger && shown.includes('trigger')) {
				parts.push(this.t('nextcloud-vue', 'trigger {trigger}', { trigger }))
			}
			const count = this.store.nodes.length
			if (shown.includes('steps')) {
				parts.push(count === 1 ? this.t('nextcloud-vue', '1 step') : this.t('nextcloud-vue', '{count} steps', { count }))
			}
			if (this.store.flow.version && shown.includes('version')) {
				parts.push(this.store.flow.updated && shown.includes('saved')
					? this.t('nextcloud-vue', 'version {version}, saved {date}', { version: this.store.flow.version, date: formatRelativeDate(this.store.flow.updated) })
					: this.t('nextcloud-vue', 'version {version}', { version: this.store.flow.version }))
			}
			if (this.metaNote) {
				parts.push(this.metaNote)
			}
			return parts.join(' · ')
		},

		/** @return {string} How the flow starts, as the catalogue names it. */
		triggerText() {
			const trigger = String(this.store.flow.trigger || '')
			if (trigger === 'schedule') {
				return this.t('nextcloud-vue', 'On a schedule')
			}
			if (trigger === '' || trigger === 'manual') {
				return this.t('nextcloud-vue', 'Run by hand')
			}
			const entry = (this.store.eventCatalog || []).find((item) => item && item.id === trigger)
			return (entry && entry.label) || trigger
		},

		/** @return {boolean} Whether Run is offered. */
		showRun() {
			return this.store.nodes.some((node) => node?.type === 'openregister.trigger-manual')
		},

		/**
		 * The engine's verdict on the canvas as one line under it.
		 *
		 * @return {{tone: string, text: string}} The validity bar.
		 */
		validity() {
			const result = this.store.checkResult
			if (!result) {
				return { tone: 'unknown', text: this.t('nextcloud-vue', 'Not checked yet. Check runs the flow past the engine without saving it.') }
			}
			const blocking = Array.isArray(result.blocking) ? result.blocking.length : 0
			const warnings = Array.isArray(result.warnings) ? result.warnings.length : 0
			if (result.valid === false || blocking > 0) {
				return { tone: 'error', text: result.message || this.t('nextcloud-vue', 'The flow cannot run as it is. See the messages on the canvas.') }
			}
			if (warnings > 0) {
				return { tone: 'warning', text: this.n('nextcloud-vue', 'The flow is valid, with {count} warning.', 'The flow is valid, with {count} warnings.', warnings, { count: warnings }) }
			}
			return { tone: 'success', text: this.t('nextcloud-vue', 'The flow is valid.') }
		},

		/** @return {boolean} Whether the page curates the palette. */
		paletteCurated() {
			return Array.isArray(this.paletteGroups) && this.paletteGroups.length > 0
		},

		/**
		 * The palette's groups: the page's curated ones when it names them,
		 * else the catalogue grouped by owning app, each group named by the
		 * app's display name (its id when Nextcloud names none), the app that
		 * owns this flow first.
		 *
		 * @spec openspec/specs/flow-board/spec.md#requirement-a-flow-page-can-curate-its-palette
		 * @return {Array<{app: string, name: string, entries: Array<object>}>} The groups.
		 */
		paletteSections() {
			if (this.paletteCurated) {
				return this.curatedSections
			}
			const groups = {}
			;(this.store.nodeCatalog || []).forEach((entry) => {
				const app = String(entry?.app || String(entry?.id || '').split('.')[0] || '')
				if (!groups[app]) {
					groups[app] = { app, name: this.appNames[app] || app, entries: [] }
				}
				groups[app].entries.push(entry)
			})
			const list = Object.values(groups)
			const host = list.findIndex((group) => group.app === this.app)
			return host > 0 ? [list[host], ...list.slice(0, host), ...list.slice(host + 1)] : list
		},

		/**
		 * The page's curated groups, each step resolved against the catalogue
		 * under the page's label; a step the catalogue lacks is left out, and a
		 * group left with none is not drawn.
		 *
		 * @return {Array<{app: string, name: string, tone: string, entries: Array<object>}>} The groups.
		 */
		curatedSections() {
			const catalog = this.store.nodeCatalog || []
			return this.paletteGroups
				.map((group, index) => {
					const entries = (Array.isArray(group?.entries) ? group.entries : [])
						.map((step) => {
							const entry = step && catalog.find((item) => item && item.id === step.type)
							return entry ? { ...entry, displayName: step.label || entry.displayName, short: step.short || '' } : null
						})
						.filter(Boolean)
					const app = String(group?.app || (entries[0] ? String(entries[0].id).split('.')[0] : '') || index)
					return { app, name: group?.label || this.appNames[app] || app, tone: group?.tone || '', entries }
				})
				.filter((group) => group.entries.length > 0)
		},

		/** @return {object|null} The run on screen. */
		runRecord() {
			return this.store.runDetail
				|| (this.store.runs || []).find((item) => item.uuid === this.store.inspectedRunUuid)
				|| null
		},

		/** @return {string} The run's place in the path. */
		runCrumb() {
			return this.t('nextcloud-vue', 'Run {id}', { id: flowRunName(this.runRecord) })
		},

		/** @return {boolean} Whether Run again is offered. */
		canRetry() {
			return !!this.runRecord && !FLOW_RUN_ACTIVE_STATUSES.includes(this.runRecord.status)
		},

		/** @return {Array<object>} Every line of the run on screen. */
		allRunLines() {
			return this.runRecord ? flowRunLogLines(this.runRecord) : []
		},

		/** @return {Array<object>} The selected step's lines in this run. */
		selectedRunLines() {
			return this.runRecord && this.store.selectedNodeId
				? flowRunLogLines(this.runRecord, this.store.selectedNodeId)
				: []
		},

		/** @return {Array<object>} The two log tabs with their counts. */
		runTabs() {
			return [
				{ id: 'step', label: this.t('nextcloud-vue', 'This step'), count: this.selectedRunLines.length },
				{ id: 'run', label: this.t('nextcloud-vue', 'Logs of the whole run'), count: this.allRunLines.length },
			]
		},

		/** @return {Array<object>} The legend of outcomes on the canvas. */
		legend() {
			const levels = flowOutcomeLevels()
			return ['success', 'warning', 'error', 'info', 'skipped'].map((id) => ({ id, ...levels[id] }))
		},

		/** @return {string} The selected step's type, as the catalogue names it. */
		stepTypeLabel() {
			const node = this.store.selectedNode
			const entry = node ? this.store.catalogEntry(node.type) : null
			return entry ? (entry.displayName || entry.id) : String(node?.type || '')
		},

		/**
		 * The selected step's settings as fields, as its owner declares them in
		 * the catalogue's `configForm`: the ones the step sets and the required
		 * ones. A field with options is a select, a boolean a switch, a
		 * textarea or an object value a text area; the rest a text field.
		 * Every other setting stays behind Edit step.
		 *
		 * @spec openspec/specs/flow-board/spec.md#requirement-the-flow-board-inspector-edits-the-selected-steps-settings-and-names-its-outcomes
		 * @return {Array<object>} The fields.
		 */
		stepFields() {
			const node = this.store.selectedNode
			const entry = node ? this.store.catalogEntry(node.type) : null
			const config = (node && node.config) || {}
			const form = (entry && Array.isArray(entry.configForm)) ? entry.configForm : []
			const isSet = (value) => value !== undefined && value !== null && value !== ''
			return form
				.filter((field) => field && field.key && (isSet(config[field.key]) || field.required === true))
				.map((field) => {
					const value = config[field.key]
					const options = field.optionsFrom
						? [...(this.loadedOptions[field.optionsFrom] || [])]
						: normaliseSelectOptions(field.options)
					const listed = (o) => o.id === value || (o.key !== undefined && o.key === value)
					if (isSet(value) && typeof value !== 'object' && options.length > 0 && !options.some(listed)) {
						options.push({ id: value, label: String(value) })
					}
					let widget = 'text'
					if (options.length > 0 || (field.type === 'select' && field.optionsFrom)) {
						widget = 'select'
					} else if (field.type === 'boolean' || field.type === 'switch' || typeof value === 'boolean') {
						widget = 'switch'
					} else if (field.type === 'textarea' || field.type === 'json' || (value !== null && typeof value === 'object')) {
						widget = 'textarea'
					}
					return {
						key: field.key,
						label: field.label || field.key,
						description: String(field.description || field.help || ''),
						widget,
						value,
						options,
						option: options.find((o) => o.id === value) || options.find(listed) || null,
						isObject: value !== null && typeof value === 'object',
					}
				})
		},

		/**
		 * Where the selected step goes next: each outgoing line by its name
		 * ("Ja", "Nee"), else by the exit it leaves by (its label, else its id
		 * with a capital), else "Next", with the step it leads to.
		 *
		 * @spec openspec/specs/flow-board/spec.md#requirement-the-flow-board-inspector-edits-the-selected-steps-settings-and-names-its-outcomes
		 * @return {Array<{id: string, label: string, target: string}>} The outcomes.
		 */
		stepOutcomes() {
			const id = this.store.selectedNodeId
			if (!id) {
				return []
			}
			const nameOf = (target) => {
				const node = this.store.nodes.find((item) => item.id === target)
				return (node && (node.name || node.label)) || target
			}
			const exits = (this.store.selectedNode && Array.isArray(this.store.selectedNode.exits)) ? this.store.selectedNode.exits : []
			const exitName = (line) => {
				const exitId = line.data && line.data.edge && line.data.edge.fromExit
				if (!exitId) {
					return ''
				}
				const exit = exits.find((item) => item && item.id === exitId)
				return (exit && exit.label) || String(exitId).charAt(0).toUpperCase() + String(exitId).slice(1)
			}
			return (this.store.canvasEdges || [])
				.filter((line) => line.source === id)
				.map((line) => ({ id: line.id, label: (line.data && line.data.label) || exitName(line) || this.t('nextcloud-vue', 'Next'), target: nameOf(line.target) }))
		},

		/**
		 * The selected step's type pill: the palette's name for it and the app
		 * that does it ("Beslistabel van OpenRegister"), else the catalogue's.
		 *
		 * @return {string} The pill text.
		 */
		stepTypePill() {
			const type = String(this.store.selectedNode?.type || '')
			const group = (Array.isArray(this.paletteGroups) ? this.paletteGroups : []).find((item) => (item?.entries || []).some((step) => step && step.type === type))
			const step = group ? group.entries.find((item) => item && item.type === type) : null
			if (!group) {
				return this.stepTypeLabel
			}
			const app = String(group.app || type.split('.')[0] || '')
			return this.t('nextcloud-vue', '{type} from {app}', { type: (step && step.label) || this.stepTypeLabel, app: group.label || this.appNames[app] || app })
		},

		/** @return {string} The selected step's name. */
		stepName() {
			const node = this.store.selectedNode
			return (node && (node.name || node.label)) || this.stepTypeLabel
		},

		/**
		 * The selected step's lines from the flow's recent runs, newest run
		 * first, at most ten.
		 *
		 * @return {Array<object>} The lines.
		 */
		recentStepLines() {
			const id = this.store.selectedNodeId
			if (!id) {
				return []
			}
			const lines = []
			;(this.store.runs || []).forEach((item) => {
				flowRunLogLines(item, id).forEach((line) => lines.push({ ...line, key: `${item.uuid}-${line.key}` }))
			})
			return lines.slice(0, 10)
		},

		/**
		 * The newest run as the path line's first pill on a canvas page: "Last
		 * run today 08:41 done".
		 *
		 * @spec openspec/specs/flow-board/spec.md
		 * @return {string} The pill text, or '' when there is none to show.
		 */
		lastRunPill() {
			const last = this.store.runs && this.store.runs[0]
			if (!this.canvasLayout || this.store.inRunView || !last) {
				return ''
			}
			const outcome = {
				completed: this.t('nextcloud-vue', 'done'),
				failed: this.t('nextcloud-vue', 'failed'),
				dead_letter: this.t('nextcloud-vue', 'failed'),
				stopped: this.t('nextcloud-vue', 'stopped early'),
			}[flowRunOutcome(last)] || this.t('nextcloud-vue', 'running')
			return this.t('nextcloud-vue', 'Last run {date} {outcome}', { date: formatRelativeDate(last.created, { withTime: true }), outcome })
		},

		/**
		 * The outcomes the canvas legend card names; a step that did not run
		 * reads from the "Not taken" route instead.
		 *
		 * @spec openspec/specs/flow-board/spec.md
		 * @return {Array<object>} The levels.
		 */
		canvasLegend() {
			const levels = flowOutcomeLevels()
			return ['success', 'warning', 'info', 'error'].map((id) => ({ id, ...levels[id] }))
		},

		/**
		 * The selected step's kind and type: "Action · Send an e-mail".
		 *
		 * @spec openspec/specs/flow-board/spec.md
		 * @return {string} The line.
		 */
		stepKindText() {
			const role = this.store.roleOfNodeType(this.store.selectedNode?.type)
			const kind = {
				trigger: this.t('nextcloud-vue', 'Trigger'),
				end: this.t('nextcloud-vue', 'End'),
			}[role] || this.t('nextcloud-vue', 'Action')
			return `${kind} · ${this.stepTypeLabel}`
		},

		/**
		 * The selected step in the run on screen: its outcome pill, its timing
		 * and whether the run went on after it failed.
		 *
		 * @spec openspec/specs/flow-board/spec.md
		 * @return {{label: string, variant: string, timing: string, wentOn: boolean}|null} The step, or null.
		 */
		selectedRunStep() {
			const id = this.store.selectedNodeId
			const step = this.runRecord && id ? flowRunSteps(this.runRecord).find((item) => item.nodeId === id) : null
			if (!step) {
				return null
			}
			const level = flowOutcomeLevels()[step.level] || { label: step.level, variant: 'default' }
			const timing = [
				step.startedAt ? this.t('nextcloud-vue', 'started {time}', { time: formatRelativeDate(step.startedAt, { withTime: true }) }) : '',
				step.durationMs ? this.t('nextcloud-vue', 'took {duration}', { duration: formatFlowDuration(step.durationMs) }) : '',
			].filter(Boolean).join(' · ')
			return { label: level.label, variant: level.variant, timing, wentOn: step.level === 'warning' && String(step.entry?.status || '') === 'failed' }
		},

		/** @return {string} The newest run's uuid, or ''. */
		lastRunUuid() {
			return (this.store.runs && this.store.runs[0] && this.store.runs[0].uuid) || ''
		},

		/** @return {Array|object|null} The output pinned on the selected step, or null. */
		selectedPin() {
			const pins = this.store.flow?.pins
			const id = this.store.selectedNodeId
			if (!id || !pins || typeof pins !== 'object' || !Object.hasOwn(pins, id)) {
				return null
			}

			return pins[id]
		},

		/** @return {string} The pinned output as the author is typing it, or as stored. */
		pinText() {
			if (this.pinDraft !== null) {
				return this.pinDraft
			}

			return this.selectedPin === null ? '' : JSON.stringify(this.selectedPin, null, 2)
		},
	},

	watch: {
		// On a full canvas the issued key is shown in its trigger's panel, so
		// that trigger is selected the moment a key is issued.
		issuedWebhooks(hooks, before) {
			if (this.fullLayout && hooks.length > (before || []).length) {
				this.store.selectedNodeId = hooks[hooks.length - 1].node
			}
		},

		// A field's typing belongs to the step it was typed for.
		// A selected step takes the panel back from the run history. (One
		// watcher: a second key of the same name would silently replace this one.)
		'store.selectedNodeId': {
			handler(id) {
				this.drafts = {}
				this.nameDraft = null
				this.pinDraft = null
				this.pinError = ''
				this.loadStepOptions()
				if (id) {
					this.showRuns = false
					this.shareOpen = false
					this.versionsOpen = false
				}
			},
		},

		saveAsVersion: {
			immediate: true,
			handler(on) {
				this.store.savesAsVersion = on === true
			},
		},
	},

	async created() {
		// The palette groups and the step pills name apps by display name;
		// only those read the names.
		if (this.palette !== 'column' && this.nodeLook !== 'card') {
			return
		}
		const { default: axios } = await import('@nextcloud/axios')
		this.appNames = await appDisplayNames(axios)
	},

	beforeUnmount() {
		this.store.savesAsVersion = false
	},

	methods: {
		/**
		 * How far the chrome floating over the canvas (toolbar, run card, side
		 * panel) reaches into it, measured when the canvas fits.
		 *
		 * @return {{top: number, right: number, bottom: number, left: number}} Pixels per side.
		 */
		canvasChromeInset() {
			const root = this.$el
			const frame = root?.querySelector?.('.cn-flow-board__canvas')
			if (!frame) {
				return overlayInset(null, [])
			}
			// The full layout's floating heading, path line and cluster lie over
			// the canvas too, so a fit keeps the steps clear of them.
			const floating = this.fullLayout ? ', .cn-flow-board__heading, .cn-flow-board__actions, .cn-flow-board__path, .cn-flow-detail__cluster' : ''
			const chrome = root.querySelectorAll('.cn-flow-detail__toolbar, .cn-flow-board__run-card, .cn-flow-board__inspector' + floating)
			return overlayInset(frame.getBoundingClientRect(), Array.from(chrome, (el) => el.getBoundingClientRect()))
		},

		/**
		 * Load the choices of the selected step's select fields that name a
		 * url (`optionsFrom`), once per url. A row's `key` stays on its option.
		 *
		 * @spec openspec/specs/flow-board/spec.md#requirement-the-flow-board-inspector-edits-the-selected-steps-settings-and-names-its-outcomes
		 * @return {Promise<void>}
		 */
		async loadStepOptions() {
			const node = this.store.selectedNode
			const entry = node ? this.store.catalogEntry(node.type) : null
			const urls = ((entry && entry.configForm) || [])
				.filter((field) => field && field.type === 'select' && field.optionsFrom)
				.map((field) => String(field.optionsFrom))
				.filter((url) => !this.loadedOptions[url])
			if (urls.length === 0) {
				return
			}
			const { default: axios } = await import('@nextcloud/axios')
			const { generateUrl } = await import('@nextcloud/router')
			await Promise.all(urls.map(async (url) => {
				try {
					const response = await axios.get(url.startsWith('/') && !url.startsWith('/apps') && !url.startsWith('/index.php') ? generateUrl(url) : url)
					const rows = Array.isArray(response.data) ? response.data : (response.data?.results || [])
					const keys = new Map(rows.filter((row) => row && typeof row === 'object' && row.key).map((row) => [row.id ?? row.value ?? row['@self']?.uuid ?? row.uuid, row.key]))
					const options = normaliseSelectOptions(rows).map((option) => (keys.has(option.id) ? { ...option, key: keys.get(option.id) } : option))
					this.loadedOptions = { ...this.loadedOptions, [url]: options }
				} catch (error) {
					// The field then shows the stored value; Edit step still reaches everything.
					// eslint-disable-next-line no-console -- diagnostic for a failure this degrades from
					console.error(`cn-flow: could not load options from ${url}`, error)
				}
			}))
		},

		/**
		 * What a text field shows: the typing in progress, else the setting.
		 *
		 * @param {object} field A step field.
		 * @return {string} The text.
		 */
		fieldDraft(field) {
			if (Object.hasOwn(this.drafts, field.key)) {
				return this.drafts[field.key]
			}
			if (field.isObject) {
				return JSON.stringify(field.value, null, 2)
			}
			return field.value === undefined || field.value === null ? '' : String(field.value)
		},

		/**
		 * Write a text field's typing to the step when the field is left; an
		 * object setting is written back as an object when the text is JSON.
		 *
		 * @param {object} field A step field.
		 * @return {void}
		 */
		commitStepField(field) {
			if (!Object.hasOwn(this.drafts, field.key)) {
				return
			}
			let value = this.drafts[field.key]
			if (field.isObject) {
				try {
					value = JSON.parse(value)
				} catch {
					return
				}
			}
			delete this.drafts[field.key]
			this.setStepField(field, value)
		},

		/**
		 * Write one setting of the selected step, as one undoable edit.
		 *
		 * @spec openspec/specs/flow-board/spec.md#requirement-the-flow-board-inspector-edits-the-selected-steps-settings-and-names-its-outcomes
		 * @param {object} field A step field.
		 * @param {string|boolean|object} value The new value.
		 * @return {void}
		 */
		setStepField(field, value) {
			const node = this.store.selectedNode
			if (!node || JSON.stringify(node.config?.[field.key]) === JSON.stringify(value)) {
				return
			}
			this.store.setNodeConfigById(node.id, { ...(node.config || {}), [field.key]: value })
		},

		/**
		 * The pill on a step's card: the app that does it, with the page's short
		 * type when it gives one, in the palette group's tone (the app that owns
		 * the flow in the primary tone); "Start" on a start step.
		 *
		 * @spec openspec/specs/flow-board/spec.md#requirement-a-flow-step-on-the-board-canvas-is-a-card-with-its-app-pill
		 * @param {object} node A flow node.
		 * @return {{label: string, variant: string}} The pill.
		 */
		nodeBadge(node) {
			const type = String(node?.type || '')
			if (this.store.roleOfNodeType(type) === 'trigger') {
				return { label: this.t('nextcloud-vue', 'Start step'), variant: 'default' }
			}
			const curated = (Array.isArray(this.paletteGroups) ? this.paletteGroups : []).find((group) => (group?.entries || []).some((step) => step && step.type === type))
			const step = curated ? curated.entries.find((item) => item && item.type === type) : null
			const entry = this.store.catalogEntry(type)
			const app = String(curated?.app || entry?.app || type.split('.')[0] || '')
			const name = curated ? (curated.pill || curated.label || this.appNames[app] || app) : (this.appNames[app] || app)
			const variant = curated?.tone || (app === this.app ? 'primary' : 'default')
			return { label: step && step.short ? `${name} · ${step.short}` : name, variant }
		},

		/**
		 * Open the share panel in the floating inspector.
		 *
		 * @return {void}
		 */
		openShare() {
			this.store.selectedNodeId = null
			this.showRuns = false
			this.versionsOpen = false
			this.shareOpen = true
		},

		/**
		 * Open the versions panel in the floating inspector.
		 *
		 * @return {void}
		 */
		openVersions() {
			this.store.selectedNodeId = null
			this.showRuns = false
			this.shareOpen = false
			this.versionsOpen = true
		},

		/**
		 * Copy the saved flow under a new name and open the copy.
		 *
		 * @return {Promise<void>}
		 */
		async onCopy() {
			this.copying = true
			try {
				const created = await this.store.duplicate(this.store.flow.id, t('nextcloud-vue', 'Copy of {name}', { name: this.flowName }), { app: this.app || null })
				const id = created?.uuid || created?.id
				if (id && this.$router) {
					this.$router.push({ path: `${this.detailRoute}/${id}` }).catch(() => {})
				}
			} catch (error) {
				this.store.error = error
			} finally {
				this.copying = false
			}
		},

		/**
		 * Delete the flow after the confirmation and return to the list.
		 *
		 * @return {Promise<void>}
		 */
		async confirmDelete() {
			this.deleting = true
			try {
				await this.store.remove(this.store.flow.id, { app: this.app || null })
				this.deleteOpen = false
				if (this.$router) {
					this.$router.push({ path: this.detailRoute }).catch(() => {})
				}
			} catch (error) {
				this.store.error = error
			} finally {
				this.deleting = false
			}
		},

		/**
		 * Download the flow as the portable JSON document the export API
		 * writes, named after the flow.
		 *
		 * @return {Promise<void>}
		 */
		async exportJson() {
			this.exporting = true
			try {
				const document = await this.store.exportFlow()
				if (document !== null) {
					downloadJson(document, this.flowName || 'flow')
				}
			} finally {
				this.exporting = false
			}
		},

		/**
		 * Close the canvas page's side panel: in a run it hides the logs, in
		 * the editor it clears the selected step, the test result and the runs.
		 *
		 * @spec openspec/specs/flow-board/spec.md#requirement-a-flow-page-can-be-laid-out-as-a-canvas-page
		 */
		closePanel() {
			if (this.store.inRunView) {
				this.runPanelClosed = true
				return
			}
			this.panelOpen = false
			this.showRuns = false
			this.shareOpen = false
			this.versionsOpen = false
			this.store.selectedNodeId = null
			if (this.store.dryRunResult) {
				this.store.clearDryRun()
			}
		},

		/**
		 * The canvas toolbar's side panel toggle.
		 *
		 * @spec openspec/specs/flow-board/spec.md#requirement-a-flow-page-can-be-laid-out-as-a-canvas-page
		 */
		togglePanel() {
			if (this.store.inRunView) {
				this.runPanelClosed = !this.runPanelClosed
				return
			}
			if (this.inspectorShown) {
				this.closePanel()
				return
			}
			this.panelOpen = true
		},

		/**
		 * Run the flow, with the run history in the panel to follow it.
		 *
		 * @return {void}
		 */
		onRun() {
			this.showRuns = true
			this.$emit('run')
		},

		/**
		 * Try the saved flow with the picked record through OpenRegister's
		 * dry-run, which changes and sends nothing, then close the dialog; the
		 * per-step result shows beside the canvas.
		 *
		 * @return {Promise<void>}
		 * @spec openspec/specs/flow-test-with-a-record/spec.md#requirement-testing-a-flow-with-a-record-changes-nothing
		 */
		async runTest() {
			const subject = this.testRunSubject()
			if (subject === null) {
				return
			}
			await this.store.dryRun(subject)
			this.testOpen = false
			this.testRecord = null
		},

		/**
		 * What the dialog tries the flow on: the picked record, else the payload.
		 *
		 * @return {object|null} The subject for `store.dryRun`, or null.
		 */
		testRunSubject() {
			const uuid = Array.isArray(this.testRecord) ? this.testRecord[0] : this.testRecord
			if (uuid) {
				return { uuid, register: this.testSubject.register, schema: this.testSubject.schema }
			}

			return this.payloadValue === null ? null : { payload: this.payloadValue }
		},

		/**
		 * Try the flow again on what the last test used.
		 *
		 * @return {Promise<void>}
		 */
		async testAgain() {
			await this.store.dryRun(this.store.dryRunResult.subject)
		},

		n,
		t,

		/**
		 * @param {string} path An app route path.
		 * @return {string} Its href.
		 */
		hrefOf(path) {
			if (this.$router && typeof this.$router.resolve === 'function') {
				try {
					const resolved = this.$router.resolve(path)
					if (resolved && resolved.href) {
						return resolved.href
					}
				} catch {
					// A path the router does not know stays a plain path.
				}
			}
			return path
		},

		/**
		 * Follow a path link on the app's router; a modified click, or a crumb
		 * that names an href rather than a path, keeps the browser's own
		 * behaviour.
		 *
		 * @param {MouseEvent} event The click.
		 * @param {string} path The target path.
		 * @return {void}
		 */
		onCrumbClick(event, path) {
			if (!path || !this.$router || event.ctrlKey || event.metaKey || event.shiftKey || event.button === 1) {
				return
			}
			event.preventDefault()
			this.$router.push(path).catch(() => {})
		},

		/**
		 * Switch the flow on or off. The change is saved with the flow.
		 *
		 * @param {boolean} on The new state.
		 * @return {void}
		 */
		onEnabledChange(on) {
			this.store.flow.enabled = on === true
			this.store.dirty = true
		},

		/**
		 * Open a run of this flow on the canvas.
		 *
		 * @param {string} uuid The run.
		 * @return {void}
		 */
		openRun(uuid) {
			if (this.$router) {
				this.$router.push({ path: this.flowPath, query: { run: uuid } }).catch(() => {})
			} else {
				this.store.inspectRun(uuid)
			}
		},

		/**
		 * Pin the typed JSON as the selected step's output for tests.
		 *
		 * A test (OpenRegister's dry-run) then uses it instead of running the
		 * step; a live run always runs the step.
		 *
		 * @return {Promise<void>}
		 */
		async savePin() {
			const id = this.store.selectedNodeId
			let items
			try {
				items = JSON.parse(this.pinText)
			} catch {
				this.pinError = t('nextcloud-vue', 'This is not valid JSON.')
				return
			}
			if (items === null || typeof items !== 'object') {
				this.pinError = t('nextcloud-vue', 'Enter a list of items or one record.')
				return
			}
			this.pinError = ''
			if (await this.store.pinStep(id, items)) {
				this.pinDraft = null
			} else {
				this.pinError = this.store.pinError || t('nextcloud-vue', 'The pin could not be saved.')
			}
		},

		/**
		 * Remove the selected step's pinned output.
		 *
		 * @return {Promise<void>}
		 */
		async removePin() {
			this.pinError = ''
			if (await this.store.unpinStep(this.store.selectedNodeId)) {
				this.pinDraft = null
			} else {
				this.pinError = this.store.pinError || t('nextcloud-vue', 'The pin could not be removed.')
			}
		},

		/**
		 * Ask the server for a new webhook key: mark the trigger with
		 * `rotateSecret` and save. The save answers the new key once, and the
		 * server takes the mark off the stored flow.
		 *
		 * @spec openspec/changes/flow-full-canvas/specs/flow-board/spec.md
		 * @param {string} id The trigger node's id.
		 * @return {void}
		 */
		onNewWebhookKey(id) {
			const node = this.store.nodes.find((n) => n.id === id)
			if (!node || this.store.graphLocked) {
				return
			}

			this.store.setNodeConfigById(id, { ...(node.config || {}), rotateSecret: true })
			/**
			 * @event save Emitted when the Save button is pressed, or a new webhook key is asked for.
			 */
			this.$emit('save')
		},

		/**
		 * Write the step name field's typing to the selected step when the
		 * field is left.
		 *
		 * @spec openspec/specs/flow-board/spec.md
		 * @return {void}
		 */
		commitStepName() {
			const id = this.store.selectedNodeId
			const name = this.nameDraft
			this.nameDraft = null
			if (!id || name === null || name === this.stepName) {
				return
			}
			this.store.setNodeName(id, name)
		},

		/**
		 * Leave the run for the flow with the step of the run tab selected.
		 *
		 * @spec openspec/specs/flow-board/spec.md
		 * @return {void}
		 */
		onEditRunStep() {
			const id = this.store.selectedNodeId
			this.onBackToFlow()
			this.$nextTick(() => {
				this.store.selectedNodeId = id
			})
		},

		/**
		 * Leave the run view for the flow.
		 *
		 * @return {void}
		 */
		onBackToFlow() {
			this.store.closeRun()
			if (this.$router) {
				this.$router.push({ path: this.flowPath }).catch(() => {})
			}
		},

		/**
		 * Start the shown run again and open the new one.
		 *
		 * @return {Promise<void>}
		 */
		async onRetry() {
			const retried = await this.store.retryRun(this.runRecord?.uuid)
			this.$emit('retried', retried)
			if (retried && retried.uuid) {
				this.openRun(retried.uuid)
			}
		},
	},
}
</script>

<style scoped>
.cn-flow-board__webhook {
	display: grid;
	grid-template-columns: max-content 1fr;
	gap: 2px 12px;
	margin: 8px 0;
}

.cn-flow-board__webhook dd {
	margin: 0;
	word-break: break-all;
}

/* The board page's padding, so the title stands where every board page puts it (DqFlow). */
.cn-flow-board {
	display: flex;
	flex-direction: column;
	gap: 12px;
	padding: var(--cn-board-content-padding, 24px 28px);
	min-height: 100%;
	box-sizing: border-box;
}

.cn-flow-board__header {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
}

.cn-flow-board__heading {
	display: flex;
	align-items: center;
	gap: 10px;
	min-width: 0;
}

.cn-flow-board__title {
	margin: 0;
	font-size: 24px;
	font-weight: 600;
}

.cn-flow-board__actions {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
}

/* Active as the board draws it: a 42x24 track with a white knob, its label
   beside it at 15/600 (DqFlow). */
.cn-flow-board__toggle-row {
	display: inline-flex;
	align-items: center;
	gap: 8px;
}

.cn-flow-board__toggle {
	position: relative;
	flex: none;
	width: 42px;
	height: 24px;
	min-height: 0;
	margin: 0;
	padding: 0;
	border: 0;
	border-radius: 12px;
	background: var(--color-border-maxcontrast);
	cursor: pointer;
}

.cn-flow-board__toggle::after {
	content: '';
	position: absolute;
	inset-block-start: 3px;
	inset-inline-start: 3px;
	width: 18px;
	height: 18px;
	border-radius: 50%;
	background: var(--color-main-background);
	transition: transform 0.15s ease;
}

.cn-flow-board__toggle[aria-checked='true'] {
	background: var(--color-primary-element);
}

.cn-flow-board__toggle[aria-checked='true']::after {
	transform: translateX(18px);
}

@media (prefers-reduced-motion: reduce) {
	.cn-flow-board__toggle::after {
		transition: none;
	}
}

.cn-flow-board__toggle:focus-visible {
	outline: 2px solid var(--color-primary-element);
	outline-offset: 2px;
}

.cn-flow-board__toggle-label {
	font-size: 15px;
	font-weight: 600;
}

.cn-flow-board__test-intro {
	margin: 0 0 12px;
	color: var(--color-text-maxcontrast);
}

.cn-flow-board__path {
	margin: 0;
	color: var(--color-text-maxcontrast);
}

.cn-flow-board__pill {
	margin-inline-end: 10px;
}

.cn-flow-board__crumb {
	color: var(--color-main-text);
	text-decoration: underline;
}

.cn-flow-board__body {
	display: grid;
	grid-template-columns: minmax(0, 1fr) 340px;
	gap: 16px;
	flex: 1 1 auto;
	min-height: 520px;
}

/* Palette, canvas and inspector at 220 / rest / 280 (DqFlow). */
.cn-flow-board--with-palette .cn-flow-board__body {
	grid-template-columns: 220px minmax(0, 1fr) 280px;
}

.cn-flow-board__card {
	display: flex;
	flex-direction: column;
	gap: 12px;
	min-width: 0;
	padding: 16px;
	border: 1px solid var(--color-border);
	border-radius: 12px;
	background: var(--color-main-background);
}

/* The canvas is the white card with the dot grid; the palette beside it sits
   on the page ground (DqFlow). */
.cn-flow-board__canvas {
	padding: 0;
	overflow: hidden;
	background-color: var(--color-main-background);
	background-image: radial-gradient(var(--color-border) 1px, transparent 1px);
	background-size: 16px 16px;
}

.cn-flow-board--list .cn-flow-board__canvas {
	background-image: none;
}

.cn-flow-board__views {
	margin-block-end: 12px;
}

.cn-flow-board__palette {
	gap: 14px;
	padding: 14px;
	background: transparent;
}

.cn-flow-board__canvas > :first-child {
	flex: 1 1 auto;
	min-height: 0;
}

.cn-flow-board__card-title {
	margin: 0;
	font-size: 16px;
	font-weight: 600;
}

.cn-flow-board__subtitle {
	margin: 4px 0 0;
	font-size: 14px;
	font-weight: 600;
}

.cn-flow-board__step-type {
	align-self: flex-start;
}

.cn-flow-board__validity,
.cn-flow-board__legend {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	margin: 0;
	padding: 10px 16px;
	border-top: 1px solid var(--color-border);
	background: var(--color-main-background);
}

.cn-flow-board__validity--success {
	color: var(--color-success-text);
}

.cn-flow-board__validity--warning {
	color: var(--color-warning-text);
}

.cn-flow-board__validity--error {
	color: var(--color-error-text);
}

.cn-flow-board__palette-group {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

/* The providing app as a small caps label, no title row above the groups. */
.cn-flow-board__palette-app {
	margin: 0;
	color: var(--color-text-maxcontrast);
	font-size: 12px;
	font-weight: 600;
	letter-spacing: 0.06em;
	text-transform: uppercase;
}

.cn-flow-board__palette-list {
	display: flex;
	flex-direction: column;
	gap: 6px;
	margin: 0;
	padding: 0;
	list-style: none;
}

/* A step is a plain 400 label (DqFlow "Status zetten"); the nldesign theme
   sets every button's weight with `!important` through its token. */
.cn-flow-board__palette-step {
	--nldesign-component-button-font-weight: 400;
	width: 100%;
	min-height: 34px;
	padding: 8px 10px;
	border: 1px solid var(--color-border);
	border-radius: 8px;
	background: var(--color-main-background);
	color: var(--color-main-text);
	font-size: 14px;
	font-weight: 400;
	text-align: start;
	cursor: pointer;
}

.cn-flow-board__palette-step:hover {
	background: var(--color-background-hover);
}

/* The way to every other step under a curated palette, quiet beside the steps. */
.cn-flow-board__palette-more {
	align-self: flex-start;
	padding: 0;
	border: 0;
	background: none;
	color: var(--color-primary-element);
	font-size: 14px;
	text-decoration: underline;
	cursor: pointer;
}

.cn-flow-board__palette-more:disabled {
	color: var(--color-text-maxcontrast);
	cursor: default;
}

.cn-flow-board__palette-note {
	margin: 0;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.cn-flow-board__tabs {
	display: flex;
	gap: 4px;
	border-bottom: 1px solid var(--color-border);
}

.cn-flow-board__tab {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	padding: 8px 10px;
	margin-bottom: -1px;
	border: 1px solid transparent;
	border-radius: 8px 8px 0 0;
	background: transparent;
	color: var(--color-main-text);
	cursor: pointer;
}

.cn-flow-board__tab--active {
	border-color: var(--color-border);
	border-bottom-color: var(--color-main-background);
	font-weight: 600;
}

.cn-flow-board__tab-count {
	min-width: 18px;
	padding: 0 5px;
	border-radius: 9px;
	background: var(--color-background-dark);
	font-size: 12px;
	line-height: 18px;
	text-align: center;
}

.cn-flow-board__settings {
	display: flex;
	flex-direction: column;
	gap: 10px;
	margin: 0;
}

.cn-flow-board__setting :deep(.input-field),
.cn-flow-board__setting :deep(.v-select) {
	margin: 0;
}

/* Where the step goes next: "Ja  Deelzaak welstandsadvies" (DqFlow). */
.cn-flow-board__outcomes {
	display: grid;
	grid-template-columns: auto 1fr;
	gap: 6px 16px;
	margin: 0;
}

.cn-flow-board__outcome {
	display: contents;
}

.cn-flow-board__outcome dt {
	color: var(--color-text-maxcontrast);
}

.cn-flow-board__outcome dd {
	margin: 0;
	font-weight: 600;
	overflow-wrap: anywhere;
}

.cn-flow-board__step-log summary {
	cursor: pointer;
}

.cn-flow-board__inspector-empty {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 12px;
	color: var(--color-text-maxcontrast);
}

.cn-flow-board__inspector-empty p {
	margin: 0;
}

.cn-flow-board__step-pin {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.cn-flow-board__step-actions,
.cn-flow-board__step-footer {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.cn-flow-board__step-footer {
	justify-content: space-between;
	margin-top: auto;
}

/* ---- The canvas page (layout: canvas, PqFlow / PqFlowRun) --------------- */
/* The title on its own line with the actions under it, the canvas on the
   page ground without a frame, and the inspector and run card floating over
   it. */
.cn-flow-board--canvas {
	background-color: color-mix(in srgb, var(--color-background-hover) 40%, var(--color-main-background));
	background-image: radial-gradient(var(--color-border) 1px, transparent 1px);
	background-size: 16px 16px;
}

.cn-flow-board--canvas .cn-flow-board__header {
	flex-direction: column;
	align-items: flex-start;
}

.cn-flow-board__run-pills {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	margin: 0;
}

.cn-flow-board--canvas .cn-flow-board__body {
	position: relative;
	display: block;
	min-height: 640px;
}

/* The canvas fills the body: a definite box, so the graph canvas inside
   (height: 100%) and Vue Flow's pane measure a real height instead of
   collapsing to their minimum. */
.cn-flow-board--canvas .cn-flow-board__canvas {
	position: absolute;
	inset: 0;
	border: 0;
	border-radius: 0;
	background: transparent;
	overflow: visible;
}

.cn-flow-board--canvas .cn-flow-board__canvas :deep(.cn-flow-detail__toolbar) {
	inset-inline-start: 0;
	inset-inline-end: auto;
	inset-block-start: 0;
	padding: 6px 8px;
	border-radius: 12px;
	box-shadow: 0 4px 16px rgba(27, 28, 29, 0.12);
}

/* In a run the run card holds the top, so the toolbar and the outcome
   legend stand at the foot of the canvas (PqFlowRun). */
.cn-flow-board--canvas.cn-flow-board--run .cn-flow-board__canvas :deep(.cn-flow-detail__toolbar) {
	inset-block-start: auto;
	inset-block-end: 0;
}

/* In a run the canvas toolbar is the legend card: "Outcome per step", the
   outcome pills and the routes, then the zoom and the side panel toggle,
   beside the corner controls (PqFlowRun). */
.cn-flow-board--canvas.cn-flow-board--run .cn-flow-board__canvas :deep(.cn-flow-detail__toolbar) {
	inset-inline-start: 48px;
	max-width: calc(100% - 48px);
	flex-wrap: wrap;
	gap: 8px 14px;
	padding: 6px 12px;
}

.cn-flow-board__legend-card {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px 14px;
	flex: 1 1 auto;
	min-width: 0;
}

.cn-flow-board__legend-title {
	font-size: 13px;
	font-weight: 600;
	color: var(--color-text-maxcontrast);
}

.cn-flow-board__legend-list {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	margin: 0;
	padding: 0;
	list-style: none;
}

.cn-flow-board__legend-card .cn-flow-board__legend-item {
	display: inline-flex;
	align-items: center;
}

.cn-flow-board__legend-pill,
.cn-flow-board__legend-route {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	height: 28px;
	box-sizing: border-box;
	padding: 0 10px;
	border-radius: 14px;
	font-size: 13px;
	font-weight: 600;
}

.cn-flow-board__legend-swatch {
	flex: none;
	width: 12px;
	height: 12px;
	border-radius: 3px;
	background: currentColor;
}

.cn-flow-board__legend-route {
	border: 1px solid var(--color-border);
	background: var(--color-main-background);
	color: var(--color-main-text);
}

.cn-flow-board__legend-route--muted {
	color: var(--color-text-maxcontrast);
}

.cn-flow-board__legend-line {
	flex: none;
	width: 18px;
	height: 2px;
	background: var(--color-border-dark, var(--color-text-maxcontrast));
}

.cn-flow-board__legend-line--taken {
	height: 5px;
	border-radius: 3px;
	background: var(--color-success, #1e6b2a);
}

/* The canvas corner controls as outlined white buttons (PqFlow, PqFlowRun). */
.cn-flow-board--canvas .cn-flow-board__canvas :deep(.cn-graph-canvas__controls) {
	gap: 6px;
}

.cn-flow-board--canvas .cn-flow-board__canvas :deep(.cn-graph-canvas__controls .cn-graph-canvas__control) {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 34px;
	height: 34px;
	padding: 0;
	border: 1px solid var(--color-border-maxcontrast, #828a95);
	border-radius: 8px;
	background-color: var(--color-main-background);
	color: var(--color-main-text);
	box-shadow: 0 1px 2px rgba(27, 28, 29, 0.08);
}

/* In a run the title and its buildiq and More stand on one row (PqFlowRun). */
.cn-flow-board--canvas.cn-flow-board--run .cn-flow-board__header {
	flex-direction: row;
	justify-content: space-between;
	align-items: flex-start;
}

/* More: the label first, the chevron after it. */
.cn-flow-board__more :deep(.button-vue__wrapper) {
	flex-direction: row-reverse;
}

.cn-flow-board__validity-pill {
	margin-inline: 4px;
}

.cn-flow-board--canvas .cn-flow-board__inspector {
	position: absolute;
	inset-block-start: 0;
	inset-inline-end: 0;
	z-index: 11;
	width: 346px;
	max-width: 100%;
	max-height: 100%;
	box-sizing: border-box;
	overflow-y: auto;
	box-shadow: 0 4px 16px rgba(27, 28, 29, 0.12);
}

/* The floating inspector must not cover the rows of the list. */
.cn-flow-board--canvas.cn-flow-board--list-panel .cn-flow-board__canvas {
	inline-size: auto;
	inset-inline-end: 358px;
}

.cn-flow-board__inspector-close {
	align-self: flex-end;
	margin: -8px -8px -4px 0;
}

.cn-flow-board--canvas .cn-flow-board__run-card {
	position: absolute;
	inset-block-start: 0;
	inset-inline-start: 0;
	z-index: 11;
	width: min(746px, 100%);
	box-sizing: border-box;
	gap: 10px;
	padding: 12px 18px 12px 22px;
	border: 1px solid var(--color-border);
	border-radius: 12px;
	background: var(--color-main-background);
	box-shadow: 0 4px 16px rgba(27, 28, 29, 0.12);
}

/* The run's tone is a straight bar that stops where the corner curve starts. */
.cn-flow-board--canvas .cn-flow-board__run-card::before {
	content: '';
	position: absolute;
	inset-inline-start: 0;
	inset-block: 12px;
	border-inline-start: 4px solid var(--cn-flow-run-tone, var(--color-border-dark));
	pointer-events: none;
}

/* The run card's stripe takes the run's tone (PqFlowRun). */
.cn-flow-board__run-card--success {
	--cn-flow-run-tone: var(--color-success, #1e6b2a);
}

.cn-flow-board__run-card--warning {
	--cn-flow-run-tone: var(--color-warning, #a37200);
}

.cn-flow-board__run-card--error {
	--cn-flow-run-tone: var(--color-error, #c00);
}

.cn-flow-board__run-card--info {
	--cn-flow-run-tone: var(--color-info, var(--color-primary-element));
}

.cn-flow-board__run-card :deep(.cn-flow-run-summary__head .cn-status-badge) {
	gap: 4px;
	min-height: 25px;
	box-sizing: border-box;
	font-size: 14px;
	font-weight: 700;
}

.cn-flow-board__run-card :deep(.cn-flow-run-summary__title) {
	font-size: 15px;
	font-weight: 700;
	line-height: 18px;
}

/* The facts in one row, each label over its value, from the start. */
.cn-flow-board__run-card :deep(.cn-flow-run-summary__facts) {
	display: flex;
	flex-wrap: wrap;
	gap: 4px 28px;
}

.cn-flow-board__run-card :deep(.cn-flow-run-summary__fact) {
	display: flex;
	flex-direction: column;
	gap: 2px;
	text-align: start;
}

.cn-flow-board__run-card :deep(.cn-flow-run-summary__fact dt) {
	font-size: 12px;
	line-height: 16px;
}

.cn-flow-board__run-card :deep(.cn-flow-run-summary__fact dd) {
	font-size: 14px;
	line-height: 18px;
}

/* The side panel toggle, pressed while the panel is open: tonal. */
.cn-flow-board .cn-flow-board__panel-toggle[aria-pressed='true'] {
	background-color: var(--color-primary-element-light);
	color: var(--color-primary-element-light-text);
}

/* The canvas inspector (PqFlow): the kind over the name with the close beside
   it, help under a setting, an on/off setting as a grey card, the log open
   under a rule and a red delete. */
.cn-flow-board__step-head {
	display: flex;
	align-items: flex-start;
	gap: 10px;
}

.cn-flow-board__step-heading {
	display: flex;
	flex: 1 1 auto;
	flex-direction: column;
	gap: 4px;
	min-width: 0;
}

.cn-flow-board__step-kind {
	font-size: 13px;
	color: var(--color-text-maxcontrast);
}

.cn-flow-board__step-head .cn-flow-board__card-title {
	font-size: 17px;
}

.cn-flow-board__setting-help {
	font-size: 12px;
	line-height: 1.4;
	color: var(--color-text-maxcontrast);
}

.cn-flow-board__setting--card {
	display: flex;
	align-items: flex-start;
	gap: 10px;
	padding: 10px 12px;
	border-radius: 8px;
	background: var(--color-background-hover);
}

.cn-flow-board__setting-text {
	display: flex;
	flex: 1 1 auto;
	flex-direction: column;
	gap: 3px;
}

.cn-flow-board__setting-label {
	font-size: 14px;
	font-weight: 600;
}

.cn-flow-board__step-log--open {
	display: flex;
	flex-direction: column;
	gap: 8px;
	padding-top: 12px;
	border-top: 1px solid var(--color-border);
}

.cn-flow-board__step-log--open .cn-flow-board__subtitle {
	margin: 0;
	font-size: 14px;
	font-weight: 700;
	color: var(--color-main-text);
}

.cn-flow-board__step-log-link {
	font-size: 13px;
	font-weight: 600;
	color: var(--color-primary-element);
	text-decoration: underline;
}

.cn-flow-board__step-footer .cn-flow-board__delete-step {
	color: var(--color-error-text, var(--color-error));
}

/* The run's step tab (PqFlowRun): tabs across the panel, the step head, the
   continue-on-error note and the edit and play buttons. */
.cn-flow-board--canvas .cn-flow-board__tab {
	flex: 1 1 auto;
	justify-content: center;
}

.cn-flow-board__run-step {
	display: flex;
	flex-direction: column;
	gap: 4px;
	padding-bottom: 10px;
	border-bottom: 1px solid var(--color-border);
}

.cn-flow-board__run-step-meta {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
	margin: 0;
	font-size: 13px;
	color: var(--color-text-maxcontrast);
}

.cn-flow-board__run-step-note {
	display: flex;
	align-items: flex-start;
	gap: 8px;
	margin: 0;
	padding-top: 10px;
	border-top: 1px solid var(--color-border);
	font-size: 13px;
	color: var(--color-text-maxcontrast);
}

.cn-flow-board__run-step-actions {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 8px;
}

@media (max-width: 1024px) {
	.cn-flow-board__body,
	.cn-flow-board--with-palette .cn-flow-board__body {
		grid-template-columns: minmax(0, 1fr);
	}
}
/* ---- The full canvas (layout: full) ------------------------------------ */
/* The canvas fills the content area. The heading floats top left, the
   actions top right, the inspector floats right only while a step, a test
   result, the runs or the share panel are open, and the cluster sits bottom
   right on the canvas itself. Every floating card opts back into pointer
   events, so the gaps between them belong to the graph. */
.cn-flow-board--full {
	position: relative;
	display: block;
	block-size: 100%;
	min-block-size: 480px;
	padding: 0;
	overflow: hidden;
}

.cn-flow-board--full .cn-flow-board__header {
	position: absolute;
	inset-block-start: 12px;
	inset-inline: 12px;
	/* Clear Nextcloud's navigation toggle, which sits over the top left of
	   the content area and otherwise covers the title's first letter. */
	inset-inline-start: calc(var(--default-clickable-area, 34px) + 16px);
	z-index: 12;
	flex-direction: row;
	flex-wrap: wrap;
	align-items: flex-start;
	justify-content: space-between;
	gap: 8px;
	pointer-events: none;
}

.cn-flow-board--full .cn-flow-board__heading,
.cn-flow-board--full .cn-flow-board__actions {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	align-items: center;
	padding: 6px 10px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large);
	background: var(--color-main-background);
	box-shadow: 0 1px 4px var(--color-box-shadow);
	pointer-events: auto;
}

.cn-flow-board--full .cn-flow-board__title {
	margin: 0;
	font-size: var(--font-size-large, 18px);
}

.cn-flow-board--full .cn-flow-board__path,
.cn-flow-board--full .cn-flow-board__run-pills {
	position: absolute;
	inset-block-start: 66px;
	inset-inline-start: 12px;
	z-index: 12;
	max-inline-size: calc(100% - 24px);
	margin: 0;
	padding: 4px 10px;
	border-radius: var(--border-radius-large);
	background: var(--color-main-background);
	color: var(--color-text-maxcontrast);
	pointer-events: auto;
}

.cn-flow-board--full.cn-flow-board--run .cn-flow-board__run-pills {
	inset-block-start: 104px;
}

.cn-flow-board--full .cn-flow-board__body {
	position: absolute;
	inset: 0;
	min-height: 0;
}

/* The list has no canvas to float over: it starts under the heading and the
   path line, and scrolls on its own. */
.cn-flow-board--full.cn-flow-board--list .cn-flow-board__canvas {
	inset-block-start: 104px;
	overflow-y: auto;
}

/* The notice is a toast at the foot of the canvas, clear of the canvas
   messages (bottom left) and the cluster (bottom right). */
.cn-flow-board--full .cn-flow-board__notice {
	position: absolute;
	inset-block-end: 12px;
	inset-inline-start: 50%;
	z-index: 12;
	max-inline-size: min(480px, calc(100% - 24px));
	margin: 0;
	transform: translateX(-50%);
}

[dir='rtl'] .cn-flow-board--full .cn-flow-board__notice {
	transform: translateX(50%);
}

.cn-flow-board--full .cn-flow-board__inspector {
	inset-block-start: 72px;
	inset-inline-end: 12px;
	max-height: calc(100% - 144px);
	border-radius: var(--border-radius-large);
}

/* The run summary as a compact strip under the heading. */
.cn-flow-board--full .cn-flow-board__run-card {
	inset-block-start: 104px;
	inset-inline-start: 12px;
	width: min(520px, calc(100% - 24px));
	padding: 8px 14px 8px 18px;
}

.cn-flow-board--full .cn-flow-board__views {
	margin: 0;
}

/* Log lines and help fold away in the floating inspector. */
.cn-flow-board--full .cn-flow-board__inspector :deep(details > summary) {
	cursor: pointer;
}
</style>
