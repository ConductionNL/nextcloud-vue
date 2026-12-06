# app-root (delta)

## MODIFIED Requirements

### Requirement: A board-look shell draws no backdrop blur it cannot show

`CnAppRoot` SHALL mark its root `cn-app-root--opaque-shell` when its panels
cover the whole content area: the resolved look is `board`, the shell phase is
shown (not the capabilities, loading, dependency-missing or setup screens), and
the navigation is the library's own `CnAppNav` or there is none (`hideMenu`).
A root so marked SHALL draw no backdrop filter. A default-look shell follows
the requirement below; any other root keeps the backdrop filter `NcContent`
gives it.

#### Scenario: A board app with the library navigation

- **GIVEN** an app with `look: "board"` and no `#menu` override
- **WHEN** the shell is shown
- **THEN** the root carries `cn-app-root--opaque-shell`
- **AND** its computed `backdrop-filter` is `none`

#### Scenario: The default look is not an opaque shell

- **GIVEN** an app without the board look
- **WHEN** the shell is shown
- **THEN** the root does not carry `cn-app-root--opaque-shell`

#### Scenario: A custom navigation keeps the blur

- **GIVEN** a board-look app that overrides `#menu`
- **WHEN** the shell is shown
- **THEN** the root does not carry `cn-app-root--opaque-shell`

## ADDED Requirements

### Requirement: A default-look shell blurs only its navigation

`CnAppRoot` SHALL mark its root `cn-app-root--nav-blur` when the resolved look
is not `board`, the shell phase is shown, and the navigation is the library's
own `CnAppNav` (no `#menu` override, not `hideMenu`). A root so marked SHALL
keep `NcContent`'s background tint, SHALL draw no backdrop filter itself, and
its `CnAppNav` (class `cn-app-root__nav`) SHALL draw
`backdrop-filter: var(--filter-background-blur)`.

#### Scenario: A default-look app with the library navigation

- **GIVEN** an app without the board look and no `#menu` override
- **WHEN** the shell is shown
- **THEN** the root carries `cn-app-root--nav-blur`
- **AND** the root's computed `backdrop-filter` is `none`
- **AND** the navigation's computed `backdrop-filter` is the theme's background blur

#### Scenario: A custom navigation keeps NcContent's blur

- **GIVEN** a default-look app that overrides `#menu`
- **WHEN** the shell is shown
- **THEN** the root does not carry `cn-app-root--nav-blur`

#### Scenario: No navigation

- **GIVEN** a default-look app with `hideMenu`
- **WHEN** the shell is shown
- **THEN** the root does not carry `cn-app-root--nav-blur`
