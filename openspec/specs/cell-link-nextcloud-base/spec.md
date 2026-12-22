# cell-link-nextcloud-base Specification

## Purpose

TBD - created by archiving change cell-link-nextcloud-base. Update Purpose after archive.

## Requirements

### Requirement: A link cell can name a path inside Nextcloud

A `link` cell widget with `widgetProps.base: "nextcloud"` SHALL resolve an href that starts with `/` through `generateUrl`, keeping its query and anchor, so the link carries the instance's web root and front controller. An href without `base`, or one that is absolute or protocol-relative, SHALL be used as written.

#### Scenario: A settings link on an instance without pretty URLs
- GIVEN a column with `widget: "link"`, `widgetProps: { href: "{settingsUrl}", base: "nextcloud" }` and a row whose settingsUrl is `/settings/admin/dossiq?tab=advanced#section-kcc`
- WHEN generateUrl answers `/index.php/settings/admin/dossiq` for the path
- THEN the link opens `/index.php/settings/admin/dossiq?tab=advanced#section-kcc`

#### Scenario: Without base
- GIVEN the same column without `base`
- THEN the link opens `/settings/admin/dossiq?tab=advanced#section-kcc`
