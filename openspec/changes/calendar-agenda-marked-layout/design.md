# Design
Reuses the `list` template branch: `markedLayout` swaps the time span for an absolutely placed mark and prefixes the
title with `formatStart(event)`. The bar colour follows `colorByCalendar` and `event.color` like the agenda view's
3px border; without a colour the theme's row-mark colour shows, so a theme set lines both lists up with one variable.
