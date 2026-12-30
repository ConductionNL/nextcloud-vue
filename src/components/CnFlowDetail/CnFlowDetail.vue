<!--
  CnFlowDetail — the canvas half of the flow editor.

  Geometry and interaction (pan, zoom, drag, drag-to-connect) come from
  CnGraphCanvas; this component supplies typed node cards, directional edge
  routing, and the editor toolbar (Save / Run / Check / arrange / zoom) — the
  actions that concern the graph live ON the graph. The palette, node config
  and flow settings live in CnFlowSidebar. The two halves render in different
  parts of the tree (page body vs Nextcloud's app sidebar), so they share
  `useFlowStore` rather than passing props. Save and Run are EMITTED, not
  handled: only the host knows whether a freshly minted id needs a route swap.

  Ported from hermiq's GraphBuilder, with ONE behavioural fix carried through
  the port: every label and config pane keys on the CATALOGUE id
  (`openregister.set-fields`, `hermiq.agent-step`), never a bare id. hermiq's
  builder fed its palette from the catalogue but matched bare ids everywhere
  else, so a node placed from the palette had no config pane and was skipped at
  run time — with the run reporting success.

  SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
  SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div class="cn-flow-detail"
		:class="{
			'cn-flow-detail--card-nodes': !!nodeBadge,
			'cn-flow-detail--quiet-lines': !!nodeBadge && !store.inRunView,
			'cn-flow-detail--list': inList,
			'cn-flow-detail--floating': floating,
			'cn-flow-detail--dragging': floating && store.paletteDragType !== null,
		}">
		<!-- FLOATING: one cluster at the bottom right, in the order the board
		     draws it: what the host adds first (the run legend), the validity,
		     undo, redo, arrange, then the zoom and fit. Adding a step happens at
		     the place it goes: a "+" on a line, after a loose step, or the empty
		     canvas. -->
		<div v-if="floating && !inList"
			class="cn-flow-detail__cluster"
			role="toolbar"
			:aria-label="toolbarLabel"
			data-testid="flow-canvas-cluster">
			<slot name="toolbar-start" />
			<slot name="toolbar-end" />
			<template v-if="editingShown">
				<NcButton variant="tertiary"
					:disabled="!store.canUndo"
					:aria-label="t('nextcloud-vue', 'Undo the last change')"
					:title="t('nextcloud-vue', 'Undo the last change')"
					data-testid="flow-undo"
					@click="store.undo()">
					<template #icon>
						<UndoVariant :size="20" />
					</template>
				</NcButton>
				<NcButton variant="tertiary"
					:disabled="!store.canRedo"
					:aria-label="t('nextcloud-vue', 'Redo the last change')"
					:title="t('nextcloud-vue', 'Redo the last change')"
					data-testid="flow-redo"
					@click="store.redo()">
					<template #icon>
						<RedoVariant :size="20" />
					</template>
				</NcButton>
				<NcButton variant="tertiary"
					:disabled="!store.nodes.length"
					:aria-label="t('nextcloud-vue', 'Arrange steps automatically')"
					:title="t('nextcloud-vue', 'Arrange steps automatically')"
					data-testid="flow-arrange"
					@click="store.autoSort()">
					<template #icon>
						<SortVariant :size="20" />
					</template>
				</NcButton>
				<span class="cn-flow-detail__cluster-rule" aria-hidden="true" />
			</template>
			<NcButton variant="tertiary"
				:disabled="zoom <= minZoom"
				:aria-label="t('nextcloud-vue', 'Zoom out')"
				@click="zoomBy(-0.1)">
				<template #icon>
					<Minus :size="20" />
				</template>
			</NcButton>
			<NcButton variant="tertiary"
				:aria-label="t('nextcloud-vue', 'Reset zoom from {percent}%', { percent: Math.round(zoom * 100) })"
				@click="zoomTo(1)">
				{{ Math.round(zoom * 100) }}%
			</NcButton>
			<NcButton variant="tertiary"
				:disabled="zoom >= maxZoom"
				:aria-label="t('nextcloud-vue', 'Zoom in')"
				@click="zoomBy(0.1)">
				<template #icon>
					<Plus :size="20" />
				</template>
			</NcButton>
			<NcButton variant="tertiary"
				:aria-label="t('nextcloud-vue', 'Fit the whole flow in view')"
				:title="t('nextcloud-vue', 'Fit the whole flow in view')"
				data-testid="flow-fit"
				@click="fitView">
				<template #icon>
					<FitToScreenOutline :size="20" />
				</template>
			</NcButton>
		</div>

		<!-- The editor's controls, ON the canvas: the actions that concern the
		     graph live with the graph, the way every flow tool draws it. -->
		<div v-else-if="!floating"
			class="cn-flow-detail__toolbar"
			role="toolbar"
			:aria-label="toolbarLabel">
			<!-- @slot toolbar-start What a host puts first in the toolbar (the canvas run's outcome legend). -->
			<slot name="toolbar-start" />
			<!--
				🔴 NOT OFFERED WHILE A RUN IS BEING OPENED.

				A visitor arriving on `/flows/{id}?run={uuid}` was given the whole
				editor for the length of three requests: Add a step, Save, Run and
				Check, on a page the URL had already said was a run. Every one of
				them was about to become read-only, and Save was the dangerous one:
				`save()` picks PUT from `flow.id`, and the graph underneath was
				about to be replaced by a historic snapshot.

				Hidden rather than disabled, and only for this window. A row of
				greyed buttons is a claim that the actions exist and are refused;
				what is true here is that the page is not the editor yet. Once the
				run is open the toolbar comes back exactly as it was, with the
				snapshot lock doing the refusing, and that part was already right.
			-->
			<template v-if="!openingRun">
				<!--
					FIRST, because it is the first thing a new flow needs and the
					palette it replaced was three clicks away in a sidebar tab.
				-->
				<!--
					⚠️ NOT DISABLED ON A LOCKED GRAPH, and that is deliberate. A
					published version cannot be changed, and the obvious move is to
					grey this out — but the refusal on the canvas is the thing that
					TELLS the author so, and offers "Create draft version" next to
					it. A silent grey button says only that something is wrong.

					Different from Run, which IS disabled: pressing Run on a flow
					with no manual start produced a slow, confusing engine error
					several seconds later. Pressing this produces an immediate
					message beside the graph it is about.
				-->
				<NcButton v-if="addStep && editingShown && !inList"
					data-testid="flow-add-step"
					@click="stepPickerOpen = true">
					<template #icon>
						<Plus :size="20" />
					</template>
					{{ t('nextcloud-vue', 'Add a step') }}
				</NcButton>
				<!-- Disabled on a locked graph, which is a published or deprecated
				     flow and now also a version snapshot. It was enabled on both
				     before: pressing it on a published flow spent a request to be
				     told no, and pressing it on a snapshot would have written the
				     snapshot over the live flow. The store refuses the snapshot case
				     outright; this is the half that says so before the click. -->
				<NcButton v-if="toolbarActions"
					variant="primary"
					:disabled="store.saving || !store.flow.name || store.graphLocked"
					:title="saveDisabledReason"
					data-testid="flow-save-button"
					@click="onSaveClick">
					<template #icon>
						<NcLoadingIcon v-if="store.saving" :size="20" />
						<ContentSave v-else :size="20" />
					</template>
					{{ t('nextcloud-vue', 'Save') }}
				</NcButton>
				<NcButton v-if="toolbarActions"
					:disabled="store.running || !store.flow.id || !hasManualStart"
					:title="runDisabledReason"
					data-testid="flow-run-button"
					@click="onRunClick">
					<template #icon>
						<Play :size="20" />
					</template>
					{{ t('nextcloud-vue', 'Run') }}
				</NcButton>
				<NcButton v-if="toolbarActions"
					variant="tertiary"
					:disabled="store.checking || !store.nodes.length"
					@click="store.check()">
					<template #icon>
						<NcLoadingIcon v-if="store.checking" :size="20" />
						<CheckDecagram v-else :size="20" />
					</template>
					{{ t('nextcloud-vue', 'Check') }}
				</NcButton>
				<NcButton v-if="editingShown && !inList"
					variant="tertiary"
					:disabled="!store.nodes.length"
					:aria-label="t('nextcloud-vue', 'Arrange steps automatically')"
					:title="t('nextcloud-vue', 'Arrange steps automatically')"
					@click="store.autoSort()">
					<template #icon>
						<SortVariant :size="20" />
					</template>
				</NcButton>
				<!-- Undo has a BUTTON as well as Ctrl+Z. A shortcut nobody is told
				     about is a feature only its author has: the affordance is what
				     tells a user the canvas is safe to experiment on. -->
				<NcButton v-if="editingShown"
					variant="tertiary"
					:disabled="!store.canUndo"
					:aria-label="t('nextcloud-vue', 'Undo the last change')"
					:title="t('nextcloud-vue', 'Undo the last change')"
					@click="store.undo()">
					<template #icon>
						<UndoVariant :size="20" />
					</template>
				</NcButton>
			</template>

			<!-- What the toolbar says instead: a run is being opened. Silence
			     here would leave the strip empty apart from the zoom controls,
			     and an empty toolbar reads as a broken page rather than as a
			     page mid-load. -->
			<span v-else class="cn-flow-detail__toolbar-status" data-testid="flow-toolbar-opening-run">
				<NcLoadingIcon :size="20" />
				{{ t('nextcloud-vue', 'Opening the run') }}
			</span>

			<div v-if="!inList" class="cn-flow-detail__toolbar-group">
				<NcButton variant="tertiary"
					:disabled="zoom <= minZoom"
					:aria-label="t('nextcloud-vue', 'Zoom out')"
					@click="zoomBy(-0.1)">
					<template #icon>
						<Minus :size="20" />
					</template>
				</NcButton>
				<NcButton variant="tertiary"
					:aria-label="t('nextcloud-vue', 'Reset zoom from {percent}%', { percent: Math.round(zoom * 100) })"
					@click="zoomTo(1)">
					{{ Math.round(zoom * 100) }}%
				</NcButton>
				<NcButton variant="tertiary"
					:disabled="zoom >= maxZoom"
					:aria-label="t('nextcloud-vue', 'Zoom in')"
					@click="zoomBy(0.1)">
					<template #icon>
						<Plus :size="20" />
					</template>
				</NcButton>
			</div>

			<!-- @slot toolbar-end What a host adds at the end of the toolbar (the board's validity pill and panel toggle). -->
			<slot name="toolbar-end" />

			<!-- The way back to a closed sidebar has to live OUTSIDE it. -->
			<NcButton v-if="!store.sidebarOpen"
				variant="tertiary"
				:aria-label="t('nextcloud-vue', 'Show the flow controls')"
				:title="t('nextcloud-vue', 'Show the flow controls')"
				@click="store.sidebarOpen = true">
				<template #icon>
					<DockRight :size="20" />
				</template>
			</NcButton>
		</div>

		<!-- A node type whose configuration IS another product surface gets
		     that surface as its editor (the registry); everything else gets
		     the generic form. Same draft contract either way. -->
		<component :is="nodeEditorComponent" v-if="store.editingNodeId !== null" />

		<!-- EVERYTHING THE EDITOR HAS TO SAY, IN ONE PLACE, ON THE CANVAS.

		     Refusals and standing conditions both. They used to be spread over
		     two sidebar tabs and two cards here, and the one an author most
		     needed — "this version is published, your step was not added" —
		     was the furthest away: top of the Steps tab, above a scrolling
		     palette, on the other side of the screen from the click. -->
		<CnFlowCanvasMessages :messages="canvasMessages"
			@dismiss="dismissCanvasMessage"
			@action="runCanvasMessageAction" />

		<!-- Edges are Vue Flow's now. The hand-drawn `#edge` slot and its
		     orthogonal `edgePath()` are gone: Vue Flow routes and arrows edges
		     itself, and it measures the rendered node instead of being told a
		     `nodeWidth`/`nodeHeight` to guess the centre from. -->
		<!-- Run state travels ON the edge records, through the canvas's
		     existing `edges` prop: Vue Flow applies an edge's `class` to the
		     line it draws, so the canvas itself stays a geometry-only renderer
		     with no status concept (ADR-065). -->
		<CnFlowStepList v-if="inList"
			:readonlySteps="readonlySteps"
			:stepState="listStepState"
			@add="stepPickerOpen = true"
			@edit="onListEdit" />
		<CnGraphCanvas
			v-else
			ref="canvas"
			:nodes="canvasNodes"
			:edges="canvasEdgesWithRunState"
			:minZoom="minZoom"
			:maxZoom="maxZoom"
			:fitMaxZoom="fitMaxZoom"
			:fitInset="fitInset"
			:showControls="!floating"
			@zoomChange="zoom = $event"
			@nodeSelect="onNodeSelect"
			@nodeActivate="onNodeActivate"
			@nodeMenu="onNodeMenu"
			@edgeSelect="onEdgeSelect"
			@edgeLabelClick="onEdgeLabelClick"
			@edgeLabelContext="onEdgeLabelContext"
			@edgeLabelMove="onEdgeLabelMove"
			@canvasClick="onCanvasClick"
			@nodesChange="onNodesChange"
			@nodeRemove="store.removeNode($event)"
			@connect="store.connect($event)"
			@canvasDrop="onCanvasDrop">
			<!-- The step's own chrome. `node.data` carries the flow node, because
			     Vue Flow's `type` selects a COMPONENT while the flow's own type
			     is domain data — conflating the two would make every new step
			     type need a registered component before it could render at all. -->
			<template #node="{ node }">
				<div
					class="cn-flow-detail__node"
					:class="[
						`cn-flow-detail__node--${typeSlug(node.data.stepType)}`,
						`cn-flow-detail__node--role-${store.roleOfNodeType(node.data.stepType)}`,
						{ 'cn-flow-detail__node--unknown': isUnknown(node.data.stepType) },
						runStateOf(node.id) ? `cn-flow-detail__node--run-${runStateOf(node.id)}` : null,
						{ 'cn-flow-detail__node--joined': node.data.joined },
					]"
					@dblclick.stop="store.editingNodeId = node.id">
					<template v-if="floating">
						<CnFlowStepChip :category="categoryOf(node.data.stepType)" :role="store.roleOfNodeType(node.data.stepType)" />
						<span class="cn-flow-detail__node-text">
							<span class="cn-flow-detail__node-title" data-testid="flow-node-title">{{ floatingTitle(node) }}</span> <span
								v-if="floatingLine(node)"
								class="cn-flow-detail__node-line"
								data-testid="flow-node-line">{{ floatingLine(node) }}</span>
						</span> <span
							v-if="runStateOf(node.id)"
							class="cn-flow-detail__node-status"
							:class="`cn-flow-detail__node-status--${runStateOf(node.id)}`"
							data-testid="flow-node-status">{{ runStateLabel(runStateOf(node.id)) }}</span>
					</template>
					<template v-else>
						<!-- ONE SPACE BETWEEN THE LINES, ON THE SAME LINE AS THE TAGS
					     (`</span> <span`). The template drops whitespace that
					     holds a line break, so the node's text would read "Edit
					     fieldsLonely" and not match its accessible name (WCAG
					     2.5.3). The column layout renders none of these spaces.

					     The run state is IN WORDS at the end, next to the colour.
					     A state told by colour alone is invisible to anyone who
					     cannot tell the colours apart (WCAG 1.4.1), so every
					     coloured node also says what it is. -->
						<template v-if="node.data.badge">
							<span class="cn-flow-detail__node-label">{{ node.data.label }}</span> <CnStatusBadge
								class="cn-flow-detail__node-badge"
								:label="node.data.badge.label"
								:variant="node.data.badge.variant || 'default'"
								size="small" />
						</template>
						<template v-else-if="node.data.named">
							<span class="cn-flow-detail__node-kind">{{ typeLabel(node.data.stepType) }}</span> <span
								class="cn-flow-detail__node-type">{{ node.data.label }}</span> <span
								v-if="node.data.summary"
								class="cn-flow-detail__node-label">{{ node.data.summary }}</span>
						</template>
						<template v-else>
							<span class="cn-flow-detail__node-type">{{ typeLabel(node.data.stepType) }}</span> <span
								class="cn-flow-detail__node-label">{{ node.data.label }}</span>
						</template> <span
							v-if="node.data.joined"
							class="cn-flow-detail__node-join"
							data-testid="flow-node-join">
							{{ t('nextcloud-vue', 'Waits for all paths') }}
						</span> <span
							v-if="node.data.formDrift && node.data.formDrift.length"
							class="cn-flow-detail__node-warning"
							data-testid="flow-node-form-drift"
							:title="t('nextcloud-vue', 'A field this step asks for is no longer available in the schema.')">
							{{ t('nextcloud-vue', 'Form out of date') }}
						</span> <span
							v-if="isUnknown(node.data.stepType)"
							class="cn-flow-detail__node-warning"
							:title="t('nextcloud-vue', 'The engine does not know this node type, so this step will fail when the flow runs.')">
							{{ t('nextcloud-vue', 'Unknown step') }}
						</span> <span
							v-if="runLinesOf(node.id)"
							class="cn-flow-detail__node-count"
							:class="`cn-flow-detail__node-count--${runStateOf(node.id)}`"
							:aria-label="runLinesLabel(node.id)"
							data-testid="flow-node-log-count">
							{{ runLinesOf(node.id) }}
						</span> <span
							v-if="runStateOf(node.id)"
							class="cn-flow-detail__node-run"
							:class="`cn-flow-detail__node-run--${runStateOf(node.id)}`">
							{{ runStateLabel(runStateOf(node.id)) }}
						</span>
					</template>
				</div>
			</template>

			<!-- A connection's own name, on the connection, else its condition in
			     words when the host asks for that (`edgeConditions`).

			     Rendered only when there is text: CnFlowEdge gates the label
			     control on what this slot RENDERS, not on whether it exists, so
			     an unnamed line draws no empty chip. -->
			<template #edge-label="{ edge }">
				<template v-if="edgeText(edge)">
					{{ edgeText(edge) }}
				</template>
			</template>

			<!-- A "+" on every line: it opens the picker aimed between the two
			     steps, and it is a drop target for a card dragged out of it. -->
			<template v-if="placing" #edge-adornment="{ edge }">
				<button v-if="lineOf(edge.id)"
					type="button"
					class="cn-flow-detail__plus"
					:class="{ 'cn-flow-detail__plus--target': dropTarget === edge.id }"
					:aria-label="t('nextcloud-vue', 'Add a step between {from} and {to}', { from: nameOfId(lineOf(edge.id).source), to: nameOfId(lineOf(edge.id).target) })"
					:title="t('nextcloud-vue', 'Add a step here')"
					data-testid="flow-edge-plus"
					@click.stop="openPicker({ kind: 'edge', source: lineOf(edge.id).source, target: lineOf(edge.id).target })"
					@dragover.prevent.stop="dropTarget = edge.id"
					@dragleave="dropTarget = null"
					@drop.prevent.stop="dropOn({ kind: 'edge', source: lineOf(edge.id).source, target: lineOf(edge.id).target })">
					<Plus :size="16" />
				</button>
			</template>

			<!-- A "+" under every step nothing follows yet (an end step closes
			     the flow, so it gets none). -->
			<template v-if="placing" #overlay="{ boxOf }">
				<EdgeLabelRenderer>
					<template v-for="loose in looseSteps" :key="loose.id">
						<button v-if="boxOf(loose.id)"
							type="button"
							class="cn-flow-detail__plus cn-flow-detail__plus--after"
							:class="{ 'cn-flow-detail__plus--target': dropTarget === `after:${loose.id}` }"
							:style="afterPlusStyle(boxOf(loose.id))"
							:aria-label="t('nextcloud-vue', 'Add a step after {name}', { name: nameOfId(loose.id) })"
							:title="t('nextcloud-vue', 'Add a step here')"
							data-testid="flow-after-plus"
							@click.stop="openPicker({ kind: 'after', node: loose.id })"
							@dragover.prevent.stop="dropTarget = `after:${loose.id}`"
							@dragleave="dropTarget = null"
							@drop.prevent.stop="dropOn({ kind: 'after', node: loose.id })">
							<Plus :size="16" />
						</button>
					</template>
				</EdgeLabelRenderer>
			</template>
		</CnGraphCanvas>

		<!-- The step's own actions, at the step. Selecting a node used to only
		     fill the sidebar, so Edit / Copy / Delete lived in another panel —
		     or nowhere, for Copy. The canvas is where the graph is manipulated,
		     so the actions on a step belong on the step. -->
		<CnContextMenu
			v-model:open="nodeMenuOpen"
			:actions="nodeMenuActions"
			:targetItem="nodeMenuTarget"
			@close="closeNodeMenu" />

		<!-- The line's own actions, at the line. A connection was the one thing
		     on this canvas that could be drawn and then never touched again:
		     selecting it did nothing at all, so there was no way to rename it,
		     re-route it, or remove it short of deleting a step. -->
		<CnContextMenu
			v-model:open="edgeMenuOpen"
			:actions="edgeMenuActions"
			:targetItem="edgeMenuTarget"
			@close="closeEdgeMenu" />

		<CnFlowEdgeEditModal v-if="store.editingEdge !== null" />

		<!-- 🔴 A LOADING STATE FIRST, BECAUSE THE EMPTY ONE IS AN ANSWER.

		     "No steps yet" used to render on `nodes.length === 0` alone, which is
		     also true of a flow that has not arrived yet. So the canvas told a
		     visitor following a run link that the flow had no steps, while it was
		     still fetching the flow, the run and the graph that run executed. It
		     is the worst shape an empty state can have: a finished-looking answer
		     that is indistinguishable from the real one, so nobody waits and
		     nobody reloads.

		     `store.canvasLoading` spans all three requests. `store.loading` does
		     not: it is set around the flow LIST call only. -->
		<NcEmptyContent
			v-if="store.canvasLoading"
			class="cn-flow-detail__empty"
			data-testid="flow-canvas-loading"
			:name="loadingName"
			:description="loadingDescription">
			<template #icon>
				<NcLoadingIcon :size="20" />
			</template>
		</NcEmptyContent>
		<div v-else-if="floating && store.nodes.length === 0 && !inList"
			class="cn-flow-detail__start"
			data-testid="flow-canvas-empty"
			@dragover.prevent
			@drop.prevent="dropOn(null)">
			<span class="cn-flow-detail__start-icon" aria-hidden="true">
				<LightningBolt :size="22" />
			</span>
			<h2 class="cn-flow-detail__start-title">
				{{ t('nextcloud-vue', 'Begin with a trigger') }}
			</h2>
			<p class="cn-flow-detail__start-text">
				{{ t('nextcloud-vue', 'Choose what starts the flow: a record that changes, a moment, or a call from outside.') }}
			</p>
			<NcButton v-if="editingShown"
				variant="primary"
				data-testid="flow-start-add"
				@click="openPicker(null)">
				<template #icon>
					<Plus :size="20" />
				</template>
				{{ t('nextcloud-vue', 'Add a step') }}
			</NcButton>
			<p class="cn-flow-detail__start-hint">
				{{ t('nextcloud-vue', 'Or drag a step from the picker here.') }}
			</p>
		</div>
		<NcEmptyContent
			v-else-if="store.nodes.length === 0 && !inList"
			class="cn-flow-detail__empty"
			data-testid="flow-canvas-empty"
			:name="t('nextcloud-vue', 'No steps yet')"
			:description="t('nextcloud-vue', 'Add a step from the sidebar to start building this flow.')">
			<template #icon>
				<Sitemap :size="20" />
			</template>
		</NcEmptyContent>
		<CnFlowStepPickerModal v-if="stepPickerOpen"
			:append="inList"
			:docked="floating && !inList"
			:targetText="pickerTargetText"
			@close="closePicker" />
	</div>
