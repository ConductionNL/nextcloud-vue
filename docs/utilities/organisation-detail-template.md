# organisationDetailTemplate

The organisation page as a library page template, id `cn:organisation-detail`.
It renders an organisation over any schema that carries OpenRegister's
`registered-organisation` party profile: the header with the register number
and legal form, key facts, establishments, officers, beneficial owners, the
organisation's cases, its contact persons, related organisations and history.

An app instantiates it from its manifest; it does not have to declare it:

```json
{
  "pageInstances": [
    {
      "templateRef": "cn:organisation-detail",
      "params": {
        "id": "OrganisationDetail",
        "route": "/organisations/:id",
        "register": "pipelinq",
        "schema": "client",
        "title": "Organisatie",
        "identifierField": "kvkNumber",
        "identifierLabel": "KVK-nummer",
        "legalFormField": "legalForm",
        "casesList": { "register": "pipelinq", "schema": "request", "filter": { "client": "{{objectId}}" } },
        "contactPersons": { "id": "contacts", "type": "record-list", "title": "Contactpersonen" }
      }
    }
  ]
}
```

## Parameters

Required: `id`, `route`, `register`, `schema`, `title`, `identifierField`,
`identifierLabel`, `legalFormField`, `casesList` (record-list content) and
`contactPersons` (a widget definition). A missing required parameter is a named
expansion error; the page is skipped, the app keeps running.

Optional: `breadcrumb`, `headerMeta`, `legalStatusLabels`, `legalStatusColors`,
`financialYearEndLabels`, `keyFacts[]`, `headerActions[]`, `quickActions[]`,
`widgets[]`, `overviewWidgetIds[]`, `sideCards[]`, `tabs[]`. An absent optional
parameter drops its key. The list parameters are spread into the page with
`"{{...param}}"`, so an app adds cards and tabs instead of replacing them.

## Widget ids

`org-key-facts`, `org-establishments`, `org-officers`, `org-beneficial-owners`
(shown only when `beneficialOwners` is not empty), `org-cases`, `org-related`,
`org-history`, `org-panels`. Manifest deltas patch the expanded page by these ids.

Labels and vocabulary (roles, authority, interest bands) are data on the
records, not code. Words for coded values come in through the `*Labels`
parameters.
