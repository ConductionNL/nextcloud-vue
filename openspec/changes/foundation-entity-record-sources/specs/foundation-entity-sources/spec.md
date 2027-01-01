# Foundation entity sources

## ADDED Requirements

### Requirement: A detail page reads an OpenRegister schema, register or source as its record
A `type: "detail"` page whose `config.entitySource` is `schemas`, `registers` or `sources` SHALL read its record with one request to `/apps/openregister/api/<collection>/{id}`, without the manifest naming the url, and feed it to the header, pills, widgets and `@objectId` / `@object.*` tokens as a fetched object.

#### Scenario: A schema detail page reads its schema once
- **Given** a `type: "detail"` page with `"config": { "entitySource": "schemas" }` on route `/schemas/:id`
- **When** the page mounts with a schema id
- **Then** it reads `GET /apps/openregister/api/schemas/{id}` once, and the header title, pills, `facts` and `info` widgets and the `@objectId` / `@object.*` tokens read the schema as they read a fetched object.

#### Scenario: Registers and sources read the same way
- **Given** the same page with `"entitySource": "registers"` or `"entitySource": "sources"`
- **When** the page mounts with an id
- **Then** it reads `/apps/openregister/api/registers/{id}` or `/apps/openregister/api/sources/{id}` the same way.

#### Scenario: Tabs, body sections and actions receive the entity
- **Given** such a page whose `widgets` include a `tabs` widget, `bodyWidgets` that mount registered host components, and a `facts` widget with header `actions`
- **When** the record has loaded
- **Then** every tab and body section receives the record and its id, and a widget action with an `@source.<field>` or `@object.<field>` token resolves against the entity.

#### Scenario: An action that asks for the update right
- **Given** a `facts` action on such a page with `requires: "update"`
- **When** the record has loaded
- **Then** the action is drawn without a rights read, because a foundation entity has no register and schema to read object rights on, and OpenRegister decides when the action runs.

#### Scenario: A refused or missing entity
- **Given** OpenRegister answers the single read with 403 or 404
- **When** the page mounts
- **Then** the not-found state renders and no other request is sent.

#### Scenario: An unknown foundation source
- **Given** a manifest naming an unknown foundation source
- **When** the page mounts
- **Then** the console warning names the known sources and the page shows no record, as `resolveRecordSource` does today.