</template>

<script>
import axios from '@nextcloud/axios'
import { translatePlural as n, translate as t } from '@nextcloud/l10n'
import { generateUrl } from '@nextcloud/router'
import { NcButton, NcEmptyContent, NcLoadingIcon } from '@nextcloud/vue'
import { EdgeLabelRenderer } from '@vue-flow/core'
import CheckDecagram from 'vue-material-design-icons/CheckDecagram.vue'
import ContentPaste from 'vue-material-design-icons/ContentPaste.vue'
import ContentSave from 'vue-material-design-icons/ContentSave.vue'
import DockRight from 'vue-material-design-icons/DockRight.vue'
import FitToScreenOutline from 'vue-material-design-icons/FitToScreenOutline.vue'
import LightningBolt from 'vue-material-design-icons/LightningBolt.vue'
import Minus from 'vue-material-design-icons/Minus.vue'
import Play from 'vue-material-design-icons/Play.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import RedoVariant from 'vue-material-design-icons/RedoVariant.vue'
import Sitemap from 'vue-material-design-icons/Sitemap.vue'
import SortVariant from 'vue-material-design-icons/SortVariant.vue'
import UndoVariant from 'vue-material-design-icons/UndoVariant.vue'
import VectorCurve from 'vue-material-design-icons/VectorCurve.vue'
import VectorLine from 'vue-material-design-icons/VectorLine.vue'
import VectorPolyline from 'vue-material-design-icons/VectorPolyline.vue'
import CnFlowEdgeEditModal from '../../dialogs/CnFlowEdgeEditModal.vue'
import CnFlowNodeEditModal from '../../dialogs/CnFlowNodeEditModal.vue'
import CnFlowStepPickerModal from '../../dialogs/CnFlowStepPickerModal.vue'
import CnContextMenu from '../CnContextMenu/CnContextMenu.vue'
import CnGraphCanvas from '../CnGraphCanvas/CnGraphCanvas.vue'
import CnFlowCanvasMessages from './CnFlowCanvasMessages.vue'
import CnFlowStepChip from './CnFlowStepChip.vue'
import CnFlowStepList from './CnFlowStepList.vue'
import { useContextMenu } from '../../composables/useContextMenu.js'
import { DEFAULT_EDGE_LINE_TYPE, EDGE_LINE_TYPES } from '../../composables/useFlowEdgeStyles.js'
import { resolveFlowNodeEditor } from '../../composables/useFlowNodeEditors.js'
import { useFlowStore } from '../../composables/useFlowStore.js'
import { flowRunPicture } from '../../utils/flowRunPicture.js'
import { isFlowEndStop } from '../../utils/flowRunStatus.js'
import { taskFormDrift } from '../../utils/taskFormDrift.js'
import { CnStatusBadge } from '../CnStatusBadge/index.js'

/**
 * Which glyph stands for which router, in menu order.
 *
 * Components rather than CnIcon names: a line's shape has no ADR-077 semantic
 * concept behind it, and inventing one for three drawing options would put a
 * private entry into a fleet-wide vocabulary. Edit / Copy / Delete DO have
 * concepts, so those stay named — see `nodeMenuActions`.
 */
const LINE_TYPE_ICONS = {
	smoothstep: VectorPolyline,
	straight: VectorLine,
	default: VectorCurve,
}

/**
 * The catch-up pace for a live watch, per hop.
 *
 * The engine persists the log once per worker pass, so one poll can deliver
 * five steps at once. Draining them at ~320ms a hop makes a burst read as
 * five quick hops — not a teleport, and not a fabricated slow-motion "live"
 * feed the data does not contain.
 */
const RUN_CATCH_UP_HOP_MS = 320

/**
 * Replay pacing bounds. Replay timing is scaled from each step's REAL
 * `durationMs` — the only timing the log carries — and clamped so a
 * 40-minute wait step does not freeze the replay and a 3ms step is still
 * visible. Scaling real durations is presentation; inventing durations would
 * be fabrication — the clamp is the line between them.
 */
const REPLAY_HOP_MIN_MS = 200
const REPLAY_HOP_MAX_MS = 1500

/** The canvas messages a quiet run keeps: what went wrong with the run itself. */
/** The badge colour of a step's outcome in the list view. */
const RUN_STATE_VARIANTS = { active: 'info', done: 'success', warning: 'warning', failed: 'error', hold: 'warning', skipped: 'default' }

const QUIET_RUN_MESSAGES = ['flow-not-found', 'action-failed', 'run-graph-unsaved', 'run-graph-unreadable', 'run-skipped']

