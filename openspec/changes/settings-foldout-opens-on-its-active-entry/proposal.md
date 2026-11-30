# Proposal: settings-foldout-opens-on-its-active-entry

## Why

An app page whose menu entry sits in the navigation's Settings foldout (LaunchPad's Marketplace, Reports and Flows; any app's configuration pages) opened with the foldout closed, so the reader saw no current entry at all. LaunchPad's change standard-navigation-on-app-pages (REQ-SHELL-020, Ruben 29 Nov 2026) requires the foldout to be open when the page loads so the active entry is visible. `NcAppNavigationSettings` keeps its open state internal and takes no prop for it.

## What changes

- CnAppNav opens the Settings foldout when the active entry is one of the foldout's entries: on mount and whenever the route moves onto such an entry. It never closes the foldout; the reader closes it as before.
