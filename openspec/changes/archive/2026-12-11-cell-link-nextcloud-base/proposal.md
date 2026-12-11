# Proposal: cell-link-nextcloud-base

## Why

dossiq#5868: on dossiq's Integrations page a connection's name links to its settings with `widgetProps.href: "{settingsUrl}"`, where `settingsUrl` is a path inside Nextcloud (`/settings/admin/dossiq?tab=advanced#section-kcc`). On an instance without pretty URLs, or under a subfolder web root, that path 404s: it needs `/index.php` and the web root in front. An app cannot add them in a manifest, because the base differs per instance.

## What changes

- The built-in `link` cell widget takes `widgetProps.base: "nextcloud"`: a resolved href that starts with `/` goes through `generateUrl`, so it carries the web root and the front controller where the instance needs them. The query and the anchor are kept.
- Without `base`, an href is used as written, as before.
