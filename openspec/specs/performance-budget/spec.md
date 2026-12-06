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
document, or its text last changed, in ms from navigation start. When no such
change was recorded for the element it SHALL use the element's LCP time. The
element's LCP time SHALL be reported beside it (`mainLcpMs`, and in the summary
line). The 300 ms target and its scaling are unchanged.

#### Scenario: Content attached before it is presented

- **GIVEN** the main region's heading is attached in a change whose next frame starts at 182 ms and is presented (LCP) at 433 ms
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
