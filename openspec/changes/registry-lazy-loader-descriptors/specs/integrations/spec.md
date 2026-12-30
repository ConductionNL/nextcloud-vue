## ADDED Requirements

### Requirement: Registering the built-in integrations evaluates no Vue
Every built-in and leaf integration descriptor MUST name its components with Vue-free `lazyLoader` markers. A bundle that only registers descriptors MUST NOT evaluate the `vue` module. In a bundle that has `utils/lazyComponent.js`, reading a descriptor's `tab`, `widget`, `widgetCompact`, `widgetExpanded` or `widgetEntity` MUST return one memoised `lazyComponent` wrapper per marker.

#### Scenario: a registering-only bundle
- GIVEN a module graph with `integrations/registry.js`, `integrations/builtin/index.js` and `integrations/builtin/leaves.js` and no `utils/lazyComponent.js`
- WHEN every built-in and leaf integration is registered
- THEN `vue` is never evaluated
- AND each stored `tab` and `widget` is a `lazyLoader` marker

#### Scenario: a rendering bundle
- GIVEN `utils/lazyComponent.js` is in the module graph
- WHEN `notesIntegration.widget` is read twice, or through a spread
- THEN each read returns the same `LazyCnNotesCardAdapter` wrapper

#### Scenario: a marker stored by another bundle
- GIVEN the shared registry holds a `lazyLoader` marker for a provider's tab or widget
- WHEN `useIntegrationRegistry().resolveTab`, `resolveWidget` or `resolveBaseWidget` returns it
- THEN the caller receives this bundle's `lazyComponent` wrapper, never the marker
