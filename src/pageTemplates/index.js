// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2

import { organisationDetailTemplate } from './organisationDetail.js'

/**
 * The page templates the library ships, by id. A manifest's `pageInstances[]`
 * entry names one by `templateRef` without declaring it in `pageTemplates[]`;
 * a manifest template with the same id wins (utils/expandPageTemplates).
 *
 * @type {Readonly<Record<string, object>>}
 * @spec openspec/changes/organisation-page-template/specs/page-templates/spec.md#requirement-an-instantiation-may-name-a-library-template
 */
export const LIBRARY_PAGE_TEMPLATES = Object.freeze({
	[organisationDetailTemplate.id]: organisationDetailTemplate,
})

export { organisationDetailTemplate }
