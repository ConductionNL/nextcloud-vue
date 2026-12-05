# A query preset can open its rows on another detail page

## Why
One index page serves several views through query presets (Pipelinq's Clients page: everyone, and organisations via
`?type=organization`). Organisations now have their own detail page (the shared `cn:organisation-detail` instance,
`OrganisationDetail`), but a preset cannot change where a row opens, so an organisation row still opens the general
client page. The KvK story needs its Ondernemingen view to open the register page (board PqCompany).

## What changes
- `rowRoute` joins `QUERY_PRESET_KEYS` and the v2 schema's preset properties: while the preset applies, a row opens that
  page, as `config.rowRoute` does for the whole page.
- A folder-sidebar scope does not take it (`scopeListLayout` excludes it, as it excludes `showAdd`).
