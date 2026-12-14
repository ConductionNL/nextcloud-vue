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

Second, the spec read the paint record as soon as the page settled. A
software-composited browser presents a frame 100-200 ms after painting it, and
the LCP entry arrives only then, so the main region's final largest element was
often missing from the record: OpenRegister Registers reported 448-720 ms from
an earlier, smaller candidate where the final one's frame was 846-1209 ms, and
some pages fell back to an element outside the main region.

## What changes

- The recorder times the frame with `performance.now()` when the callback runs.
- Before reading, the spec lets the frames in flight present (three frames and
  100 ms, capped at 1.5 s) and counts only candidates attached by the time the
  page became usable.
- `PAINT_RECORDER` is exported (with its type) so the recorder can be tested.

The target, its scaling and everything else the spec judges are unchanged. Pages
whose boot holds the main thread will report later, truer first-content times.