export default {
	name: 'CnFlowDetail',

	components: {
		CheckDecagram,
		CnFlowCanvasMessages,
		CnFlowEdgeEditModal,
		CnFlowNodeEditModal,
		CnFlowStepChip,
		CnFlowStepList,
		CnFlowStepPickerModal,
		CnContextMenu,
		CnGraphCanvas,
		CnStatusBadge,
		ContentSave,
		DockRight,
		EdgeLabelRenderer,
		FitToScreenOutline,
		LightningBolt,
		Minus,
		NcButton,
		NcEmptyContent,
		NcLoadingIcon,
		Play,
		Plus,
		RedoVariant,
		Sitemap,
		SortVariant,
		UndoVariant,
	},

	props: {
		/**
		 * Flow uuid from the route. The literal `new` starts a blank flow, so
		 * creating and editing share one page.
		 */
		id: {
			type: String,
			default: null,
		},

		/**
		 * The owning app id to scope to, and to stamp on a new flow.
		 */
		app: {
			type: String,
			default: null,
		},

		/**
		 * A run to open on arrival, from `?run=` on the URL.
		 *
		 * A run's own address (`/apps/openregister/flow-runs/{uuid}`) resolves
		 * the run, finds its flow and redirects to `/flows/{flowId}?run={uuid}`,
		 * so the run reaches the editor as a query rather than as a path. It is
		 * a PROP rather than a `$route` read: this is a library component, and a
		 * consumer mounting it outside a route must still be able to say which
		 * run to open.
		 */
		run: {
			type: String,
			default: '',
		},

		/**
		 * Which way the automatic layout runs: `right` (default) left to
		 * right, `down` top to bottom with branches side by side.
		 */
		layoutDirection: {
			type: String,
			default: 'right',
			validator: (value) => ['right', 'down'].includes(value),
		},

		/**
		 * The most the first fit may zoom in. 0 lets it zoom to `maxZoom`; 1
		 * keeps a small graph at its own size instead of blowing it up.
		 */
		fitMaxZoom: {
			type: Number,
			default: 0,
		},

		/**
		 * Pixels per side that the host's chrome covers over the canvas, or a
		 * function returning them; passed to CnGraphCanvas `fitInset`.
		 */
		fitInset: {
			type: [Object, Function],
			default: null,
		},

		/**
		 * Draw each step as a card: its name, then the pill this function
		 * returns for the step (`{ label, variant }`, or null for none), in
		 * place of the type line. The board's card look passes it (DqFlow).
		 */
		nodeBadge: {
			type: Function,
			default: null,
		},

		/**
		 * Show Save, Run and Check in the canvas toolbar. Off when the host
		 * draws them itself, as the board look does in its page header.
		 */
		toolbarActions: {
			type: Boolean,
			default: true,
		},

		/**
		 * Show an open run without editing chrome: no add, arrange or undo
		 * buttons, and none of the editor's lock, version or setup notices.
		 * The board look passes it (PqFlowRun).
		 */
		quietRun: {
			type: Boolean,
			default: false,
		},

		/**
		 * Show "Add a step" in the canvas toolbar. Off when the host draws a
		 * palette beside the canvas.
		 */
		addStep: {
			type: Boolean,
			default: true,
		},

		/**
		 * Write a line's condition on the line when it has no name of its own
		 * ("amount is more than 1000"). Manifest key `config.edgeConditions`.
		 */
		edgeConditions: {
			type: Boolean,
			default: false,
		},

		/**
		 * What edits the flow: `canvas` draws the graph, `list` the trigger and
		 * the steps in order. Both edit the one flow in the store.
		 */
		view: {
			type: String,
			default: 'canvas',
		},

		/**
		 * The host shows the selected step in a panel of its own, so Edit in
		 * the list view selects the step instead of opening the step dialog.
		 */
		stepPanel: {
			type: Boolean,
			default: false,
		},

		/**
		 * The ids of the steps the viewer can only read, for the list view.
		 */
		readonlySteps: {
			type: Array,
			default: () => [],
		},

		/**
		 * Draw the canvas as the whole page (board OrFlow): the controls are
		 * one cluster at the bottom right (undo, redo, arrange, zoom, fit), a
		 * step is an icon chip, a title and one line, ports show on the
		 * selected step only, every line and every loose step carries a "+"
		 * that opens the step picker docked on the left aimed at that spot,
		 * and an empty flow invites a trigger.
		 */
		floating: {
			type: Boolean,
			default: false,
		},
	},

	emits: ['save', 'run'],

	setup() {
		const {
			isOpen: nodeMenuOpen,
			targetItem: nodeMenuTarget,
			open: openNodeMenu,
			close: closeNodeMenu,
		} = useContextMenu()

		// A SECOND instance, not a shared one. Both menus position themselves by
		// writing cursor coordinates onto the document, and a single instance
		// re-targeted between a node and a line would carry the previous
		// target's actions for as long as the reopen took.
		const {
			isOpen: edgeMenuOpen,
			targetItem: edgeMenuTarget,
			open: openEdgeMenu,
			close: closeEdgeMenu,
		} = useContextMenu()

		return {
			store: useFlowStore(),
			nodeMenuOpen,
			nodeMenuTarget,
			openNodeMenu,
			closeNodeMenu,
			edgeMenuOpen,
			edgeMenuTarget,
			openEdgeMenu,
			closeEdgeMenu,
		}
	},

	data() {
		return {
			// The trigger's schema, loaded to check user-task forms against.
			subjectSchema: null,
			// The step picker replaced the sidebar palette; it is a modal, so
			// its open state is the editor's rather than the sidebar's.
			stepPickerOpen: false,
			// The "+" a dragged card is over, highlighted as the drop target.
			dropTarget: null,
			// Zoom is owned here, not by the canvas: a consumer that does not
			// bind it pins the canvas at 1 and silently kills the wheel gesture.
			zoom: 1,
			minZoom: 0.3,
			maxZoom: 2,

			// The run animator: everything about HOW the watched or replayed
			// run paints onto the canvas. The store exposes facts (the run,
			// its ordered steps, which are new); the timeline lives here, the
			// only place that knows what a hop looks like.
			//
			// Derived per-node/per-edge classes come out of `runNodeStates`
			// and `canvasEdgesWithRunState`; this object is the cursor those
			// computeds derive from.
			runAnimation: {
				// 'watch', 'replay', or null while no run is on the canvas.
				mode: null,

				// Steps delivered but not yet animated. The engine persists
				// the log once per worker pass, so steps arrive in BURSTS;
				// the queue drains strictly in log order at a bounded pace —
				// never interpolated fake timing to look "live".
				queue: [],

				// How many steps have been animated. Zero with an active run
				// is the anticipation state: the start nodes pulse, because
				// pretending a specific step is executing would be a lie.
				playedCount: 0,

				// The node whose step is being animated right now (halo), and
				// the last node a step matched (the run's frontier).
				currentNodeId: null,
				lastNodeId: null,

				// The drawn line being traced this hop, and the lines already
				// walked (they keep a quiet success stroke).
				traceLineId: null,
				tracedLineIds: [],

				// Residue: nodes whose steps completed, failed, or suspended.
				doneNodeIds: [],
				failedNodeIds: [],
				holdNodeIds: [],

				// Transitions the log names that match NO canvas node — the
				// flow was edited since the run. Skipped and surfaced, never
				// remapped onto the nearest card.
				skippedTransitions: [],

				// The hop timer. One at a time: a hop schedules the next.
				timer: null,
			},

			// How many of `store.watchedSteps` this animator has consumed.
			// Index-diffing on the consumer side too, so a poll that delivers
			// nothing new enqueues nothing twice.
			runConsumed: 0,

			// Whether the author closed the "steps skipped" message for the
			// run currently on the canvas. Reset with the animator, so the
			// next run says it again: it is a fact about THAT run, not a
			// preference.
			runSkipDismissed: false,
		}
	},

	computed: {
		/**
		 * @return {boolean} Whether the list view is on screen in place of the canvas.
		 */
		inList() {
			return this.view === 'list'
		},

		/**
		 * Whether a run named by the URL is still being opened.
		 *
		 * The window this component used to spend in flow-edit mode. It starts
		 * in `created()`, before the first paint, and ends when the run, its
		 * objects and the graph it executed have all come back.
		 *
		 * @return {boolean} True while the run is being fetched.
		 */
		openingRun() {
			return this.store.openingRunUuid !== null
		},

		/**
		 * Whether the toolbar's editing buttons are drawn: not while a quiet
		 * run is open.
		 *
		 * @spec openspec/specs/flow-board/spec.md#requirement-a-run-on-a-board-flow-page-shows-no-editing-chrome
		 * @return {boolean}
		 */
		editingShown() {
			return !(this.quietRun && this.store.inRunView)
		},

		/**
		 * What the toolbar calls itself.
		 *
		 * A screen reader reaching a toolbar labelled "Flow editor" on a page
		 * that is about to be a read-only run has been told the wrong thing,
		 * and it is the only label the strip has.
		 *
		 * @return {string} The toolbar's accessible name.
		 */
		toolbarLabel() {
			return this.openingRun
				? this.t('nextcloud-vue', 'Flow run')
				: this.t('nextcloud-vue', 'Flow editor')
		},

		/**
		 * The heading of the canvas loading state.
		 *
		 * Two sentences rather than one generic "Loading", because the two
		 * cases are reached by different links and a reader who followed a run
		 * link needs to see that the run is what is coming.
		 *
		 * @return {string} The heading.
		 */
		loadingName() {
			return this.store.inRunView
				? this.t('nextcloud-vue', 'Opening the run')
				: this.t('nextcloud-vue', 'Loading the flow')
		},

		/**
		 * @return {string} The line under the canvas loading heading.
		 */
		loadingDescription() {
			return this.store.inRunView
				? this.t('nextcloud-vue', 'Reading the run and the graph it used.')
				: this.t('nextcloud-vue', 'Reading the steps of this flow.')
		},

		/**
		 * Whether the graph carries a step that says a person starts this flow.
		 *
		 * Running by hand is not a property of the flow row, it is a step on
		 * the canvas: `openregister.trigger-manual`. A flow whose only way in
		 * is an object event or a schedule has no entry point a person can
		 * take, so pressing Run would ask the engine to start something the
		 * graph does not describe — and the engine refuses it, several
		 * seconds later, in words about nodes rather than about the button
		 * that was pressed.
		 *
		 * @return {boolean} Whether a manual trigger step is present.
		 */
		hasManualStart() {
			return this.store.nodes.some((node) => node?.type === 'openregister.trigger-manual')
		},

		/**
		 * Why Run is unavailable, or null when it is available.
		 *
		 * One title covering both reasons, in the order the author meets
		 * them: a flow has to exist before it can be started, and it has to
		 * have a way in before it can be started BY HAND. A disabled control
		 * that does not say why is the thing this whole message pass was
		 * about.
		 *
		 * @return {string|null} The explanation, or null.
		 */
		runDisabledReason() {
			if (!this.store.flow.id) {
				return this.t('nextcloud-vue', 'Save the flow before running it. The engine runs the stored flow, not the unsaved canvas.')
			}

			if (!this.hasManualStart) {
				return this.t('nextcloud-vue', 'Running by hand needs a manual start step. Add "When someone runs it" to the canvas.')
			}

			return null
		},

		/**
		 * Why Save is unavailable, as the button's title.
		 *
		 * A disabled control with no explanation is a dead end: the reader can
		 * see that saving is off and has nothing to act on. Both reasons here
		 * have a way out, so both name it.
		 *
		 * @return {string|null} The reason, or null when Save is available.
		 */
		saveDisabledReason() {
			if (this.store.viewingVersion !== null) {
				return this.t('nextcloud-vue', 'You are looking at a stored version. Go back to the flow to edit and save it.')
			}

			if (this.store.graphLocked) {
				return this.t('nextcloud-vue', 'A published flow cannot be edited. Create a draft to change it.')
			}

			return null
		},

		/**
		 * What can be done to a step, as CnContextMenu's action list.
		 *
		 * Built as a computed rather than a constant because the labels are
		 * translated, and `t()` must run after the locale is available.
		 *
		 * @return {Array<object>} The actions.
		 */
		nodeMenuActions() {
			return [
				{
					// ⚠️ THE VOCABULARY'S NAME, NOT THE GLYPH'S.
					//
					// `CnIcon` resolves a string against the ADR-077 semantic
					// vocabulary and falls back to a help-circle when it finds
					// nothing — SILENTLY, because an unknown name is
					// indistinguishable from a name nobody registered. This menu
					// asked for `Pencil` and `Delete`; the vocabulary publishes
					// `PencilOutline` and `DeleteOutline`. So two of the three
					// entries rendered a question mark, and `Copy` — whose name
					// happened to be right — rendered correctly, which is
					// exactly what made it read as a styling quirk rather than
					// as a lookup that failed.
					//
					// Named rather than imported so these stay tied to the
					// vocabulary: the point of ADR-077 is that Edit is the same
					// glyph in every app, and an import here would be a private
					// copy of that decision. Guarded by
					// tests/components/CnFlowMenuIcons.spec.js, which resolves
					// every name this menu uses and fails on the fallback.
					label: t('nextcloud-vue', 'Edit'),
					icon: 'PencilOutline',
					handler: (id) => {
						this.store.editingNodeId = id
					},
				},
				{
					label: t('nextcloud-vue', 'Copy'),
					icon: 'ContentCopy',
					handler: (id) => {
						this.store.copyNode(id)
					},
				},
				{
					label: t('nextcloud-vue', 'Delete'),
					icon: 'DeleteOutline',
					destructive: true,
					handler: (id) => {
						this.store.removeNode(id)
					},
				},
			]
		},

		/**
		 * What can be done to a connection, as CnContextMenu's action list.
		 *
		 * The three routers are FLAT entries rather than a submenu: CnContextMenu
		 * has a custom-panel path, and it has no consumer anywhere in this
		 * library — shipping a context menu on an untested code path to save
		 * two rows is a poor trade. The router the line already uses is
		 * disabled, with a `title` saying why, so the menu states the current
		 * value instead of hiding it behind a click.
		 *
		 * `targetItem` is `{source, target}` — see `useFlowStore.editingEdge`
		 * for why a line is identified by its endpoints and never by its id.
		 *
		 * @return {Array<object>} The actions.
		 */
		edgeMenuActions() {
			const styleActions = EDGE_LINE_TYPES.map((style) => ({
				label: style.label(),
				icon: LINE_TYPE_ICONS[style.id],
				disabled: (line) => this.lineTypeOf(line) === style.id,
				title: (line) => (
					this.lineTypeOf(line) === style.id
						? t('nextcloud-vue', 'This line is already drawn this way.')
						: null
				),
				handler: (line) => {
					this.store.setEdgeFields({
						source: line.source,
						target: line.target,
						fields: { lineType: style.id },
					})
				},
			}))

			return [
				{
					label: t('nextcloud-vue', 'Edit label'),
					icon: 'PencilOutline',
					handler: (line) => {
						this.store.editingEdge = { source: line.source, target: line.target }
					},
				},
				...styleActions,
				{
					// A connection has no useful DUPLICATE — two records with the
					// same endpoints draw on top of each other and `connect()`
					// refuses the second — so Copy takes the part of a line that
					// IS worth repeating: its label and its router.
					label: t('nextcloud-vue', 'Copy'),
					icon: 'ContentCopy',
					handler: (line) => {
						this.store.copyEdgeStyle({ source: line.source, target: line.target })
					},
				},
				{
					label: t('nextcloud-vue', 'Paste style'),
					icon: ContentPaste,
					visible: () => this.store.edgeStyleClipboard !== null,
					handler: (line) => {
						this.store.pasteEdgeStyle({ source: line.source, target: line.target })
					},
				},
				{
					label: t('nextcloud-vue', 'Delete'),
					icon: 'DeleteOutline',
					destructive: true,
					handler: (line) => {
						this.store.removeEdge({ source: line.source, target: line.target })
					},
				},
			]
		},

		/**
		 * The flow's steps in Vue Flow's node shape.
		 *
		 * The mapping lives here rather than in the store because the store owns
		 * the FLOW DOCUMENT — the thing that gets saved — and a canvas library's
		 * node shape is a rendering concern. Pushing `position` into the store
		 * would make the persisted document carry a dependency's vocabulary.
		 *
		 * `type` is pinned to `'default'` so every step renders through
		 * CnFlowNode, and the flow's own type travels in `data.stepType`. Vue
		 * Flow's `type` selects a COMPONENT; conflating it with the domain type
		 * would mean a new step type could not render at all until someone
		 * registered a component for it — exactly the "unknown step" case this
		 * component exists to display gracefully.
		 *
		 * @return {Array<object>} Vue Flow nodes.
		 */
		/**
		 * @return {boolean} Whether the "+" places are offered: a floating canvas the viewer may edit.
		 */
		placing() {
			return this.floating && this.editingShown && !this.inList && !this.store.inRunView && !this.store.graphLocked
		},

		/**
		 * The steps nothing follows yet, which carry a "+" under them; an end
		 * step closes the flow and gets none.
		 *
		 * @return {Array<object>} The nodes.
		 */
		looseSteps() {
			const sourced = new Set(this.store.canvasEdges.map((line) => line.source))

			return (this.store.nodes || []).filter((node) => !sourced.has(node.id) && this.store.roleOfNodeType(node.type) !== 'end')
		},

		/**
		 * @return {string} Where the picker places the step, in words.
		 */
		pickerTargetText() {
			const aim = this.store.stepTarget
			if (aim?.kind === 'edge') {
				return this.t('nextcloud-vue', 'Between {from} and {to}', { from: this.nameOfId(aim.source), to: this.nameOfId(aim.target) })
			}
			if (aim?.kind === 'after') {
				return this.t('nextcloud-vue', 'After the step {name}', { name: this.nameOfId(aim.node) })
			}

			return this.store.paletteDragType !== null ? this.t('nextcloud-vue', 'Drag to a line, a plus or an empty spot') : ''
		},

		canvasNodes() {
			// WHICH STEPS A LINE ACTUALLY TOUCHES, measured once per render
			// rather than once per node: `canvasEdges` expands the document's
			// list dialects (`{from: 'a', to: ['b','c']}`) into one line per
			// pair, and re-walking it inside the map below would be quadratic on
			// a graph large enough to care.
			const targeted = new Set()
			const sourced = new Set()
			for (const line of this.store.canvasEdges) {
				targeted.add(line.target)
				sourced.add(line.source)
			}

			return (this.store.nodes || []).map((node) => ({
				id: node.id,
				type: 'default',
				// BOTH SPELLINGS, for the same reason removeNode() reads both
				// edge spellings: `position: {x, y}` is what the SERVER stores,
				// and flat `x`/`y` is what addNode()/moveNode() write in memory.
				//
				// Reading only `node.x` meant `Number(undefined) || 0` for every
				// node of every PERSISTED flow — so a saved flow reloaded with
				// all of its nodes stacked at the origin, on top of each other.
				// A new flow looked fine because its nodes had never been
				// through the server. Measured on a live instance: of 100 stored
				// flows sampled, NOT ONE had a flat `x`/`y` node; a 76-node flow
				// reloaded with all 76 at (0, 0).
				//
				// The pile is invisible rather than obviously wrong, which is
				// why this read as "the canvas renders nothing" instead of "the
				// layout is lost".
				position: {
					x: Number(node.x ?? node.position?.x) || 0,
					y: Number(node.y ?? node.position?.y) || 0,
				},
				data: {
					stepType: node.type,
					label: this.nodeLabel(node),
					ariaLabel: () => this.nodeAccessibleName(node),
					named: Boolean(this.nodeName(node)),
					summary: this.nodeSummary(node),
					badge: this.nodeBadge ? this.nodeBadge(node) : null,
					// A JOINED node waits for every incoming path; a merging one
					// continues on the first. Same shape, different meaning, so
					// the canvas says which.
					joined: node.join === true,
					ports: this.store.portsOfNode ? this.store.portsOfNode(node) : undefined,

					// A PORT THAT CANNOT BE CONNECTED IS NOT DRAWN.
					//
					// A run STARTS at a trigger, so an entry on one is an
					// affordance the engine will never honour; a run STOPS at an
					// end step, so an exit on one is the same lie in the other
					// direction. Both were being drawn on every node regardless
					// of role, which made the canvas claim a graph shape the
					// engine would refuse.
					//
					// Keyed on the CATALOGUE's role, like the accent colours
					// below — never on graph position, which once painted
					// unconnected steps green.
					hasTarget: this.store.roleOfNodeType(node.type) !== 'trigger',
					hasSource: this.store.roleOfNodeType(node.type) !== 'end',

					// Whether anything is actually wired to those ports. The
					// node paints an unconnected one as a warning, which is the
					// same finding `check()` returns — but at the port, where the
					// author can act on it, rather than as a node id in a card
					// on the other side of the screen.
					hasIncoming: targeted.has(node.id),
					hasOutgoing: sourced.has(node.id),

					// Declared form fields the subject schema dropped or hid.
					formDrift: this.formDriftOf(node),
				},
			}))
		},

		/**
		 * The editor for the node being edited: an app-registered one for its
		 * type when there is one, the generic dialog otherwise.
		 *
		 * @return {object} The component.
		 */
		nodeEditorComponent() {
			const type = this.store.editingNode?.type
			return (type && resolveFlowNodeEditor(type)) || CnFlowNodeEditModal
		},

		/**
		 * @return {string} The note-card type for the check verdict.
		 */
		checkCardType() {
			const result = this.store.checkResult
			if (!result) {
				return 'success'
			}
			if (result.valid === false) {
				return 'error'
			}

			return (result.warnings || []).length ? 'warning' : 'success'
		},

		/**
		 * @return {string} The one-line verdict.
		 */
		checkCardText() {
			const result = this.store.checkResult
			if (!result) {
				return ''
			}
			if (result.valid === false) {
				return result.message || this.t('nextcloud-vue', 'This flow cannot run yet.')
			}
			if ((result.warnings || []).length) {
				return this.t('nextcloud-vue', 'This flow can run, with warnings.')
			}

			return this.t('nextcloud-vue', 'This flow looks runnable.')
		},

		/**
		 * @return {Array<string>} The individual findings, readable.
		 */
		checkCardItems() {
			const result = this.store.checkResult
			if (!result) {
				return []
			}

			const describe = (finding) => {
				if (typeof finding === 'string') {
					return finding
				}

				const parts = [finding.message || finding.reason || '']
				if (finding.node) {
					parts.push(`(${finding.node})`)
				}

				return parts.filter(Boolean).join(' ')
			}

			return [
				...(result.blocking || []).map(describe),
				...(result.warnings || []).map(describe),
			].filter(Boolean)
		},

		/**
		 * What the run painted on each node, derived — never stored — from
		 * the animator's cursor and residue.
		 *
		 * Precedence: a failure is never painted over (`failed` wins), a hold
		 * is a state the user must notice (`hold` next), then the halo on the
		 * step being animated (`active`), then the quiet success accent on
		 * what completed (`done`).
		 *
		 * @return {{[key: string]: string}} Node id to run state.
		 */
		runNodeStates() {
			const anim = this.runAnimation
			if (this.runSettled) {
				return this.runPicture ? this.runPicture.states : {}
			}

			const states = {}

			for (const id of anim.doneNodeIds) {
				states[id] = 'done'
			}

			// The hold state: the last suspended step's node — and, when the
			// log lags behind a run that reports `suspended`, the marking's
			// places, which are node ids in the engine's workflow.
			const holdIds = [...anim.holdNodeIds]
			const run = this.store.watchedRun
			if (holdIds.length === 0
				&& anim.mode === 'watch'
				&& run?.status === 'suspended'
				&& run.marking !== null
				&& typeof run.marking === 'object') {
				for (const place of Object.keys(run.marking)) {
					if (this.store.nodes.some((node) => node.id === place)) {
						holdIds.push(place)
					}
				}
			}
			for (const id of holdIds) {
				states[id] = 'hold'
			}

			for (const id of anim.failedNodeIds) {
				states[id] = 'failed'
			}

			// The halo: the step being animated — or, on a live watch with the
			// queue drained, the run's frontier (its furthest logged node).
			// That frontier is what "where is my case" actually asks for.
			const suspended = anim.mode === 'watch' && run?.status === 'suspended'
			const current = anim.currentNodeId
				|| ((anim.mode === 'watch' && this.store.watchedRunActive && suspended === false)
					? anim.lastNodeId
					: null)
			if (current !== null && states[current] !== 'failed' && states[current] !== 'hold') {
				states[current] = 'active'
			}

			// Anticipation: the run says `running` (or `queued`) and the log
			// is still empty — a mid-pass poll returns exactly this. The start
			// nodes pulse; pretending a specific step is executing would
			// fabricate liveness the data does not contain.
			if (anim.mode === 'watch'
				&& this.store.watchedRunActive
				&& suspended === false
				&& anim.playedCount === 0
				&& anim.queue.length === 0) {
				for (const id of this.store.startNodeIds) {
					if (states[id] === undefined) {
						states[id] = 'active'
					}
				}
			}

			return states
		},

		/**
		 * Whether nothing is playing on the canvas, so an open run shows as it
		 * ended: no watch or replay, or a replay that played to its end.
		 *
		 * @return {boolean}
		 */
		runSettled() {
			const anim = this.runAnimation

			return anim.mode === null || (anim.mode === 'replay' && anim.timer === null && anim.queue.length === 0)
		},

		/**
		 * The open run over the graph on screen. None over unsaved changes:
		 * the log names the steps of the graph as it ran.
		 *
		 * @spec openspec/specs/flow-board/spec.md#requirement-a-run-on-the-canvas-shows-each-steps-outcome
		 * @return {object|null} The picture.
		 */
		runPicture() {
			const run = this.store.runDetail
			if (!this.store.inRunView || !run || this.store.dirty) {
				return null
			}

			return flowRunPicture(run, this.store.nodes, this.store.canvasEdges)
		},

		/**
		 * The canvas lines as the open run took them.
		 *
		 * @return {Array<object>} The lines.
		 */
		settledEdges() {
			const picture = this.runPicture
			if (!picture) {
				return this.store.canvasEdges
			}

			return this.store.canvasEdges.map((line) => {
				if (picture.taken.includes(line.id)) {
					return { ...line, class: 'cn-flow-detail__edge--run-taken' }
				}

				return picture.notTaken.includes(line.id) ? { ...line, class: 'cn-flow-detail__edge--run-not-taken' } : line
			})
		},

		/**
		 * The canvas edges with the run's classes on them.
		 *
		 * Vue Flow applies an edge record's `class` to the `<g>` it draws, so
		 * run state reaches the lines through the canvas's EXISTING `edges`
		 * prop — no prop, event or slot of CnGraphCanvas changes, and the
		 * canvas itself keeps knowing nothing about statuses (ADR-065).
		 *
		 * @return {Array<object>} The drawable lines, some carrying a class.
		 */
		canvasEdgesWithRunState() {
			const anim = this.runAnimation
			if (this.runSettled) {
				return this.settledEdges
			}

			return this.store.canvasEdges.map((line) => {
				if (line.id === anim.traceLineId) {
					return { ...line, class: 'cn-flow-detail__edge--run-tracing' }
				}
				if (anim.tracedLineIds.includes(line.id)) {
					return { ...line, class: 'cn-flow-detail__edge--run-traced' }
				}

				return line
			})
		},

		/**
		 * The transitions the run log named that match no canvas node, once
		 * each, for the warning card.
		 *
		 * @return {Array<string>} The unmatched transition names.
		 */
		skippedRunTransitions() {
			return [...new Set(this.runAnimation.skippedTransitions)]
		},

		/**
		 * What to show the user when a save or a run was refused.
		 *
		 * Prefers the API's own `error` field, because that is the sentence
		 * written for a person — "A flow needs a name." says what to do, where
		 * "Request failed with status code 400" does not.
		 *
		 * @return {string} The message.
		 */
		errorText() {
			const error = this.store.error
			if (!error) {
				return ''
			}

			return error?.response?.data?.error
				|| error?.response?.data?.message
				|| error?.message
				|| this.t('nextcloud-vue', 'The last action failed.')
		},

		/**
		 * What stops this flow from finishing, as one readable sentence.
		 *
		 * @return {string|null} The message, or null when nothing is missing.
		 */
		missingEndsMessage() {
			const missing = this.store.missingEnds
			if (missing.trigger && missing.end) {
				return this.t('nextcloud-vue', 'This flow has no trigger and no end step, so it cannot start or finish.')
			}
			if (missing.trigger) {
				return this.t('nextcloud-vue', 'This flow has no trigger, so nothing will start it.')
			}
			if (missing.end) {
				return this.t('nextcloud-vue', 'This flow has no end step, so a run can never finish.')
			}

			return null
		},

		/**
		 * What the server refused, and what to do about it.
		 *
		 * 🔑 SWITCHED ON THE `reason` FIELD, never on the message text. The two
		 * refusals an author meets want opposite actions — one needs a draft
		 * created, the other needs a version published — and matching on English
		 * prose is how a UI offers the wrong one.
		 *
		 * @return {string} The message.
		 */
		refusalText() {
			const reason = this.store.lifecycleRefusal?.reason
			const messages = {
				'version-immutable': this.t('nextcloud-vue', 'This version is published and cannot be changed. Create a draft to make changes; the published version keeps running until you publish the draft.'),
				'not-a-draft': this.t('nextcloud-vue', 'Only a draft version can be published.'),
				'not-published': this.t('nextcloud-vue', 'Only a published version can be deprecated.'),
				'no-published-version': this.t('nextcloud-vue', 'This flow has no published version, so it cannot run. Publish a version first.'),
				'dead-end': this.t('nextcloud-vue', 'This version cannot be published while a step has nowhere to send its work.'),
				'version-in-use': this.t('nextcloud-vue', 'This version cannot be removed while a run is still using it.'),
				'blocking-findings': this.t('nextcloud-vue', 'This version cannot be published while a step cannot run. Use Check to see which step and why.'),
				'unknown-changed-field': this.t('nextcloud-vue', 'This version cannot be published while a trigger watches a field its schema does not have. That trigger would never start.'),
				'runs-in-flight': this.t('nextcloud-vue', 'This flow cannot be deleted while one of its runs has not finished. Wait for the run to finish or cancel it first.'),
			}

			return messages[reason] || this.t('nextcloud-vue', 'That change was refused by the flow\'s current state.')
		},

		/**
		 * What the author needs to be told about this flow, right now.
		 *
		 * 🔴 THE `id` IS IDENTITY, AND THAT IS THE WHOLE ANTI-ACCUMULATION
		 * MECHANISM. Every source contributes at most one entry, so a refusal
		 * fired on five palette clicks is one card. Anything that wants to
		 * "add" a message adds it under an id that already means that thing.
		 *
		 * ⚠️ THE LOCK AND ITS REFUSAL SHARE ONE ID ON PURPOSE. A published flow
		 * already carries the standing `graph-locked` message before the author
		 * tries anything. When the try then happens and `pushUndo()` refuses it,
		 * a second card saying almost the same sentence would be the sidebar's
		 * old problem in a new place — so the refusal REPLACES the standing
		 * text instead. The wording changes, which is what makes the polite
		 * live region announce it again: an identical string re-set in a live
		 * region is not a change and most screen readers stay silent.
		 *
		 * @return {Array<object>} The messages for the canvas area.
		 */
		canvasMessages() {
			const messages = []
			const refusal = this.store.lifecycleRefusal
			const lockRefused = refusal?.reason === 'version-immutable'

			// The route named a flow that does not resolve. FIRST, and on its
			// own, because nothing else on this canvas is about anything: the
			// editor used to render an empty grid here, which is exactly what a
			// brand-new flow looks like, so a deleted flow and a blank one were
			// the same picture. Everything below concerns a flow that IS loaded,
			// so it is skipped rather than stacked underneath.
			if (this.store.notFound) {
				return [{
					id: 'flow-not-found',
					severity: 'error',
					text: this.t('nextcloud-vue', 'This flow could not be found. It may have been deleted, or you may not have access to it.'),
					dismissible: false,
				}]
			}

			// A save or a run the server refused outright. Its own sentence,
			// because "A flow needs a name." says what to do and "Request
			// failed with status code 400" does not.
			if (this.store.error) {
				messages.push({
					id: 'action-failed',
					severity: 'error',
					text: this.errorText,
					dismissible: true,
				})
			}

			// The published-is-immutable rule, stated before the author trips
			// over it and restated as a refusal when they do.
			if (this.store.graphLocked) {
				messages.push({
					id: 'graph-locked',
					severity: 'warning',
					text: lockRefused
						? this.refusalText
						: this.t('nextcloud-vue', 'This version is read-only. Create a draft to change its steps; the published version keeps running until you publish the draft.'),
					action: {
						label: this.t('nextcloud-vue', 'Create draft version'),
						disabled: this.store.transitioning,
					},
					// Only the refusal can be dismissed. The lock itself stays:
					// it is true until the author creates a draft.
					dismissible: lockRefused,
				})
			} else if (refusal) {
				// Every other refusal: publishing what is not a draft, running
				// a flow with no published version, and so on.
				messages.push({
					id: 'refused',
					severity: 'warning',
					text: this.refusalText,
					dismissible: true,
				})
			}

			if (this.missingEndsMessage) {
				messages.push({
					id: 'missing-ends',
					severity: 'error',
					text: this.missingEndsMessage,
					dismissible: false,
				})
			}

			// An empty catalogue means no step can be added at all. Distinct
			// from a request still in the air: both are an empty list, and only
			// one of them is a problem.
			if (!this.store.catalogLoading && !this.store.nodeCatalog.length) {
				messages.push({
					id: 'no-catalog',
					severity: 'warning',
					text: this.t('nextcloud-vue', 'The list of available steps could not be read, so no steps can be added. This does not mean the instance has none.'),
					dismissible: false,
				})
			}

			if (this.store.flow.enabled && !this.store.flow.owner) {
				messages.push({
					id: 'no-owner',
					severity: 'warning',
					text: this.t('nextcloud-vue', 'This flow has no owner yet, so a trigger will not start it. Saving it makes you its owner.'),
					dismissible: false,
				})
			}

			if (this.store.dirty) {
				messages.push({
					id: 'unsaved',
					severity: 'warning',
					text: this.t('nextcloud-vue', 'This flow has unsaved changes.'),
					dismissible: false,
				})
			}

			// The engine's verdict from the Check button.
			if (this.store.checkResult) {
				messages.push({
					id: 'check',
					severity: this.checkCardType,
					text: this.checkCardText,
					items: this.checkCardItems,
					dismissible: true,
				})
			}

			// WHICH GRAPH IS THIS? A reader inspecting a run has to be able to
			// answer that, and the answer is not always the same. Three states,
			// one of which is silence: the snapshot is up, or it is not up and
			// there is a reason, or no run is open at all.
			if (this.store.viewingVersion !== null) {
				messages.push({
					id: 'viewing-version',
					severity: 'info',
					text: this.t('nextcloud-vue', 'This is version {version} of the flow, the graph this run used. Go back to the flow to edit it.', { version: this.store.viewingVersion }),
					dismissible: false,
				})
			} else if (this.store.runGraphNotice?.reason === 'unsaved-edits') {
				messages.push({
					id: 'run-graph-unsaved',
					severity: 'warning',
					text: this.t('nextcloud-vue', 'This run used version {version} of the flow. You have unsaved changes, so it is replayed over your current graph instead. Save or undo your changes to see the graph it used.', { version: this.store.runGraphNotice.version }),
					dismissible: false,
				})
			} else if (this.store.runGraphNotice?.reason === 'unreadable') {
				messages.push({
					id: 'run-graph-unreadable',
					severity: 'warning',
					text: this.t('nextcloud-vue', 'Version {version} of this flow could not be read, so the run is replayed over the current graph. Read the run steps in the sidebar for what actually ran.', { version: this.store.runGraphNotice.version }),
					dismissible: false,
				})
			}

			// Steps the run log names that are not on this canvas any more.
			//
			// Never while the snapshot is up: the snapshot IS the graph the run
			// executed, so every step it names is on the canvas by construction.
			// Leaving the check running would only report a bug in the snapshot,
			// and it would report it in words that blame the reader's flow.
			if (this.store.viewingVersion === null && this.skippedRunTransitions.length && !this.runSkipDismissed) {
				messages.push({
					id: 'run-skipped',
					severity: 'warning',
					text: this.t('nextcloud-vue', 'Some steps of this run belong to nodes that are no longer on the canvas, so they were skipped: {nodes}', { nodes: this.skippedRunTransitions.join(', ') }),
					dismissible: true,
				})
			}

			// A user-task step whose form names a field the subject schema
			// dropped, locked or hid: standing until the step or schema is fixed.
			// Not for a read-only run snapshot, which is history.
			for (const step of this.driftedSteps) {
				messages.push({
					id: `task-form-drift-${step.id}`,
					severity: 'warning',
					text: this.t('nextcloud-vue', 'The form of step "{step}" asks for fields the schema no longer offers: {fields}', {
						step: step.label,
						fields: step.drift.map((d) => this.driftText(d)).join('; '),
					}),
					dismissible: false,
				})
			}

			if (this.quietRun && this.store.inRunView) {
				return messages.filter((message) => QUIET_RUN_MESSAGES.includes(message.id))
			}
			return messages
		},

		/**
		 * The schema the flow's trigger names: the trigger-object step's
		 * `schema`, else the legacy `triggerSchema` column. Empty when none, or
		 * when no step declares a form (nothing to check, so nothing to fetch).
		 *
		 * @return {string} The schema reference.
		 */
		subjectSchemaRef() {
			const trigger = this.store.nodes.find((node) => node?.type === 'openregister.trigger-object')
			const ref = trigger?.config?.schema ?? this.store.flow?.triggerSchema ?? ''
			const hasFormStep = this.store.nodes.some((node) => this.declaredFormFields(node).length > 0)
			return hasFormStep && ref !== null && ref !== undefined ? String(ref) : ''
		},

		/**
		 * The user-task steps whose declared form drifted from the subject schema.
		 *
		 * @return {Array<{id: string, label: string, drift: Array<{field: string, reason: string}>}>} The flagged steps.
		 */
		driftedSteps() {
			return this.store.nodes
				.map((node) => ({ id: node.id, label: this.nodeLabel(node), drift: this.formDriftOf(node) }))
				.filter((step) => step.drift.length > 0)
		},
	},

	watch: {
		subjectSchemaRef: {
			immediate: true,
			handler(ref) {
				this.loadSubjectSchema(ref)
			},
		},

		/**
		 * Reload when the route names a different flow.
		 *
		 * `mounted` alone was not enough, and the gap was not cosmetic. Vue
		 * reuses this component instance when only the route PARAM changes —
		 * `/flows/:id` -> `/flows/new` and `/flows/a` -> `/flows/b` are the same
		 * route record — so `mounted` does not fire again and the store keeps
		 * the flow it already had.
		 *
		 * That left the canvas showing the previous flow AND the store still
		 * holding its id, on a page the user believes is a different flow.
		 * `save()` picks PUT over POST from `flow.id`, so pressing Save on what
		 * looks like a blank "new flow" issued a PUT against the flow the user
		 * had open a moment earlier — overwriting a real flow with a graph
		 * meant for a new one.
		 *
		 * Reproduced on openregister 2026-08-05: opening "Hydra label
		 * transition", then moving to /flows/new, left the Name field reading
		 * "Hydra label transition" with that flow's nodes on the canvas.
		 *
		 * The first load stays in `mounted` rather than moving here behind
		 * `immediate: true`: an immediate watcher fires before the component is
		 * mounted, and this one awaits a network call whose result the canvas
		 * renders. Guarding on `next === prev` keeps the two from racing.
		 *
		 * @param {string} next The incoming flow id, or 'new'.
		 * @param {string} prev The outgoing one.
		 * @return {Promise<void>}
		 */
		async id(next, prev) {
			if (next === prev) {
				return
			}

			// The same arrival as a fresh mount, so it gets the same loading
			// state: the flow on the canvas belongs to the previous route and
			// counting its steps would answer a question about this one.
			this.store.beginBootstrap(this.run)
			try {
				await this.store.load({ app: this.app, id: next })
				await this.openRunFromRoute()
			} finally {
				this.store.endBootstrap()
			}
		},

		/**
		 * Follow `?run=` to another run without a remount.
		 *
		 * Same route record, different query: Vue reuses this instance, so
		 * `mounted` does not fire again — the same reason the flow-id watcher
		 * above exists.
		 *
		 * @param {string} next The run now named by the URL.
		 * @param {string} prev The one before it.
		 * @return {Promise<void>}
		 */
		async run(next, prev) {
			if (next === prev) {
				return
			}

			await this.openRunFromRoute()
		},

		/**
		 * A new watch replaces whatever run was on the canvas: the animator
		 * resets and the store's steps start flowing into the fresh queue.
		 *
		 * @param {string|null} next The newly watched run's uuid.
		 * @return {void}
		 */
		'store.watchedRunUuid': function(next) {
			if (next === null) {
				return
			}

			this.startRunAnimation('watch')
		},

		/**
		 * Steps arrived from a poll. Index-diffed on this side too — only the
		 * entries beyond what was already consumed are queued, so a poll that
		 * delivered nothing new enqueues nothing twice, and a resumed run's
		 * appended entries queue without replaying the ones before them.
		 *
		 * @param {Array<object>} steps The watched run's log so far.
		 * @return {void}
		 */
		'store.watchedSteps': function(steps) {
			if (this.runAnimation.mode !== 'watch') {
				return
			}

			if (steps.length <= this.runConsumed) {
				return
			}

			this.runAnimation.queue.push(...steps.slice(this.runConsumed))
			this.runConsumed = steps.length
			this.drainRunQueue()
		},

		/**
		 * The sidebar asked for a replay of the inspected run. The stored log
		 * plays through the same animator, in log order, paced from each
		 * step's real `durationMs`. Starting another replay cancels the one
		 * in progress — the reset is the cancellation.
		 *
		 * @return {void}
		 */
		'store.replayToken': function() {
			this.startRunAnimation('replay')
			this.runAnimation.queue.push(...this.store.steps)
			this.drainRunQueue()
		},

		/**
		 * A graph edit tears the run picture down. The log names node ids of
		 * the graph AS IT RAN; painting it over an edited graph would show a
		 * walk the engine never took over these nodes.
		 *
		 * @param {boolean} next Whether the flow now has unsaved changes.
		 * @return {void}
		 */
		'store.dirty': function(next) {
			if (next === true) {
				this.cancelRunAnimation()
			}
		},
	},

	/**
	 * Say that the editor is loading BEFORE it renders for the first time.
	 *
	 * 🔴 `mounted` IS TOO LATE, AND THAT IS THE WHOLE DEFECT. Vue paints the
	 * component and then calls `mounted`, so a flag raised there is false for
	 * the first frame. That frame is what a user who followed a run link saw:
	 * the flow editor's toolbar over "No steps yet", on a URL that already
	 * named a run. `created` runs before the first render, so the mode the URL
	 * describes is known to every surface from the first paint, and the
	 * requests below only fill it in.
	 *
	 * @return {void}
	 */
	created() {
		// The last drag frame per node, committed when the drag ends; not reactive on purpose.
		this.draggedPositions = {}
		this.store.layoutDirection = this.layoutDirection
		this.store.beginBootstrap(this.run)
	},

	async mounted() {
		document.addEventListener('keydown', this.onDocumentKeydown)

		// `finally`, because a canvas stuck on "loading" forever is worse than
		// the empty state this replaced. `load()` swallows its own request
		// errors, but a throw anywhere else in the chain would strand the flag.
		try {
			await this.store.load({ app: this.app, id: this.id })

			// AFTER the load, never before. `inspectRun` reads the run and its
			// objects; doing it first would fill the panel and then have the flow
			// arrive underneath it.
			await this.openRunFromRoute()
		} finally {
			this.store.endBootstrap()
		}
	},

	beforeUnmount() {
		document.removeEventListener('keydown', this.onDocumentKeydown)

		// The animator's timer must not outlive the canvas, and neither may
		// the store's poll loop outlive the surface that watches it — no
		// polling survives navigating away.
		this.cancelRunAnimation()
		this.store.stopWatching()
	},

	methods: {
		/**
		 * The fields a user-task step declares in its native form.
		 *
		 * @param {object} node The flow node.
		 * @return {Array} The declared fields, empty for any other step.
		 */
		declaredFormFields(node) {
			const fields = node?.type === 'openregister.user-task' ? node.config?.form?.fields : null
			return Array.isArray(fields) ? fields : []
		},

		/**
		 * Declared fields of a step that drifted from the subject schema.
		 * Nothing without a loaded schema: the server's save-time check stays the authority.
		 *
		 * @param {object} node The flow node.
		 * @return {Array<{field: string, reason: string}>} The drifted fields.
		 */
		formDriftOf(node) {
			return taskFormDrift(this.subjectSchema, this.declaredFormFields(node))
		},

		/**
		 * A drifted field with its reason, in words.
		 *
		 * @param {{field: string, reason: string}} d The drifted field.
		 * @return {string} The sentence fragment.
		 */
		driftText(d) {
			const reasons = {
				absent: this.t('nextcloud-vue', 'is no longer in the schema'),
				readOnly: this.t('nextcloud-vue', 'is read-only in the schema'),
				hidden: this.t('nextcloud-vue', 'is hidden in the schema'),
			}
			return `${d.field} ${reasons[d.reason] || reasons.absent}`
		},

		/**
		 * Load the trigger's schema for the drift check. A failed read clears it, so nothing is flagged on a guess.
		 *
		 * @param {string} ref The schema reference, or empty.
		 * @return {Promise<void>}
		 */
		async loadSubjectSchema(ref) {
			if (!ref) {
				this.subjectSchema = null
				return
			}
			try {
				const response = await axios.get(generateUrl(`/apps/openregister/api/schemas/${encodeURIComponent(ref)}`))
				this.subjectSchema = this.subjectSchemaRef === ref ? (response?.data || null) : this.subjectSchema
			} catch {
				this.subjectSchema = null
			}
		},

		/**
		 * Open the run the URL named, if it named one.
		 *
		 * Half of a deep link, and the half that is easy to leave out: the
		 * `<a href>` in the Runs list is the visible part, but a visitor who
		 * follows a run's own address lands on the flow with the run in the
		 * query, and nothing wired that to `inspectRun()`. The link then opened
		 * the right flow with no run selected, which reads as a broken link
		 * rather than as a missing wire.
		 *
		 * @return {Promise<void>}
		 */
		async openRunFromRoute() {
			if (!this.run) {
				return
			}

			// Synchronously, before the fetch. `inspectRun()` sets
			// `inspectedRunUuid` itself, but only once it is called, and on a
			// fresh arrival that is behind the whole flow load. Recording the
			// run here means every surface reading `inRunView` agrees with the
			// address bar for the length of the load instead of after it.
			this.store.beginOpeningRun(this.run)
			try {
				await this.store.inspectRun(this.run)
			} finally {
				this.store.endOpeningRun()
			}
		},

		/**
		 * Ctrl+Z / Cmd+Z steps the GRAPH back one edit.
		 *
		 * Bound on `document` rather than the canvas element: the shortcut has
		 * to work after clicking anywhere in the editor, and the canvas is not
		 * what holds focus for most of a session.
		 *
		 * ⚠️ WHICH IS EXACTLY WHY IT HAS TO STAND DOWN. A document listener sees
		 * every Ctrl+Z on the page, including the one a user presses to undo
		 * TYPING in a step's name or its JSON config. Reverting the whole graph
		 * because someone fixed a typo would be a far worse bug than having no
		 * undo at all, so a keystroke aimed at editable text is left to the
		 * browser's own undo. The open-editor check is a second guard for the
		 * same reason: while a node's dialog is up, the user is editing that
		 * node, not the graph.
		 *
		 * Shift+Ctrl+Z and Ctrl+Y redo what was undone.
		 *
		 * @param {KeyboardEvent} event The key event.
		 * @return {void}
		 */
		onDocumentKeydown(event) {
			const key = String(event.key || '').toLowerCase()
			const redo = key === 'y' || (key === 'z' && event.shiftKey === true)
			if (key !== 'z' && key !== 'y') {
				return
			}

			if ((event.ctrlKey || event.metaKey) === false || event.altKey === true || (key === 'y' && event.shiftKey === true)) {
				return
			}

			const target = event.target
			const tag = String(target?.tagName || '').toLowerCase()
			if (tag === 'input' || tag === 'textarea' || target?.isContentEditable === true) {
				return
			}

			if (this.store.editingNodeId !== null) {
				return
			}

			if (redo) {
				if (this.store.canRedo) {
					event.preventDefault()
					this.store.redo()
				}
				return
			}

			if (this.store.canUndo === false) {
				return
			}

			event.preventDefault()
			this.store.undo()
		},

		/**
		 * Persist a node move that Vue Flow reports.
		 *
		 * Vue Flow emits ONE change stream for drags, keyboard moves and
		 * programmatic updates alike, so this replaces the old `@node-move`.
		 * Drag frames arrive with `dragging: true` and a position; they are
		 * remembered, not written, so a drag is not a store commit per frame.
		 * The drag's end arrives with `dragging: false` and NO position
		 * (Vue Flow 1.48), so it commits the last remembered frame. A settled
		 * change that carries its own position is written as it comes.
		 *
		 * @param {Array<object>} changes Vue Flow's node changes.
		 * @return {void}
		 */
		onNodesChange(changes) {
			for (const change of (changes || [])) {
				if (change.type !== 'position') {
					continue
				}

				const hasPosition = change.position !== undefined && change.position !== null
				if (change.dragging === true) {
					if (hasPosition) {
						this.draggedPositions[change.id] = change.position
					}
					continue
				}

				const position = hasPosition ? change.position : this.draggedPositions[change.id]
				delete this.draggedPositions[change.id]
				if (position === undefined) {
					continue
				}

				this.store.moveNode({ id: change.id, x: position.x, y: position.y })
			}
		},

		/**
		 * @param {object|null} line The menu's target line.
		 * @return {string} The router it is drawn with.
		 */
		lineTypeOf(line) {
			return line?.lineType || DEFAULT_EDGE_LINE_TYPE
		},

		/**
		 * A line was clicked: open its actions where the pointer is.
		 *
		 * Vue Flow reports `{ edge, event }`, and `edge.data.edge` is the STORED
		 * record — but the menu is keyed on the endpoint pair rather than on
		 * that record, because one stored record can draw several lines and only
		 * the pair says which one was clicked.
		 *
		 * @param {object} event Vue Flow's edge-click event.
		 * @return {void}
		 */
		onEdgeSelect(event) {
			const edge = event?.edge ?? event
			const mouse = event?.event

			this.openEdgeMenuFor(edge, mouse)
		},

		/**
		 * The label is a control in its own right, so activating it opens the
		 * same menu the line does — a user who aims at the name of a connection
		 * means the connection.
		 *
		 * @param {string} id The drawn line's id.
		 * @return {void}
		 */
		onEdgeLabelClick(id) {
			const line = this.store.canvasEdges.find((candidate) => candidate.id === id)
			if (line === undefined) {
				return
			}

			this.store.editingEdge = { source: line.source, target: line.target }
		},

		/**
		 * @param {object}     payload       A right-click on a line's label.
		 * @param {string}     payload.id    The drawn line's id.
		 * @param {MouseEvent} payload.event The pointer event.
		 * @return {void}
		 */
		onEdgeLabelContext({ id, event }) {
			const line = this.store.canvasEdges.find((candidate) => candidate.id === id)
			if (line === undefined) {
				return
			}

			this.openEdgeMenuFor(line, event)
		},

		/**
		 * Persist a label slid along its line.
		 *
		 * REPORTED, then stored — CnFlowEdge never writes the edge itself, the
		 * same rule node positions follow.
		 *
		 * @param {object} payload        The move.
		 * @param {string} payload.id     The drawn line's id.
		 * @param {number} payload.labelT Its new fraction along the line.
		 * @return {void}
		 */
		onEdgeLabelMove({ id, labelT }) {
			const line = this.store.canvasEdges.find((candidate) => candidate.id === id)
			if (line === undefined) {
				return
			}

			this.store.setEdgeFields({ source: line.source, target: line.target, fields: { labelT } })
		},

		/**
		 * Open the line menu, if the click carried a pointer position.
		 *
		 * A keyboard-activated selection has no coordinates, and a menu placed at
		 * (0, 0) is worse than no menu — so the selection stands and nothing
		 * pops. The dialog remains reachable from the label control, which IS
		 * focusable.
		 *
		 * @param {object}      line  The drawn line, or Vue Flow's edge record.
		 * @param {MouseEvent=} mouse The pointer event, when there was one.
		 * @return {void}
		 */
		openEdgeMenuFor(line, mouse) {
			if (line?.source === undefined || mouse?.clientX === undefined) {
				return
			}

			this.openEdgeMenu({
				item: {
					source: line.source,
					target: line.target,
					lineType: line.data?.lineType,
				},
				event: mouse,
			})
		},

		/**
		 * Clicking the empty pane clears BOTH selections.
		 *
		 * @return {void}
		 */
		onCanvasClick() {
			this.store.selectedNodeId = null
		},

		/**
		 * Vue Flow hands back `{ node }`; the store tracks a bare id.
		 *
		 * @param {object} event The node-click event.
		 * @return {void}
		 */
		onNodeSelect(event) {
			const id = event?.node?.id ?? event?.id ?? null
			this.store.selectedNodeId = id

			// Selection still happens — the sidebar keeps following the canvas —
			// and the menu opens ON TOP of it. They are not alternatives: one is
			// "which step am I looking at", the other is "what can I do to it".
			if (id === null) {
				return
			}

			const mouse = event?.event
			if (mouse?.clientX === undefined) {
				return
			}

			this.openNodeMenu({ item: id, event: mouse })
		},

		/**
		 * Enter or Space on a step: open its editor, as a double-click does.
		 *
		 * @param {string} id The step id.
		 * @return {void}
		 */
		onNodeActivate(id) {
			this.store.selectedNodeId = id
			this.store.editingNodeId = id
		},

		/**
		 * Shift+F10 or the menu key on a step: its menu, at the step.
		 *
		 * @param {object} request          The node's request.
		 * @param {string} request.id       The step id.
		 * @param {number} request.clientX  Where to place the menu.
		 * @param {number} request.clientY  Where to place the menu.
		 * @return {void}
		 */
		onNodeMenu({ id, clientX, clientY }) {
			this.store.selectedNodeId = id
			this.openNodeMenu({ item: id, event: { clientX, clientY } })
		},

		/**
		 * Place a palette node where it was dropped.
		 *
		 * @param {object} drop            The drop payload.
		 * @param {object} drop.position   The point, already in canvas space.
		 * @param {DragEvent} drop.event The native drop event.
		 * @return {void}
		 */
		onCanvasDrop({ position, event }) {
			if (!this.store.paletteDragType) {
				return
			}

			// On a floating canvas a card let go over a line goes ON that line.
			const line = this.floating ? this.lineAt(event) : null
			if (line !== null) {
				this.dropOn({ kind: 'edge', source: line.source, target: line.target })
				return
			}

			// `position` is already canvas space — Vue Flow's `project()` undid
			// pan and zoom in the canvas, same contract as before, different
			// arithmetic.
			if (this.floating) {
				this.dropOn({ kind: 'canvas', x: Math.round(position.x), y: Math.round(position.y) })
				return
			}
			this.store.addNode(this.store.paletteDragType, position.x, position.y)
			this.store.paletteDragType = null
		},

		/**
		 * The drawn line a drop landed on, read off the element under the
		 * pointer (Vue Flow marks each line's group with its id).
		 *
		 * @param {DragEvent|undefined} event The drop event.
		 * @return {object|null} The line `{ source, target }`, or null.
		 */
		lineAt(event) {
			const group = event?.target?.closest?.('.vue-flow__edge')
			const id = group?.getAttribute?.('data-id') || ''
			if (!id) {
				return null
			}

			return this.lineOf(id.replace(/^vue-flow__edge-/, ''))
		},

		/**
		 * A drawn line by its id.
		 *
		 * @param {string} id The line id.
		 * @return {object|null} The line, or null.
		 */
		lineOf(id) {
			return this.store.canvasEdges.find((line) => line.id === id) || null
		},

		/**
		 * A step's name by id, for the "+" names and the picker's context line.
		 *
		 * @param {string} id The node id.
		 * @return {string} The name.
		 */
		nameOfId(id) {
			const node = (this.store.nodes || []).find((candidate) => candidate.id === id)

			return node ? (this.nodeName(node) || this.typeLabel(node.type)) : id
		},

		/**
		 * @param {string} type The node type.
		 * @return {string} Its catalogue category, or ''.
		 */
		categoryOf(type) {
			return (this.store.nodeCatalog || []).find((entry) => entry.id === type)?.category || ''
		},

		/**
		 * A floating step's title: the name the author gave it, else its type.
		 *
		 * @param {object} node The canvas node.
		 * @return {string} The title.
		 */
		floatingTitle(node) {
			return node.data.named ? node.data.label : this.typeLabel(node.data.stepType)
		},

		/**
		 * A floating step's one line: in a run its outcome and log lines,
		 * otherwise what its configuration says.
		 *
		 * @param {object} node The canvas node.
		 * @return {string} The line, or ''.
		 */
		floatingLine(node) {
			const state = this.runStateOf(node.id)
			if (state) {
				const lines = this.runLinesOf(node.id)
				return lines ? `${this.runStateLabel(state)} · ${this.runLinesLabel(node.id)}` : this.runStateLabel(state)
			}
			if (node.data.badge) {
				return node.data.badge.label
			}

			return node.data.named ? node.data.summary : (node.data.label === this.t('nextcloud-vue', 'not configured') ? '' : node.data.label)
		},

		/**
		 * Open the step picker aimed at a place: a line, after a step, or
		 * nowhere in particular (null).
		 *
		 * @param {object|null} target See `store.stepTarget`.
		 * @return {void}
		 */
		openPicker(target = null) {
			this.store.aimStep(target)
			this.stepPickerOpen = true
		},

		/**
		 * @return {void}
		 */
		closePicker() {
			this.stepPickerOpen = false
			this.store.aimStep(null)
		},

		/**
		 * Place the dragged card at a spot and close the picker.
		 *
		 * @param {object|null} target Where it goes, see `store.stepTarget`.
		 * @return {void}
		 */
		dropOn(target) {
			const type = this.store.paletteDragType
			this.dropTarget = null
			if (!type) {
				return
			}
			this.store.paletteDragType = null
			this.store.insertStep(type, target)
			this.closePicker()
		},

		/**
		 * Where the "+" after a loose step sits: centred under the step, or to
		 * its right on a left-to-right canvas.
		 *
		 * @param {{x: number, y: number, width: number, height: number}} box The step's box.
		 * @return {object} The style.
		 */
		afterPlusStyle(box) {
			const down = this.layoutDirection === 'down'
			const x = down ? box.x + box.width / 2 : box.x + box.width + 28
			const y = down ? box.y + box.height + 28 : box.y + box.height / 2

			return { position: 'absolute', transform: `translate(-50%, -50%) translate(${x}px, ${y}px)`, pointerEvents: 'all' }
		},

		/**
		 * Fit the whole flow in view.
		 *
		 * @return {void}
		 */
		fitView() {
			this.$refs.canvas?.fitToView?.()
		},

		/**
		 * @return {void}
		 */
		onSaveClick() {
			/**
			 * @event save The Save button was pressed. The host persists via
			 *   `useFlowStore().save()` and, for a new flow, swaps the route to
			 *   the minted id — only the host knows whether one is needed.
			 */
			this.$emit('save')
		},

		/**
		 * @return {void}
		 */
		onRunClick() {
			/**
			 * @event run The Run button was pressed. The host queues a run via
			 *   `useFlowStore().run()`.
			 */
			this.$emit('run')
		},

		/**
		 * Reset the animator for a fresh run — a new watch or a replay.
		 *
		 * The reset IS the cancellation: a replay in progress, a previous
		 * watch's residue, and any pending hop timer all go.
		 *
		 * @param {string} mode `watch` or `replay`.
		 * @return {void}
		 */
		startRunAnimation(mode) {
			this.cancelRunAnimation()
			this.runAnimation.mode = mode
		},

		/**
		 * Tear the run picture down: clear the timer, the queue, the residue.
		 *
		 * Called on unmount, on a graph edit, and by `startRunAnimation` when
		 * a new run takes the canvas.
		 *
		 * @return {void}
		 */
		cancelRunAnimation() {
			const anim = this.runAnimation
			if (anim.timer !== null) {
				clearTimeout(anim.timer)
			}

			this.runAnimation = {
				mode: null,
				queue: [],
				playedCount: 0,
				currentNodeId: null,
				lastNodeId: null,
				traceLineId: null,
				tracedLineIds: [],
				doneNodeIds: [],
				failedNodeIds: [],
				holdNodeIds: [],
				skippedTransitions: [],
				timer: null,
			}
			this.runConsumed = 0
			// A dismissal belongs to the run it was about. The next run gets to
			// say what it skipped, even if the last one was waved away.
			this.runSkipDismissed = false
		},

		/**
		 * Close a canvas message the author has read.
		 *
		 * 🔑 CLEARS THE SOURCE, NOT A LOCAL "HIDDEN" FLAG. A dismissed message
		 * whose source is still set would come back on the next unrelated
		 * re-render, and the author would learn that the close button does not
		 * work. Only one-off messages reach this: a standing condition renders
		 * no dismiss control at all, because it would still be true afterwards.
		 *
		 * @param {string} id The message id.
		 * @return {void}
		 */
		dismissCanvasMessage(id) {
			if (id === 'action-failed') {
				this.store.error = null
			} else if (id === 'refused' || id === 'graph-locked') {
				// The lock itself stays; only the refusal it just answered goes.
				// `graph-locked` falls back to its standing read-only wording.
				this.store.lifecycleRefusal = null
			} else if (id === 'check') {
				this.store.checkResult = null
			} else if (id === 'run-skipped') {
				this.runSkipDismissed = true
			}
		},

		/**
		 * Run the action a canvas message offers.
		 *
		 * @param {string} id The message id.
		 * @return {void}
		 */
		runCanvasMessageAction(id) {
			if (id === 'graph-locked') {
				this.store.createDraft()
			}
		},

		/**
		 * Play the next queued step, if a hop is not already in flight.
		 *
		 * Steps whose `transition` matches no canvas node are skipped HERE,
		 * without spending a hop on them, and their names surfaced — the flow
		 * was edited since the run, and remapping the step onto a different
		 * card would draw a walk the engine never took. Subsequent steps
		 * continue on their own nodes.
		 *
		 * @return {void}
		 */
		drainRunQueue() {
			const anim = this.runAnimation
			if (anim.timer !== null) {
				return
			}

			while (anim.queue.length > 0) {
				const transition = String(anim.queue[0].transition || '')
				if (this.store.nodes.some((node) => node.id === transition)) {
					break
				}

				anim.queue.shift()
				anim.skippedTransitions.push(transition)
			}

			if (anim.queue.length === 0) {
				// Drained. The halo hands over to the derived frontier state
				// (see `runNodeStates`); the trace does not linger on a line
				// whose hop is over.
				anim.currentNodeId = null
				anim.traceLineId = null
				return
			}

			this.playRunStep(anim.queue.shift())
		},

		/**
		 * One hop: paint one step onto its node and the edge that led there.
		 *
		 * @param {object} step The engine's log entry, as delivered.
		 * @return {void}
		 */
		playRunStep(step) {
			const anim = this.runAnimation
			const nodeId = String(step.transition)
			const previous = anim.lastNodeId

			anim.currentNodeId = nodeId
			anim.lastNodeId = nodeId
			anim.playedCount += 1

			// The edge just executed: the drawn line from the previously
			// animated node to this one, resolved through `canvasEdges` —
			// which already normalises `{from, to}` and list endpoints.
			anim.traceLineId = null
			if (previous !== null && previous !== nodeId) {
				const line = this.store.canvasEdges.find((candidate) => candidate.source === previous && candidate.target === nodeId)
				if (line !== undefined) {
					anim.traceLineId = line.id
					if (anim.tracedLineIds.includes(line.id) === false) {
						anim.tracedLineIds.push(line.id)
					}
				}
			}

			// Residue, from the engine's own closed status set. A failure —
			// or a stop that carries an error — stays red for the rest of the
			// run; completed and pinned keep the quiet success accent; a
			// suspended step holds until the watcher reports the run moved on.
			const failed = step.status === 'failed'
				|| (step.status === 'stopped' && Boolean(step.error))
			if (failed === true) {
				if (anim.failedNodeIds.includes(nodeId) === false) {
					anim.failedNodeIds.push(nodeId)
				}
			} else if (step.status === 'completed' || step.status === 'pinned' || isFlowEndStop(step)) {
				if (anim.doneNodeIds.includes(nodeId) === false) {
					anim.doneNodeIds.push(nodeId)
				}
			}
			anim.holdNodeIds = step.status === 'suspended' ? [nodeId] : []

			const hop = this.runHopMs(step)
			if (hop <= 0) {
				// Reduced motion: no dwell, no travel — the whole queue drains
				// into static state colouring in one pass.
				this.drainRunQueue()
				return
			}

			anim.timer = setTimeout(() => {
				anim.timer = null
				this.drainRunQueue()
			}, hop)
		},

		/**
		 * How long one hop dwells.
		 *
		 * A live watch catches up at the bounded pace; a replay is paced from
		 * the step's REAL `durationMs`, clamped to a watchable window. Under
		 * reduced motion there is no dwell at all — the states paint
		 * statically.
		 *
		 * @param {object} step The step being played.
		 * @return {number} Milliseconds.
		 */
		runHopMs(step) {
			if (this.prefersReducedMotion() === true) {
				return 0
			}

			if (this.runAnimation.mode === 'replay') {
				const real = Number(step.durationMs)
				const ms = Number.isFinite(real) ? real : REPLAY_HOP_MIN_MS

				return Math.min(REPLAY_HOP_MAX_MS, Math.max(REPLAY_HOP_MIN_MS, ms))
			}

			return RUN_CATCH_UP_HOP_MS
		},

		/**
		 * Whether the reader asked for reduced motion.
		 *
		 * The CSS side is handled by the media query on the animations; this
		 * is the JS side, which skips the sequential reveal — hopping node to
		 * node is itself motion.
		 *
		 * @return {boolean} True when motion should not play.
		 */
		prefersReducedMotion() {
			if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
				return false
			}

			return window.matchMedia('(prefers-reduced-motion: reduce)').matches === true
		},

		/**
		 * @param {string} id The node id.
		 * @return {string|null} Its run state, or null outside a run.
		 */
		runStateOf(id) {
			return this.runNodeStates[id] || null
		},

		/**
		 * @param {string} id The node id.
		 * @return {number} How many log lines it wrote in the open run, while it shows as it ended.
		 */
		runLinesOf(id) {
			return (this.runSettled && this.runPicture && this.runPicture.counts[id]) || 0
		},

		/**
		 * @param {string} id The node id.
		 * @return {string} Its count of log lines, in words.
		 */
		runLinesLabel(id) {
			return n('nextcloud-vue', '%n log line', '%n log lines', this.runLinesOf(id))
		},

		/**
		 * The run state in words, for the chip beside the colour.
		 *
		 * @param {string} state The run state.
		 * @return {string} The label.
		 */
		runStateLabel(state) {
			const labels = {
				active: this.t('nextcloud-vue', 'Running'),
				done: this.t('nextcloud-vue', 'Succeeded'),
				warning: this.t('nextcloud-vue', 'Warning'),
				failed: this.t('nextcloud-vue', 'Failed'),
				hold: this.t('nextcloud-vue', 'Waiting'),
				skipped: this.t('nextcloud-vue', 'Not run'),
			}

			return labels[state] || state
		},

		/**
		 * Step the zoom, rounded so repeated presses do not drift on floats.
		 *
		 * @param {number} delta The step, e.g. ±0.1.
		 * @return {void}
		 */
		zoomBy(delta) {
			this.zoomTo(this.zoom + delta)
		},

		/**
		 * Zoom the CANVAS, which is the only thing that holds a transform.
		 *
		 * `zoom` here is a mirror of what the canvas reports, never the source:
		 * setting it moved a number this component owned and nothing else, so
		 * the toolbar counted up and down over a canvas that never moved.
		 *
		 * @param {number} value The wanted zoom, clamped to the declared range.
		 * @return {void}
		 */
		zoomTo(value) {
			const next = Math.max(this.minZoom, Math.min(this.maxZoom, value))
			this.$refs.canvas?.zoomTo?.(Math.round(next * 100) / 100)
		},

		/**
		 * Whether the engine knows this node type.
		 *
		 * Shown on the card rather than hidden. A node the catalogue cannot
		 * explain WILL fail its step, and a flow that looks fine on the canvas
		 * and dies at run time is the exact failure this component's ancestor
		 * shipped.
		 *
		 * @param {string} type The node type.
		 * @return {boolean} True when the catalogue does not know it.
		 */
		isUnknown(type) {
			// An empty catalogue means it could not be loaded, not that every
			// node is unknown — flagging all of them then would be noise.
			if (!this.store.nodeCatalog.length) {
				return false
			}

			return this.store.catalogEntry(type) === null
		},

		/**
		 * @param {string} id A step.
		 * @return {{label: string, variant: string}|null} Its outcome in the open run, for the list view.
		 */
		listStepState(id) {
			const state = this.runStateOf(id)

			return state ? { label: this.runStateLabel(state), variant: RUN_STATE_VARIANTS[state] || 'default' } : null
		},

		/**
		 * @param {string} id The step to edit from the list view.
		 * @return {void}
		 */
		onListEdit(id) {
			this.store.selectedNodeId = id
			if (!this.stepPanel) {
				this.store.editingNodeId = id
			}
		},

		/**
		 * @param {object} edge A drawn line.
		 * @return {string} What the line says: its name, else its condition when asked for.
		 */
		edgeText(edge) {
			const data = edge.data || {}

			return data.label || (this.edgeConditions ? data.conditionText : '') || ''
		},

		/**
		 * Human label for a node type, from the catalogue.
		 *
		 * No local name table: a type the catalogue cannot explain is shown as
		 * its raw id rather than guessed at from a list that may not match the
		 * engine.
		 *
		 * @param {string} type The node type.
		 * @return {string} The label.
		 */
		typeLabel(type) {
			const entry = this.store.catalogEntry(type)

			return entry ? (entry.displayName || entry.id) : (type || '—')
		},

		/**
		 * A node type turned into a usable CSS class suffix.
		 *
		 * Engine ids are namespaced (`hermiq.agent-step`), and a dot in the
		 * middle of a class name is a compound selector rather than a name — so
		 * a per-type accent silently matched nothing for every catalogue type.
		 *
		 * @param {string} type The node type.
		 * @return {string} The slug.
		 */
		typeSlug(type) {
			return String(type || '').replace(/[^a-zA-Z0-9]+/g, '-')
		},

		/**
		 * Short summary of a node's configuration, shown on the card.
		 *
		 * Deliberately GENERIC. The version this was ported from switched on a
		 * hard-coded list of bare node ids, so it described exactly the four
		 * types one app knew about and said nothing about any other app's
		 * nodes — including the ones its own palette offered. Summarising the
		 * config that is actually set describes every node type, present and
		 * future, without the builder having to know any of them.
		 *
		 * @param {object} node The node.
		 * @return {string} The summary, or '' when nothing is set.
		 */
		nodeSummary(node) {
			const config = (node.config || {})
			const keys = Object.keys(config).filter((k) => config[k] !== '' && config[k] !== null)

			if (!keys.length) {
				return ''
			}

			const first = keys[0]
			const value = config[first]
			const shown = (typeof value === 'object') ? '…' : String(value)

			if (keys.length === 1) {
				return `${first}: ${shown}`
			}

			return `${first}: ${shown} +${keys.length - 1}`
		},

		/**
		 * The name the author gave a step. The editor writes `name`; a flow
		 * authored as JSON or through the API carries `label`.
		 *
		 * @param {object} node The node.
		 * @return {string} The name, or ''.
		 */
		nodeName(node) {
			return node.name || node.label || ''
		},

		/**
		 * What a step is called: its name, else what its configuration says.
		 *
		 * @param {object} node The node.
		 * @return {string} The label.
		 */
		nodeLabel(node) {
			return this.nodeName(node) || this.nodeSummary(node) || this.t('nextcloud-vue', 'not configured')
		},

		/**
		 * What a step's node shows, in the order the `#node` body draws it, so
		 * its accessible name holds its visible text (WCAG 2.5.3).
		 *
		 * @param {object} node The node.
		 * @return {string} The accessible name.
		 */
		nodeAccessibleName(node) {
			const badge = this.nodeBadge ? this.nodeBadge(node) : null
			const parts = [this.nodeLabel(node)]
			if (this.floating) {
				// The visible title and line first, then the kind the chip's colour shows.
				const named = Boolean(this.nodeName(node))
				parts.splice(0, 1, named ? this.nodeName(node) : this.typeLabel(node.type))
				if (named && this.nodeSummary(node)) {
					parts.push(this.nodeSummary(node))
				} else if (!named && this.nodeSummary(node)) {
					parts.push(this.nodeSummary(node))
				}
				if (named) {
					parts.push(this.typeLabel(node.type))
				}
			} else if (badge) {
				parts.push(badge.label)
			} else {
				parts.unshift(this.typeLabel(node.type))
				if (this.nodeName(node)) {
					parts.push(this.nodeSummary(node))
				}
			}
			if (node.join === true) {
				parts.push(this.t('nextcloud-vue', 'Waits for all paths'))
			}
			if (this.formDriftOf(node).length) {
				parts.push(this.t('nextcloud-vue', 'Form out of date'))
			}
			if (this.isUnknown(node.type)) {
				parts.push(this.t('nextcloud-vue', 'Unknown step'))
			}
			const lines = this.runLinesOf(node.id)
			const state = this.runStateOf(node.id)
			if (lines) {
				parts.push(String(lines))
			}
			if (state) {
				parts.push(this.runStateLabel(state))
			}
			// The count says what it counts after the visible text.
			if (lines) {
				parts.push(this.runLinesLabel(node.id))
			}
			return parts.filter(Boolean).join(', ')
		},
	},
}
</script>

