# Proposal: settings-foldout-groups

## Why

CnAppNav rendered the entries of the Settings foldout (`section: "settings"`) flat: a group there showed its own name but none of its `children[]`, and a route-less group could not be opened at all. humaniq's Configuratie group (Administrations, Access grants, Payroll packs, Integrations) had no way in from the menu until humaniq#1443 moved it out of the foldout (helper-humaniq-1, 7 Dec 2026). Any other app with a group in the foldout has the same hole. The main list already supports one level of children; the foldout did not follow.

## What changes

- A group in the Settings foldout folds like a group in the main list: its visible children render under it, ordered and permission-filtered the same way, and a route-less group's title opens and closes it.
- The foldout opens on a page whose entry is a child of one of its groups, as it already did for its own entries; the group itself opens because its child is active.
