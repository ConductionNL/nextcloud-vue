# object-sidebar Specification

## Purpose

TBD - created by archiving change sidebar-tab-library-widgets. Update Purpose after archive.

## Requirements

### Requirement: A sidebar tab holds integrations and library widgets

A declared sidebar tab's widget `{ type: "integration", integrationId }` SHALL render the tab component of that registered integration with the object's id, register and schema, and SHALL render nothing when no integration has that id. A widget whose `type` is not a built-in, an app registry entry or a custom component, but is a library widget type, SHALL render that widget's renderer with its `content`, the object id and the object.

#### Scenario: The knowledge base in a client tab
- **GIVEN** a tab `{ "widgets": [{ "type": "integration", "integrationId": "xwiki" }] }` and the xwiki integration registered
- **THEN** the tab shows the xwiki integration's tab for the client

#### Scenario: A library search widget in a tab
- **GIVEN** a tab `{ "widgets": [{ "type": "kb-search", "content": { "space": "KCC" } }] }`
- **THEN** the tab shows kb-search with that content

### Requirement: A sidebar tab mounts its content when first opened

CnObjectSidebar SHALL list every tab it shows, and SHALL mount a tab's content (its component, its widgets, a registry provider's tab or a built-in tab's body) only once that tab has been the open tab. A tab's content SHALL stay mounted after the reader leaves the tab, so its state is kept when they return.

#### Scenario: The page opens on the first tab

- GIVEN a sidebar with the tabs Audit trail, Sharing and Access
- WHEN the page opens on Audit trail
- THEN only Audit trail's content is mounted
- AND Sharing and Access are listed but read nothing

#### Scenario: The reader opens a second tab and comes back

- GIVEN the reader opened Sharing after Audit trail
- WHEN they go back to Audit trail
- THEN Audit trail and Sharing stay mounted and neither mounts again
