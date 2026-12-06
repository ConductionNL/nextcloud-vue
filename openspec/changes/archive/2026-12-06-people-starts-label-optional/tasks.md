# Tasks

- [x] `startsLabel()` honours `showFields.starts === false`; component docblock names the key
- [x] Jest: switched off on its own line and in the joined line; absent key and `showFields` without `starts` keep it
- [x] launchpad: zuiddrecht seed sets `showFields.starts: false` on Today's New colleagues placement (not the Intranet one) once a -dev release carries this
  Seen live 6 Dec 2026 (pipelinq lane, overflow) on NC 34 + PostgreSQL 16, launchpad development + launchpad#3653 (nextcloud-vue 2.312.0-dev.33), `launchpad:demo:load --seed zuiddrecht-boards`, signed in as pieter: launchpad#3653 sets `showFields.starts: false` on the Today page's New colleagues placement only.
- [x] Measure zuiddrecht style=baarn LpToday New colleagues: Yasmina's line has no start label
  Seen live 6 Dec 2026 (pipelinq lane, overflow) on NC 34 + PostgreSQL 16, launchpad development + launchpad#3653 (nextcloud-vue 2.312.0-dev.33), `launchpad:demo:load --seed zuiddrecht-boards`, signed in as pieter: /apps/launchpad/demo-vandaag New colleagues reads "Yasmina El Amrani · Permits adviser · Permits team" with no start label; /apps/launchpad/demo-intranet still reads "... · Starts Friday". Measured in the default style: thematiq (baarn) was not on this stack, and the label is content, not style.
