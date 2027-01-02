# CnIndexSourcePage

An index page whose register and schema the reader picks. CnPageRenderer mounts it for a manifest `type: "index"` page with `config.sourcePicker: true`; you do not mount it yourself.

```json
{ "id": "tables", "route": "/tables", "type": "index", "title": "Tables", "config": { "sourcePicker": true, "viewModes": ["table", "map"] } }
```

It draws [CnRegisterSchemaSelect](./cn-register-schema-select.md) above a [CnIndexPage](./cn-index-page.md) of the picked register and schema. Until both are picked it shows a hint instead of the list. The pick is kept in the address as `?register=<slug>&schema=<slug>`, and picking another register drops the schema.

The pick is also remembered for the browser session. When the address (and the `register` and `schema` props) name none, the page starts from the pick made earlier on any picker page and writes it into its address; an address that names a pick wins and becomes the remembered one. An app page that is not a `CnIndexSourcePage` shares the same pick through [`useSessionSourcePick`](../utilities/composables/use-session-source-pick.md). Without session storage the page behaves as before.

## Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `sourcePicker` | Boolean | `true` | The manifest flag that selects this page. It is not passed on to CnIndexPage. |
| `register` | String | `''` | Register slug to start from when the address names none. |
| `schema` | String | `''` | Schema slug to start from when the address names none. |
| `title` | String | `''` | Page title. Unset, the title is `<register> / <schema>`. |

Every other attribute, such as `viewModes` or `bulkActions`, goes to CnIndexPage. A declared bulk dialog receives the pick as `register` and `schema` props (through CnIndexPage's `bulkModalProps`), and `"bulkEdit": { "fields": "schema" }` offers the picked schema's settable fields.

## Slots

Every slot is passed on to CnIndexPage.
