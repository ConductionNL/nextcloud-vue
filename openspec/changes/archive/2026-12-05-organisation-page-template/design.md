# Design: organisation-page-template

## Why a library template, not a widget

The organisation page is a whole page: header, tabs, side column and a dozen cards. A single "organisation widget" would
hide all of it behind one component that buildiq cannot edit card by card. A template expands to an ordinary detail
page at boot, so every card stays a normal widget that buildiq's delta (and the instantiation's `override`) can patch
by id.

## Why spread

`mergeManifestDelta` merges `widgets[]` by id but replaces every other array (`sideColumn`, `tabs`, `fields`,
`headerActions`). Making those keyed would change what an existing buildiq delta that replaces a side column does. A
spread placeholder keeps the merge rules as they are and lets the template say where an app's additions go.

## What differs per app

| param | dossiq | pipelinq |
|---|---|---|
| `register`/`schema` | `dossiq`/`kvkCompany` | `pipelinq`/`client` |
| `identifierField` | `kvkNumber` | `kvkNumber` |
| `casesList` | record-list on `case` by `requester` | record-list on dossiq's cases through pipelinq's `client-cases` endpoint |
| `contactPersons` | `parties` over the kvkCompany's person parties | record-list of `contact` by `client` |
| `sideCards` | contact moments, open tickets | contact moments |

## Restricted beneficial owners

The beneficial-owners card hides while `beneficialOwners` is empty. A schema that gives the property its own read
authorization strips it for a reader without the right, so that reader sees no card rather than an empty one.