<style scoped>
.cn-flow-detail {
	position: relative;
	block-size: 100%;
	inline-size: 100%;
	/* The dotted grid every flow tool draws: it says "canvas", and it makes
	   drag alignment visible without a snapping feature. */
	background-image: radial-gradient(var(--color-border) 1px, transparent 1px);
	background-size: 20px 20px;
}

/* The list is not a canvas: no dotted grid under it, and its own scrolling. */
.cn-flow-detail--list {
	display: flex;
	flex-direction: column;
	background-image: none;
}

.cn-flow-detail--list .cn-flow-detail__toolbar {
	position: static;
	align-self: flex-start;
	box-shadow: none;
}

/* The canvas paints an opaque main-background of its own, which sat exactly
   on top of the grid above. Cleared here, for flow editors only — other
   CnGraphCanvas consumers keep their solid ground. */
.cn-flow-detail :deep(.cn-graph-canvas) {
	background: transparent;
}

.cn-flow-detail__toolbar {
	position: absolute;
	inset-block-start: 12px;
	inset-inline-end: 12px;
	z-index: 10;
	display: flex;
	flex-wrap: wrap;
	justify-content: flex-end;
	gap: 4px;
	align-items: center;
	/* Anchored right; without a cap a narrow canvas pushed the first button past its left edge. */
	max-inline-size: calc(100% - 24px);
	box-sizing: border-box;
	padding: 4px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large);
	background: var(--color-main-background);
	box-shadow: 0 1px 4px var(--color-box-shadow);
}

