---
kind: code
---

# Proposal: organisation-page-template

## Summary

Ruben, 11 Oct and 30 Nov 2026: the contact person and organisation screens are (almost) identical in pipelinq, dossiq
and shillinq, and pages are manifest configuration over abstract widgets. The KvK boards kvk/DqOnderneming and
kvk/PqOnderneming are one file; pipelinq adds a contact moments card. Today dossiq's `OrganisationDetail` and
pipelinq's `ClientDetail` are two hand-written page definitions, and `pageTemplates` is per manifest, so a shared page
would still be copied into every app (feasibility gap 2).

The data side is OpenRegister's change `organisation-register-profile`: a `registered-organisation` party profile with
`officers`, `beneficialOwners`, `establishments`, `activityCodes`, `relatedOrganisations`, `legalStatus` and the
register dates. This change gives the library one page over those names.

## Scope

- **Library page templates.** `expandPageTemplates` resolves a `templateRef` the manifest does not declare against the
  templates the library ships (`LIBRARY_PAGE_TEMPLATES`, ids prefixed `cn:`); a manifest template with the same id wins.
  `validateManifest` accepts the library ids.
- **List spread.** An array element written exactly `"{{...param}}"` spreads the parameter's list into the array, so a
  template leaves room for an app's own cards, tabs, actions and facts.
- **`cn:organisation-detail`.** Header (legal form pill, legal status pill, register number chip, header line), key
  facts, establishments, officers and beneficial owners as tables, cases, contact persons, related organisations and
  history. Params bind the register and schema, the register-number and legal-form fields, the cases list and the
  contact persons card; list params add the app's widgets, side cards, tabs, header actions and facts.
- **`field-list` template column.** A table column (or row field) may be `template`, a field template or a list of them,
  the first that fills wins (an establishment's address on one line).
- **`facts` `itemTemplate`.** A list fact writes each entry from a template (`{code} {description}` for activity codes).

No manifest schema change: widget content is not validated by key, and `templateRef` is a free string. Without a
library ref, a spread or the two new keys nothing changes.

## Adoption

dossiq and pipelinq instantiate `cn:organisation-detail` in their own PRs after the release that carries this change.
