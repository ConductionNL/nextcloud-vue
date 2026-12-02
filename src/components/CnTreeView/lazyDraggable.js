/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */
import { defineAsyncComponent } from 'vue'

// vuedraggable + sortablejs (~95 KB minified) render only for a `reorderable`
// tree, so a read-only tree does not pull them into the consumer's eager chunk.
export default defineAsyncComponent(() => import('vuedraggable'))
