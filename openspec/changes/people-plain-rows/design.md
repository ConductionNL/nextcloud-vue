# Design
The row element switches between `a` and `div` (`<component :is>`), keeping the `cn-people-widget__link` class so the
layout is the same; a plain row adds `cn-people-widget__link--plain`. The limit slices the loaded users; a search shows
every match.
