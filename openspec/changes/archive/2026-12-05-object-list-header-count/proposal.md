# Object list header count and outlined next-action buttons

## Why
A team lead's "Termijnen in gevaar" card shows its total right after the title in grey text, and each row's next
action as an outlined button. CnObjectListWidget could not report its total to the card title (only CnRecordListWidget
could), the count chip had one fixed look, and the `nextAction` cell only drew a borderless tertiary button.

## What changes
- CnObjectListWidget `content.headerCount: true` reports the list total in its `header` event (`count`); the dashboard
  card draws it after the title, as it already does for CnRecordListWidget.
- The dashboard count chip reads `--cn-widget-count-*` custom properties (align, padding, radius, background, color,
  font size, font weight), so a placement's `styleConfig.cssVars` can draw it as plain text. Unset, the chip is unchanged.
- The `nextAction` cell widget takes `widgetProps.bordered: true`: an outlined button (white, 1px border, 32px high,
  13px), tunable with `--cn-next-action-*`. Without it the button is unchanged.

All three default off, so no existing dashboard changes.
