# Tasks: screens-relation-pages

## Implementation Tasks

### Task 1: A tab can hold a stack of widgets
- **spec_ref**: `openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-tab-can-hold-a-stack-of-widgets`
- **files**: `src/components/CnTabsWidget/CnTabsWidget.vue`, `src/css/look-board-detail.css`, `docs/components/cn-tabs-widget.md`
- [x] Implement: `widgetIds` resolution, stacked panel, label default, countFrom on the first list
- [x] Test: stack order, unresolved id skipped, label default, widgetId unchanged (`tests/components/CnTabsWidgetStack.spec.js`, e2e `e2e/screens-relation-pages.e2e.js`)

### Task 2: A record list
- **spec_ref**: `openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-record-list-shows-the-objects-that-point-at-this-record`
- **files**: `src/components/CnRecordListWidget/`, `src/utils/fillTemplate.js`, `src/components/CnDetailWidgetHost/CnDetailWidgetHost.vue`, `src/utils/widgetDispatch.js`, `src/components/CnWidgetGrid/registerDashboardWidgets.js`, `src/utils/libraryWidgetKeys.js`, `docs/components/cn-record-list-widget.md`
- [x] Implement: fetch, templates with formats, rows / feed / inline, header link and note with `{total}` (the detail host draws them in the card header), empty and error lines
- [x] Test: each presentation, first-filled trailing, total in the header, no fetch while a token is unresolved (`tests/components/CnRecordListWidget.spec.js`, `tests/utils/fillTemplate.spec.js`, `tests/components/CnDetailWidgetHostRendererHeader.spec.js`, e2e `e2e/screens-relation-pages.e2e.js`)

### Task 3: The facts card draws contact details, identity and a lead (on top of lane A's `facts`, #1477)
- **spec_ref**: `openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-the-facts-card-draws-contact-details-identity-and-a-lead`
- **files**: `src/components/CnFactsWidget/CnFactsWidget.vue`, `src/components/CnDetailWidgetHost/CnDetailWidgetHost.vue`, `src/css/look-board-detail.css`, `docs/components/cn-facts-widget.md`
- [x] Implement: email / phone / url / masked formats, reveal (event + `cn:facts:reveal` bus channel), copy, row icon, lead, text lines, constant text, action, header action (the detail host draws it in the card header, also on a side card)
- [x] Test: each key, reveal event, mailto and tel links, entries without the keys unchanged (`tests/components/CnFactsWidgetRelationKeys.spec.js`, `tests/components/CnDetailWidgetHostRendererHeader.spec.js`, e2e `e2e/screens-relation-pages.e2e.js`)

### Task 4: Constant and count header pills (schema 2.85.0)
- **spec_ref**: `openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-header-pill-can-be-a-constant-or-a-count`
- **files**: `src/utils/detailActionModel.js`, `src/components/CnDetailPage/CnDetailPage.vue`, `src/schemas/app-manifest-v2.schema.json`, `docs/components/cn-detail-page.md`
- [x] Implement: `text`, `countFrom` + `countLabel` (`resolvePill`, `pillCountSource`, `resolveCountPill`; CnDetailPage counts on record change and page refresh); schema 2.85.0
- [x] Test: constant pill, count 1 and 2, 0 and failure render nothing, field pill unchanged (`tests/components/CnDetailPageCountPills.spec.js`, schema spec)

### Task 5: Per-row count column
- **spec_ref**: `openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-list-column-can-count-related-objects-per-row`
- **files**: `src/utils/rowCountColumns.js`, `src/components/CnIndexPage/CnIndexPage.vue`, `src/css/index-page.css`, `docs/components/cn-index-page.md`
- [x] Implement and test — `countFrom` column: visible rows counted in one batch (`fetchListTotals`), `@row.<field>` filled per row, pill, "None" (nl "Geen") for 0, a consumer slot wins; jest `tests/utils/rowCountColumns.spec.js` + `tests/components/CnIndexPageRowCounts.spec.js` 5 passed; e2e `e2e/row-count-column.e2e.js` (harness `?l6=row-count-column`) 1 passed, mutation (count cells off) caught (or-12, 5 Dec)

### Task 6: Harness and e2e
- [x] `e2e/harness` person page with a stack tab, record lists and facts cards; `e2e/screens-relation-pages.e2e.js` — run 5 Dec (or-12): 7 passed (harness `?relation=person`, RelationPagesHarness.vue)

### Task 7: Live check
- [ ] shillinq ShKlant / ShLeveranciers pixel diff (lane R phase 2); pipelinq and dossiq through their lanes (round6/R/apply-*.md)
  - open (or-12, 5 Dec): a pixel diff of the consuming apps' pages against their boards, after the next `@conduction/nextcloud-vue@dev` reaches shillinq, pipelinq and dossiq; their lanes own those pages
  - pipelinq half measured, not ticked (pipelinq overflow lane, 6 Dec 2026): Nextcloud 34 + PostgreSQL 16, OpenRegister main 05438040, pipelinq development f01bc4d on 2.312.0-dev.22, demo seed, no nldesign theme (so every font and grey flag is the sandbox, not the page), compdiff from design-system f1f300c4 with PqCustomer and PqOrganisation rebuilt fresh. PqCustomer on ClientDetail (person): board 65 components, live 41, paired 25, flagged 21. PqOrganisation on ClientDetail (organisation): board 38, live 39, paired 24, flagged 24. Layout gaps left after the theme noise, on both boards: the page header title sits at 300,77 where the boards draw 292,96, with 4 header buttons against 5; the record-list cards (Zaken, Kennisbank, E-mails) have no rule under the title where the boards draw one, and their first row starts 4-12 px closer to the title; Kennisbank rows start 11 px further left than the board's 36; Berichten rows are inset 63.6 px against 23. The stack tabs, facts contact rows and count pills pair with their board components; the boards' extra side-state cards (Klant verwijderen, Als Verrijk met BRP niet lukt, Contactmoment registreren) have no live counterpart by design (they draw states, not the default page).
  - dossiq half measured, not ticked (dossiq-5 overflow, 6 Dec 2026): Nextcloud 34.0.6 + PostgreSQL 16.16, OpenRegister main, dossiq and opencatalogi development, `openregister:example-set:install zuiddrecht` (pipelinq not on the stack, so the boards' Tickets cards have no live source), compdiff from design-system main with `--ds zuiddrecht`, DqContact and DqOrganisation rebuilt fresh, no nldesign theme. DqContact on ContactDetail (Sanne de Vries): board 27 components, live 9, paired 9, missing 11 (side-state panels Contact verwijderen and Als bevragen van de BRP niet lukt, the empty-state card and the note-template listbox draw states, not the default page). DqOrganisation on OrganisationDetail (Buurtvereniging Oost): board 14, live 13, paired 9, missing 3, extra 1. The header, breadcrumb line, facts card, Zaken card, side cards (Bereikbaar via, Identiteit, Woonadres, Historie; KvK en adres, Hoofdcontact, Lopende zaken) and contact-moment rows pair with their board components. dossiq gaps against the boards: the contact page has no Documenten and no Notities card on its Overzicht, and Geslachtsnaam reads `Vries` where the board reads `de Vries` (the prefix is left out of that field); the organisation page's tab strip is Vestigingen / Functionarissen / Meer where the board draws Zaken / Contactmomenten / Contactpersonen / Bestanden / Historie with counts, its contact-person rows carry a trash icon where the board draws a Hoofdcontact pill and Hoofdcontact maken / Verwijderen text buttons, and it adds Kerngegevens and Vestigingen cards the board does not draw. These are dossiq page configuration, not this library change; queued for the dossiq lanes.