/* The toolbar while a run is being opened: the spinner and its sentence sit
   where the editor's buttons were, so the strip keeps its height and the zoom
   controls do not jump sideways when the run arrives. */
.cn-flow-detail__toolbar-status {
	display: flex;
	gap: 6px;
	align-items: center;
	padding-inline: 8px;
	color: var(--color-text-maxcontrast);
}

.cn-flow-detail__toolbar-group {
	display: flex;
	align-items: center;
	margin-inline-start: 4px;
	padding-inline-start: 8px;
	border-inline-start: 1px solid var(--color-border);
}

/* ONE container, not a card in a card: the canvas wrapper draws the box —
   border, radius, background, selection — and this card only fills it. Its
   earlier own border/background rendered as a visible nested box.

   ⚠️ THE NO-BOX IS DECLARED, NOT LEFT OUT, AND IT IS SCOPED THROUGH THE PARENT
   ON PURPOSE. Removing the border by simply deleting the declaration looked
   like it worked here and did not work in a browser: several installed apps
   still bundle an OLDER build of this component, Vue's scoped hash for it is
   the same in both (`data-v-…` hashes the file, not its contents), and their
   stale `.cn-flow-detail__node` rule therefore lands in the same page. Nothing
   in the current build declared `border` at all, so the old declaration was
   the only one in the cascade and simply won — the nested box came back on a
   page whose own copy of the library was already fixed.

   So the rule states the absence, and `.cn-flow-detail` in front of it raises
   the specificity above any same-name copy, which makes this independent of
   which bundle a page happens to inject last. */
