# CnContactCasesWidget

The contacts leaf's two surfaces: a name search, and one contact's cases panel. One component, registered under two widget types so a manifest places either without code.

- `contact-search` (index surface): a search field. Part of a name, an e-mail address or an organisation (two characters or more) finds contacts in the reader's own address books. A result opens that contact's panel, with "Back to the results".
- `contact-cases` (detail surface): one contact's panel straight away. The contact's UID comes from `content.contactUid`, or from the record in view at `content.contactUidPath` (default `contactUid`).

The panel lists every object the contact is linked to, grouped by schema under the schema's title with a count. Each row shows the object's title as a link to it, the link role and the status. An object the reader may not see is counted in one line ("1 more item you may not see"), never named.

## Content shape

```json
{ "id": "contacts", "type": "contact-search", "title": "Contacts" }
```

```json
{ "id": "contact-cases", "type": "contact-cases", "title": "Cases", "content": { "contactUidPath": "contactUid" } }
```

| Key | Meaning |
|-----|---------|
| `contactUid` | Open this contact's panel straight away. |
| `contactUidPath` | Read the contact's UID from the record in view at this dotted path. |
| `searchEndpoint` | The name search, `/apps/openregister/api/integrations/contacts/search` by default. Answers `{ results: [{ uid, fullName, email, organisation }] }`. |
| `casesEndpoint` | The panel, with `{uid}`, `/apps/openregister/api/integrations/contacts/{uid}/cases` by default. Answers `{ groups: [{ schema, label, count, rows: [{ objectUuid, title, status, url, role }] }], unreadable, truncated }`. |

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `content` | `Object` | `{}` | The widget configuration above. |
| `objectData` | `Object` | `null` | The record in view on a detail page, read through `content.contactUidPath`. |

## Usage

```js
import { CnContactCasesWidget } from '@conduction/nextcloud-vue'
```

Importing the library registers both widget types; a manifest only declares them.
