# manifest-map-widget Specification

## Purpose

`CnMapWidget` shows a picture with pins in pixel coordinates. Answers
the larpinq `worlds-maps` dependency (REQ-WMP-002).

## Requirements

### Requirement: An image layer shows a picture in flat coordinates

`CnMapWidget` SHALL accept a layer `{ type: "image", url, width,
height }`. A map with an image layer SHALL use flat pixel coordinates
with `(0, 0)` at the picture's top left, `x` to the right and `y` down,
SHALL fit the whole picture on open, and SHALL NOT pan far beyond it.
Other layers beside an image layer SHALL be skipped with a warning.

#### Scenario: The valley of Aldmoor

- GIVEN a world map page with an image layer of 2400 by 1600 pixels
- WHEN a player opens it
- THEN the whole picture is shown, undistorted
- AND dragging cannot move the picture out of view

### Requirement: Markers on an image map are placed by pixel

On an image map, markers SHALL read `xField` and `yField` (default `x`
and `y`) from their rows and SHALL be placed at those pixels at every
zoom level. A row without both numbers SHALL NOT be plotted and SHALL be
counted in a note.

#### Scenario: A pin on the city

- GIVEN a pin "Aldmoor city" at x 820, y 610
- WHEN the player zooms in twice
- THEN the pin stays on the city drawn at that spot
- AND clicking it opens the popup with a link to "The city of Aldmoor"

### Requirement: A click on an image map answers in pixels

On an image map the `click` event SHALL carry `{ x, y }` in the
picture's pixels, rounded and clamped to the picture. On a geographic
map it SHALL keep carrying `{ lat, lng }`.

#### Scenario: Add pin here

- GIVEN a game master on the valley map
- WHEN she clicks the north gate on the picture
- THEN the click event carries the gate's pixel position

<!-- Synced from form-signature-audio-location-fields (archived 2026-12-05). -->

### Requirement: A map page can show the user's position

`CnMapPage` SHALL accept `showUserLocation` and `centerOnUser`, both
false by default, from the page's `config`. With `showUserLocation`,
`CnMapWidget` SHALL draw a position marker with an accuracy circle each
time a position is found. With `centerOnUser`, the page SHALL ask for
the position once when the map is ready and centre on it. A refused or
unavailable position SHALL show a note on the map and SHALL leave the
record markers in place. A page with neither option SHALL behave as
before.

#### Scenario: A field worker sees where they are

- GIVEN a map page "Meldingen in de buurt" with `showUserLocation: true` and `centerOnUser: true`
- WHEN a field worker opens it on a phone and allows location
- THEN the map centres on them
- AND a position marker with an accuracy circle shows among the report markers

#### Scenario: A refusal does not break the map

- GIVEN the same page
- WHEN the field worker refuses location
- THEN the report markers still show
- AND a note says their position is not available

#### Scenario: An existing map page is unchanged

- GIVEN a map page without `showUserLocation` or `centerOnUser`
- WHEN a user opens it
- THEN no position is requested
- AND no position marker is drawn
