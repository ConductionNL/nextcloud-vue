# Tasks: organisation-page-template

- [x] 1.1 `expandPageTemplates` resolves library templates; a manifest template with the same id wins.
- [x] 1.2 `"{{...param}}"` spreads a list parameter into an array.
- [x] 1.3 `validateManifest` accepts library template refs.
- [x] 1.4 `src/pageTemplates/organisationDetail.js`, exported with `LIBRARY_PAGE_TEMPLATES`.
- [x] 1.5 `field-list` table column `template` (first that fills).
- [x] 1.6 `facts` list `itemTemplate`.
- [x] 1.7 Tests: tests/pageTemplates/organisationDetail.spec.js, CnFieldListWidgetTemplateColumn.spec.js, CnFactsWidgetItemTemplate.spec.js.
- [x] 2.1 dossiq and pipelinq instantiate the template (their own PRs).
  - found shipped (or-12, 5 Dec): dossiq development `src/manifest.json` (`templateRef: "cn:organisation-detail"`) and pipelinq development `src/manifest.d/90-organisation-page.json` (`templateRef: "cn:organisation-detail"`, change organisation-register-profile-adoption)
