# Calendar widget: the start-time list reads CSS variables for its rows and type

## Why
compdiff kvk/LpTeamLead and kvk/LpStart (local measure 20261203-0813), card "Agenda": the boards draw each event as a
ruled row 64px apart (12px padding, 4px between rows, 46px time column, the time 13px medium in the theme's accent, the
title 15px medium, 2px above the place); `agendaLayout: 'start'` draws rows 54px apart with a 48px column, a 14px
semibold time in the text colour and a semibold title. The values are fixed in CnCalendarWidget's CSS, so a theme or
a placement cannot reach them.

## What changes
- The start-time list (`content.agendaLayout: 'start'`) reads `--cn-calendar-start-*` variables for the time column
  width, the gap, the row padding, the space between rows, the line height, the time's colour, size and weight, the
  space between title and place, the title's size and weight and the place's size. Every fallback is today's value,
  so nothing changes unless a theme or a placement sets one.
- Launchpad sets them per placement (`styleConfig.cssVars`) on the kvk start pages; nothing is named after a demo.
