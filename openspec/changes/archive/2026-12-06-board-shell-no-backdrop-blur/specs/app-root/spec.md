# app-root (delta)

## ADDED Requirements

### Requirement: A board-look shell draws no backdrop blur it cannot show

`CnAppRoot` SHALL mark its root `cn-app-root--opaque-shell` when its panels
cover the whole content area: the resolved look is `board`, the shell phase is
shown (not the capabilities, loading, dependency-missing or setup screens), and
the navigation is the library's own `CnAppNav` or there is none (`hideMenu`).
A root so marked SHALL draw no backdrop filter. Any other root keeps the
backdrop filter `NcContent` gives it.

#### Scenario: A board app with the library navigation

- **GIVEN** an app with `look: "board"` and no `#menu` override
- **WHEN** the shell is shown
- **THEN** the root carries `cn-app-root--opaque-shell`
- **AND** its computed `backdrop-filter` is `none`

#### Scenario: The default look keeps its blur

- **GIVEN** an app without the board look
- **WHEN** the shell is shown
- **THEN** the root does not carry `cn-app-root--opaque-shell`

#### Scenario: A custom navigation keeps the blur

- **GIVEN** a board-look app that overrides `#menu`
- **WHEN** the shell is shown
- **THEN** the root does not carry `cn-app-root--opaque-shell`
