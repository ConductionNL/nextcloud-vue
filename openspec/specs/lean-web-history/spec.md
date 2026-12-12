# lean-web-history Specification

## Purpose

How the router history that `createLeanWebHistory` builds saves the scroll position when a page is left, without reading layout, so leaving an app page costs no forced layout.

## Requirements

### Requirement: Leaving a page reads no layout

The router history from `createLeanWebHistory` SHALL save the window scroll position where vue-router's web history saves it when the page is left, and SHALL NOT read the window's scroll position or any layout at that moment. The saved position SHALL be the one the window last reported on a `scroll` event, or `{ left: 0, top: 0 }` when the window has not scrolled. With vue-router 5 (one `pagehide` listener) the position SHALL be stored on `pagehide`, while `history.scrollRestoration` is `manual`, in `sessionStorage['vue-router:scroll']` under the key `<history.state.position><current path>`, keeping the entries already there. With vue-router 4 (one listener on both `pagehide` and `visibilitychange`) it SHALL be stored as `history.state.scroll` once the page is hidden.

#### Scenario: The reader leaves a page
- **GIVEN** a router built with `createLeanWebHistory(createWebHistory, base)`
- **WHEN** the page becomes hidden
- **THEN** vue-router's scroll map holds the last window scroll position for the current entry and no layout is read

#### Scenario: Scroll restoration is automatic
- **GIVEN** a vue-router 5 history from `createLeanWebHistory` and `history.scrollRestoration` is `auto`
- **WHEN** the page is left
- **THEN** nothing is stored, as vue-router stores nothing then

#### Scenario: The history is destroyed
- **GIVEN** a history from `createLeanWebHistory`
- **WHEN** `destroy()` is called
- **THEN** its scroll and unload listeners are removed along with vue-router's own

#### Scenario: Not vue-router's listener shape
- **GIVEN** a `createWebHistory` that registers neither vue-router 5's single `pagehide` listener nor vue-router 4's one listener on both `pagehide` and `visibilitychange`
- **WHEN** `createLeanWebHistory` wraps it
- **THEN** its history is returned unchanged
