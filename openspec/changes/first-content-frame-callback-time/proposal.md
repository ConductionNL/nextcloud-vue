# First useful content is timed when the frame's callback runs

## Why

The perf spec times a page's first useful content as the first animation frame
after the main region's largest element was put into the document. The paint
recorder took that frame's time from the `requestAnimationFrame` callback's
timestamp argument. That argument is the time the frame was begun, and when a
long task blocks the main thread the frame is begun before the task and only
run after it. The recorded time then lies before the DOM change it is meant to
follow.

Measured on dossiq My work (reference stack, 5 warm loads): the page renderer
was attached at 435-645 ms, the argument said 251-459 ms, and the callback ran
at 512-834 ms. The spec reported first useful content of ~250-300 ms for a page
whose content did not exist until ~450-650 ms, and the number jumped between
~250 and ~800 ms from load to load.

## What changes

- The recorder times the frame with `performance.now()` when the callback runs.
- `PAINT_RECORDER` is exported (with its type) so the recorder can be tested.

The target, its scaling and everything else the spec judges are unchanged. Pages
whose boot holds the main thread will report later, truer first-content times.
