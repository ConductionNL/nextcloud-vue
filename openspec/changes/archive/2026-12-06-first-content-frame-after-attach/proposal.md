# Proposal: first-content-frame-after-attach

## Why
The perf spec timed "first useful content" as the main region's largest
contentful paint: presentation time. The sandbox reference stack's headless
Chromium composites in software (90-150 ms per 1920x1080 frame), so app pages
read 130-250 ms later than a GPU browser would show them, while the floor
(core Dashboard) pays little of it. Ruben chose (5 Dec 2026, option (b)) to time
it as the first frame after the main region's largest element is attached, and
to report LCP beside it.

## What changes
- The paint recorder also records, for every node put into the document (and
  every text change), the first `requestAnimationFrame` after that change.
- `firstContentMs` is that frame for the main region's largest element (its
  last LCP candidate): the latest of the change that attached it (or its
  nearest recorded ancestor) and the changes to its own text children. Without
  a recorded attach it is the LCP time, as before.
- `mainLcpMs` (that element's LCP) is reported beside it, in the result and in
  the summary line.