.cn-flow-detail .cn-flow-detail__node {
	display: flex;
	flex-direction: column;
	gap: 2px;
	justify-content: center;
	block-size: 100%;
	/* No padding at all: `.cn-flow-node` already pads the box, and the role
	   accent moved OFF this element onto the node's own border below — the 8px
	   left inset that used to clear it was the second half of the nested-box
	   effect, holding the body away from an edge it no longer meets. */
	padding: 0;
	border: 0;
	border-radius: inherit;
	background: none;
	overflow: hidden;

	/* ⚠️ THE ACCENT'S ABSENCE HAS TO BE DECLARED, NOT MERELY LEFT OUT — AND A
	   LIVE INSTANCE IS THE ONLY PLACE THAT SHOWS WHY.

	   Moving the role accent onto `.cn-flow-node` below meant deleting the
	   `box-shadow` from the three `--role-*` rules that used to sit on THIS
	   element. That is enough in this repository's own harness, where exactly
	   one build of this component exists.

	   It is not enough in a Nextcloud page. Measured on a live instance
	   (dossiq, /apps/dossiq/flows/…): THREE stale copies of
	   `.cn-flow-detail__node--role-trigger[data-v-65800ae2]` were injected by
	   other apps' bundles alongside the current one, all carrying the old inset
	   shadow. Vue's scoped hash is identical in every copy because it hashes the
	   FILE PATH, not the contents — so an older build's rule lands in the same
	   cascade under the same attribute, and with nothing in the current build
	   declaring `box-shadow` for this element the stale rule simply won. The
	   accent painted on the wrapper AND on the body, and the card-in-card came
	   back on a page whose own copy of the library was already fixed.

	   The e2e cannot catch this: its harness has one build, so
	   `getComputedStyle(body).boxShadow === 'none'` passes there either way.
	   Only this declaration holds it, and only because
	   `.cn-flow-detail .cn-flow-detail__node` (0,3,0) outranks the stale
	   `.cn-flow-detail__node--role-trigger` (0,2,0).

	   The `border: 0` above is the same defence, written for the same reason
	   when the nested BORDER came back the same way. */
	box-shadow: none;
}

