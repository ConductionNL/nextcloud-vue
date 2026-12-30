---
status: reviewed
---

# performance-budget

## Purpose

How the library's perf spec (testing/performance.js) times a page's first useful content against the 300 ms target.

## Requirements

### Requirement: First useful content is the first frame after the main region's largest element is attached

The perf spec SHALL time a page's first useful content as the first animation
frame after the main region's largest element (the last largest-contentful-paint
candidate inside the visible ready root, else the page's) was put into the
document, or its text last changed, in ms from navigation start. The frame
SHALL be timed when its animation-frame callback runs, never by the frame's
begin timestamp, so a frame begun before a long task is not timed before the
change it follows. Before reading, the spec SHALL let the frames in flight be
presented (three more frames and 100 ms, at most 1.5 s), so a candidate painted
before the page became usable is not missed because its entry is delivered
late, and it SHALL count only candidates attached by the time the page became
usable. When no such change was recorded for the element it SHALL use the
element's LCP time. The element's LCP time SHALL be reported beside it
(`mainLcpMs`, and in the summary line). The 300 ms target and its scaling are
unchanged.

#### Scenario: A frame begun before a long task

- **GIVEN** the main region is attached at 470 ms by a long task, and the next frame was begun at 291 ms but its callback runs at 555 ms
- **WHEN** the page is measured
- **THEN** the attach is timed at 555 ms, not 291 ms

#### Scenario: The largest candidate is presented after the page settles

- **GIVEN** a software-composited browser that presents each frame 100-200 ms after painting it, and the main region's largest element attached at 850 ms in a page usable at 950 ms
- **WHEN** the page is measured
- **THEN** first useful content is that element's frame, not an earlier, smaller candidate's

#### Scenario: Content put in after the page was usable

- **GIVEN** a larger line attached at 900 ms in a page usable at 600 ms
- **WHEN** the page is measured
- **THEN** it does not count; first useful content is the last candidate attached by 600 ms

#### Scenario: Content attached before it is presented

- **GIVEN** the main region's heading is attached in a change whose next frame runs at 182 ms and is presented (LCP) at 433 ms
- **WHEN** the page is measured
- **THEN** first useful content is 182 ms and its largest contentful paint 433 ms

#### Scenario: Text arrives after the element

- **GIVEN** the heading was attached (frame 120 ms) and its text arrived later (frame 260 ms)
- **WHEN** the page is measured
- **THEN** first useful content is 260 ms

#### Scenario: No attach recorded

- **GIVEN** no DOM change was recorded for the largest element
- **WHEN** the page is measured
- **THEN** first useful content is its LCP time

### Requirement: Usable is timed in the page, not by the test's polling

The perf spec SHALL time when a page became usable (ready root visible,
document loaded, no loading indicator on screen, no tracked fetch or XHR in
flight, holding for the quiet window) inside the page, on the page's own clock,
with a recorder installed before every document, and SHALL read that time back
once after the fact. The test SHALL NOT poll the page while the measured load
runs, so the harness's own work does not count against the page. The floor and
the measured page SHALL be timed the same way. Budgets and allowances are not
changed by this (Ruben, 13 Dec 2026: fix the measurement first).

#### Scenario: A page whose last fetch ends after its content is in place

- **GIVEN** a page whose ready root is visible at 240 ms and whose last tracked fetch ends at 420 ms
- **WHEN** the page is measured
- **THEN** it is usable at 420 ms, read from the page, and the test issued no polling calls during the load

#### Scenario: A DOM change seen at the next frame

- **GIVEN** the change that makes the page ready happens at 240 ms and the frame that checks it runs at 290 ms
- **WHEN** the page is measured
- **THEN** it is usable at 240 ms

### Requirement: The perf spec measures the page a returning user opens

Before measuring an app's pages, the perf spec SHALL mark that app's non-gating
setup wizard (`CnAppRoot`'s optional-setup dialog,
`cn-setup-wizard-dismissed:{appId}:{setup.version}`) as dismissed in the test
page, for every manifest `setup.version`, as it already marks the support
dialog and the walkthrough as seen. A user closes that wizard once per browser;
every later load is the one the speed rule judges. A gating (required) setup
step is not affected.

#### Scenario: An app with an optional setup wizard

- **GIVEN** an app whose manifest declares only optional setup steps and whose status carries no server-side dismissal
- **WHEN** the perf spec measures one of its pages in a fresh browser context
- **THEN** the setup wizard does not open on the priming load or on any measured load
