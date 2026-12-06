# lean-web-history Specification

## Purpose

How the router history that `createLeanWebHistory` builds saves the scroll position when a page is left, without reading layout, so leaving an app page costs no forced layout.

## Requirements

### Requirement: Leaving a page reads no layout

The router history from `createLeanWebHistory` SHALL save the window scroll position into `history.state.scroll` when the page becomes hidden, exactly as vue-router's web history does, and SHALL NOT read the window's scroll position or any layout at that moment. The saved position SHALL be the one the window last reported on a `scroll` event, or `{ left: 0, top: 0 }` when the window has not scrolled.

#### Scenario: The reader leaves a page
- **GIVEN** a router built with `createLeanWebHistory(createWebHistory, base)`
- **WHEN** the page becomes hidden
- **THEN** `history.state.scroll` holds the last window scroll position and no layout is read

#### Scenario: The history is destroyed
- **GIVEN** a history from `createLeanWebHistory`
- **WHEN** `destroy()` is called
- **THEN** its scroll and unload listeners are removed along with vue-router's own

#### Scenario: Not vue-router's listener shape
- **GIVEN** a `createWebHistory` that does not register one listener on both `pagehide` and `visibilitychange`
- **WHEN** `createLeanWebHistory` wraps it
- **THEN** its history is returned unchanged
