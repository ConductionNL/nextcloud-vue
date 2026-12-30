# Hex wave background

## ADDED Requirements

### Requirement: The library draws a hex grid with a heartbeat behind a surface

The library SHALL provide `CnHexWaveBackground` and a framework-free `mountHexWave` that draw a honeycomb of pointy-top cells filling a positioned host, with fronts of light that start at one origin cell and travel outward as circles, in a double beat followed by rest.

#### Scenario: Fronts are circles from the origin
- GIVEN a grid mounted with an origin
- WHEN it is laid out
- THEN every cell's animation delay is its distance to the origin divided by the speed
- AND the origin cell holds the emblem when one is given, and no grid cell

#### Scenario: Pointy-top cells
- GIVEN any cell size
- THEN each cell has a vertex straight up and straight down, and no cell is rotated

### Requirement: The hex wave respects motion preferences and costs nothing when unseen

The grid MUST show a static pattern under `prefers-reduced-motion: reduce` or when disabled, MUST pause its animation while the document is hidden, and MUST be hidden from assistive technology and take no pointer events.

#### Scenario: Reduced motion
- GIVEN a user who asks for reduced motion
- WHEN the grid is shown
- THEN no cell animates

#### Scenario: Hidden tab
- GIVEN a mounted grid
- WHEN the document becomes hidden
- THEN the animation is paused until it is visible again

### Requirement: The theme owns the colours and the rhythm

The grid SHALL read its colours, peak opacity, speed, period and line width from `--cn-hex-wave-*` custom properties, with the approved Conduction design as fallback.

#### Scenario: A theme sets the light
- GIVEN a theme that sets `--cn-hex-wave-light`
- THEN the fronts use that colour