/* Unknown step -> error border on the NODE WRAPPER, so the whole node reads as
   wrong rather than just its body.

   This targeted `.cn-graph-canvas__node` until the Vue Flow migration renamed
   the wrapper to `.cn-flow-node`, and nothing caught it: a CSS rule whose
   selector stops matching does not warn, it just silently stops painting. The
   class kept appearing in the shipped stylesheet and source maps, so it read
   as present while unknown nodes quietly lost their error border. */
.cn-flow-detail :deep(.cn-flow-node:has(.cn-flow-detail__node--unknown)) {
	border-color: var(--color-element-error, var(--color-error));
}

/* Role accents, keyed on the CATALOGUE's role — never on graph position,
   which once painted unconnected steps green.

   ⚠️ ON THE NODE'S OWN BORDER, NOT ON THE BODY INSIDE IT. The accent used to be
   an inset shadow on `.cn-flow-detail__node`, which sits inside
   `.cn-flow-node`'s 2px border and 12px of padding — so the bar drew a second
   vertical edge a few pixels in from the first, and a node read as a card
   inside a card. Nothing had a border it should not have; the accent was simply
   painted on the wrong box.

   Still an inset box-shadow, per this repository's rule 8: `border-inline-start`
   would widen the node's left edge from 2px to 4px and shove every node's body
   sideways, which is a layout change rather than a fix for one. `:has()` is how
   a rule on the body reaches the wrapper — the same mechanism the unknown-step
   border below already uses. */
.cn-flow-detail :deep(.cn-flow-node:has(.cn-flow-detail__node--role-trigger)) {
	box-shadow: inset 4px 0 0 0 var(--color-success);
}

.cn-flow-detail :deep(.cn-flow-node:has(.cn-flow-detail__node--role-step)) {
	box-shadow: inset 4px 0 0 0 var(--color-primary-element);
}

.cn-flow-detail :deep(.cn-flow-node:has(.cn-flow-detail__node--role-end)) {
	box-shadow: inset 4px 0 0 0 var(--color-element-error, var(--color-error));
}

.cn-flow-detail__node-type {
	font-weight: 600;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

/* A named step: what kind of step it is, small, over its name. */
.cn-flow-detail__node-kind {
	color: var(--color-text-maxcontrast);
	font-size: 0.7em;
	font-weight: 600;
	letter-spacing: 0.04em;
	text-transform: uppercase;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.cn-flow-detail__node-label,
.cn-flow-detail__node-warning {
	font-size: 0.85em;
	color: var(--color-text-maxcontrast);
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.cn-flow-detail__node-warning {
	color: var(--color-error-text);
}

.cn-flow-detail__node-join {
	font-size: 0.85em;
	font-weight: 600;
	color: var(--color-primary-element-text-dark, var(--color-main-text));
	white-space: nowrap;
}

/* A joined node reads differently from a merging one: a double edge. */
.cn-flow-detail__node--joined {
	box-shadow: 0 0 0 2px var(--color-main-background), 0 0 0 4px var(--color-primary-element);
}

/* ---- The card look (board DqFlow) ------------------------------------ */

/* A step is a 200px card: its name, then the pill of the app that does it. */
.cn-flow-detail--card-nodes :deep(.cn-flow-node) {
	inline-size: 200px;
	min-width: 0;
	box-sizing: border-box;
	padding: 10px 12px;
	border: 1px solid var(--color-border-maxcontrast);
	border-radius: 10px;
}

.cn-flow-detail--card-nodes :deep(.cn-flow-node--selected) {
	padding: 9px 11px;
	border: 2px solid var(--color-primary-element);
}

.cn-flow-detail.cn-flow-detail--card-nodes .cn-flow-detail__node {
	align-items: flex-start;
	gap: 6px;
}

.cn-flow-detail--card-nodes .cn-flow-detail__node-label {
	max-inline-size: 100%;
	color: var(--color-main-text);
	font-size: 14px;
	font-weight: 600;
}

/* The role accent gives way to the card's own shadow while editing; a run keeps
   its outcome colours. */
.cn-flow-detail.cn-flow-detail--quiet-lines :deep(.cn-flow-node:has(.cn-flow-detail__node)) {
	box-shadow: 0 1px 2px rgba(27, 28, 29, 0.08);
}

/* Ports show on the card that is pointed at, focused or selected; a port that
   breaks the flow stays visible. */
.cn-flow-detail--card-nodes :deep(.cn-flow-node:not(:hover, :focus-within, .cn-flow-node--selected) .cn-flow-node__handle:not(.cn-flow-node__handle--orphan)) {
	opacity: 0;
}

/* Plain grey connectors while editing; the steps run top to bottom. */
.cn-flow-detail--quiet-lines :deep(.vue-flow__edge:not(.selected) .vue-flow__edge-path) {
	stroke: var(--color-text-maxcontrast);
	stroke-width: 2;
	marker-end: none;
}

.cn-flow-detail__empty {
	position: absolute;
	inset: 0;
	pointer-events: none;
}

/* ---- Floating canvas (`floating`) ------------------------------------- */

/* The cluster: one card at the bottom right with undo, redo, arrange, zoom
   and fit, the way the board draws it. */
.cn-flow-detail__cluster {
	position: absolute;
	inset-block-end: 12px;
	inset-inline-end: 12px;
	z-index: 10;
	display: flex;
	flex-wrap: wrap;
	justify-content: flex-end;
	gap: 2px;
	align-items: center;
	max-inline-size: calc(100% - 24px);
	box-sizing: border-box;
	padding: 4px;
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large);
	background: var(--color-main-background);
	box-shadow: 0 1px 4px var(--color-box-shadow);
}

.cn-flow-detail__cluster-rule {
	align-self: stretch;
	inline-size: 1px;
	margin-inline: 4px;
	background: var(--color-border);
}

/* The round "+" on a line and after a loose step. */
.cn-flow-detail__plus {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	inline-size: 24px;
	block-size: 24px;
	min-block-size: 0;
	margin: 0;
	padding: 0;
	border: 1px solid var(--color-border-dark);
	border-radius: 50%;
	background: var(--color-main-background);
	color: var(--color-text-maxcontrast);
	cursor: pointer;
	pointer-events: all;
	transition: transform var(--animation-quick), background-color var(--animation-quick);
}

/* A line's "+" sits ON the line's label point, centred there, and drops under
   the label when the line carries one. Beside the label it would stretch the
   layer past a short line's ends and land under the step next to it. */
.cn-flow-detail__plus:not(.cn-flow-detail__plus--after) {
	position: absolute;
	inset-inline-start: 50%;
	inset-block-start: 50%;
	translate: -50% -50%;
}

.cn-flow-edge__label ~ .cn-flow-edge__adornment > .cn-flow-detail__plus:not(.cn-flow-detail__plus--after) {
	inset-block-start: calc(100% + 4px);
	translate: -50% 0;
}

.cn-flow-detail__plus:hover,
.cn-flow-detail__plus:focus-visible {
	border-color: var(--color-primary-element);
	color: var(--color-primary-element);
}

.cn-flow-detail__plus:focus-visible {
	outline: 2px solid var(--color-primary-element);
	outline-offset: 2px;
}

/* Larger and blue while it is the target: aimed by the picker, hovered by a
   dragged card, or any "+" while a card is being dragged. */
.cn-flow-detail__plus--target,
.cn-flow-detail--dragging .cn-flow-detail__plus {
	border-color: var(--color-primary-element);
	background: var(--color-primary-element);
	color: var(--color-primary-element-text);
	transform: scale(1.3);
}

.cn-flow-detail--dragging .cn-flow-detail__plus:not(.cn-flow-detail__plus--target) {
	transform: scale(1.15);
}

/* Calm nodes: chip, title, one line, status. The text is clamped so a long
   name never grows the node. */
.cn-flow-detail--floating .cn-flow-detail__node {
	flex-direction: row;
	gap: 8px;
	align-items: center;
}

.cn-flow-detail__node-text {
	display: flex;
	flex: 1 1 auto;
	flex-direction: column;
	min-inline-size: 0;
}

.cn-flow-detail__node-title,
.cn-flow-detail__node-line {
	overflow: hidden;
	max-inline-size: 22ch;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.cn-flow-detail__node-title {
	font-weight: bold;
}

.cn-flow-detail__node-line {
	color: var(--color-text-maxcontrast);
	font-size: var(--font-size-small, 13px);
}

.cn-flow-detail__node-status {
	flex: 0 0 auto;
	padding: 0 6px;
	border-radius: var(--border-radius-pill);
	background: var(--color-background-dark);
	font-size: var(--font-size-small, 13px);
}

.cn-flow-detail__node-status--done {
	color: var(--color-success-text);
}

.cn-flow-detail__node-status--failed {
	color: var(--color-error-text);
}

.cn-flow-detail__node-status--warning,
.cn-flow-detail__node-status--hold {
	color: var(--color-warning-text);
}

/* Ports only on the selected step, the hovered one, or one with focus inside:
   a calm canvas shows steps and lines, not connectors. */
.cn-flow-detail--floating :deep(.cn-flow-node:not(:hover, :focus-within, .cn-flow-node--selected) .cn-flow-node__handle:not(.cn-flow-node__handle--orphan)) {
	opacity: 0;
}

/* The empty state: a dashed card in the middle of the canvas, which is also
   a drop target for a card dragged out of the picker. */
.cn-flow-detail__start {
	position: absolute;
	inset-block-start: 50%;
	inset-inline-start: 50%;
	z-index: 5;
	display: flex;
	flex-direction: column;
	gap: 8px;
	align-items: center;
	max-inline-size: min(360px, calc(100% - 24px));
	box-sizing: border-box;
	padding: 24px;
	border: 2px dashed var(--color-border-dark);
	border-radius: var(--border-radius-large);
	background: var(--color-main-background);
	text-align: center;
	transform: translate(-50%, -50%);
}

[dir='rtl'] .cn-flow-detail__start {
	transform: translate(50%, -50%);
}

.cn-flow-detail--dragging .cn-flow-detail__start {
	border-color: var(--color-primary-element);
}

.cn-flow-detail__start-icon {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	inline-size: 44px;
	block-size: 44px;
	border-radius: 50%;
	background: var(--color-primary-element-light);
	color: var(--color-primary-element-light-text, var(--color-primary-element));
}

.cn-flow-detail__start-title {
	margin: 0;
	font-size: var(--font-size-large, 18px);
}

.cn-flow-detail__start-text,
.cn-flow-detail__start-hint {
	margin: 0;
	color: var(--color-text-maxcontrast);
}

.cn-flow-detail__start-hint {
	font-size: var(--font-size-small, 13px);
}

/* The canvas messages as toasts at the bottom left, clear of the cluster on
   the right and the floating header on the top left. */
.cn-flow-detail--floating :deep(.cn-flow-canvas-messages) {
	inset-block: auto 12px;
	inset-inline: 12px auto;
	flex-direction: column-reverse;
	max-inline-size: min(380px, calc(100% - 24px));
}

@media (prefers-reduced-motion: reduce) {
	.cn-flow-detail__plus {
		transition: none;
	}
}

/* ---- Run state on the nodes ------------------------------------------- */

/* The FlowMock visual grammar in Nextcloud tokens: `--color-success` for the
   halo/trace/done (FlowMock's mint), `--color-error` for failed (its
   vermillion), `--color-warning` for the hold. No `--c-*` marketing tokens —
   semantic variables are what keep nldesign theming working.

   ON THE NODE'S OUTLINE, NOT ITS BOX-SHADOW. The role accents above already
   own `box-shadow` on the same `.cn-flow-node:has(...)` element, and a second
   rule setting it would silently erase whichever loses the cascade. `outline`
   is a separate channel: run state and role accent paint together. It also
   costs no layout — an outline never moves the node's body. */
.cn-flow-detail :deep(.cn-flow-node:has(.cn-flow-detail__node--run-done)) {
	outline: 2px solid var(--color-success);
	outline-offset: 1px;
}

.cn-flow-detail :deep(.cn-flow-node:has(.cn-flow-detail__node--run-active)) {
	outline: 3px solid var(--color-success);
	outline-offset: 1px;
	animation: cn-flow-detail-run-halo 1.1s ease-in-out infinite;
}

.cn-flow-detail :deep(.cn-flow-node:has(.cn-flow-detail__node--run-failed)) {
	outline: 3px solid var(--color-element-error, var(--color-error));
	outline-offset: 1px;
}

/* Finished with a warning: the run went on past this step. */
.cn-flow-detail :deep(.cn-flow-node:has(.cn-flow-detail__node--run-warning)) {
	outline: 3px solid var(--color-warning);
	outline-offset: 1px;
}

/* A step the finished run did not reach steps back. */
.cn-flow-detail :deep(.cn-flow-node:has(.cn-flow-detail__node--run-skipped)) {
	opacity: 0.6;
}

/* Visibly WAITING: dashed (a different shape from executing and from failed,
   so the states differ by more than hue) and pulsing slowly. */
.cn-flow-detail :deep(.cn-flow-node:has(.cn-flow-detail__node--run-hold)) {
	outline: 3px dashed var(--color-warning);
	outline-offset: 1px;
	animation: cn-flow-detail-run-hold 2.4s ease-in-out infinite;
}

/* The halo: the outline breathes outwards and fades — a pulse with no layout
   cost, on the wrapper the role accents already reach through `:has()`. */
@keyframes cn-flow-detail-run-halo {
	0%,
	100% {
		outline-offset: 1px;
		outline-color: var(--color-success);
	}

	50% {
		outline-offset: 7px;
		outline-color: transparent;
	}
}

@keyframes cn-flow-detail-run-hold {
	0%,
	100% {
		outline-color: var(--color-warning);
	}

	50% {
		outline-color: transparent;
	}
}

/* The state in words — never colour alone (WCAG 1.4.1). */
.cn-flow-detail__node-run {
	font-size: 0.75em;
	font-weight: 600;
	text-transform: uppercase;
	letter-spacing: 0.04em;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
	color: var(--color-success-text, var(--color-success));
}

/* How many log lines the step wrote, on the node's corner. */
.cn-flow-detail__node-count {
	position: absolute;
	inset-block-start: -10px;
	inset-inline-end: 8px;
	min-inline-size: 20px;
	padding-inline: 6px;
	border: 1px solid var(--color-success);
	border-radius: var(--border-radius-pill, 100px);
	background: var(--color-main-background);
	color: var(--color-success-text, var(--color-success));
	font-size: 0.75em;
	font-weight: 600;
	text-align: center;
}

.cn-flow-detail__node-count--failed {
	border-color: var(--color-element-error, var(--color-error));
	color: var(--color-error-text, var(--color-error));
}

.cn-flow-detail__node-count--warning,
.cn-flow-detail__node-count--hold {
	border-color: var(--color-warning);
	color: var(--color-warning-text, var(--color-warning));
}

.cn-flow-detail__node-run--skipped {
	color: var(--color-text-maxcontrast);
}

.cn-flow-detail__node-run--failed {
	color: var(--color-error-text, var(--color-error));
}

.cn-flow-detail__node-run--warning,
.cn-flow-detail__node-run--hold {
	color: var(--color-warning-text, var(--color-warning));
}

/* ---- Run state on the edges ------------------------------------------- */

/* An open run: the route it took stands out, the rest steps back. */
.cn-flow-detail :deep(.vue-flow__edge.cn-flow-detail__edge--run-taken .vue-flow__edge-path) {
	stroke: var(--color-success);
	stroke-width: 3;
}

.cn-flow-detail :deep(.vue-flow__edge.cn-flow-detail__edge--run-not-taken) {
	opacity: 0.4;
}

/* Lines already walked keep a quiet success stroke for the rest of the run. */
.cn-flow-detail :deep(.vue-flow__edge.cn-flow-detail__edge--run-traced .vue-flow__edge-path),
.cn-flow-detail :deep(.vue-flow__edge.cn-flow-detail__edge--run-tracing .vue-flow__edge-path) {
	stroke: var(--color-success);
}

/* The trace: a success-coloured segment travelling the edge just executed,
   source to target — `stroke-dashoffset` walking a dash pattern forwards,
   FlowMock's own technique.

   IT RIDES THE EDGE'S SECOND PATH, NOT THE LINE ITSELF. CnFlowEdge already
   draws a direction pulse as a separate path over the same routed geometry,
   exactly so the base line can stay solid (a dashed connection means
   something else in every diagram convention). The trace re-styles that path
   for the hop being animated: denser, thicker, faster, and in the success
   colour. When the hop ends the class leaves and the pulse returns to its
   quiet self. */
.cn-flow-detail :deep(.vue-flow__edge.cn-flow-detail__edge--run-tracing .cn-flow-edge__pulse) {
	stroke: var(--color-success);
	stroke-width: 4;
	stroke-dasharray: 10 22;
	animation: cn-flow-detail-run-trace 0.4s linear infinite;
}

@keyframes cn-flow-detail-run-trace {
	from {
		stroke-dashoffset: 32;
	}

	to {
		stroke-dashoffset: 0;
	}
}

/* Reduced motion: the state COLOURS stay — done, failed, hold and current
   remain distinguishable — but nothing travels and nothing pulses. The
   sequential hop reveal is also skipped on the JS side (`runHopMs`), and
   CnFlowEdge already hides its pulse path entirely under this query, which
   takes the trace's travel with it. */
@media (prefers-reduced-motion: reduce) {
	.cn-flow-detail :deep(.cn-flow-node:has(.cn-flow-detail__node--run-active)),
	.cn-flow-detail :deep(.cn-flow-node:has(.cn-flow-detail__node--run-hold)) {
		animation: none;
	}
}
</style>
