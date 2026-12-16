- [x] CnRecordNoteRows dispatches cn-record-notes:recorded after a recorded note with a rowLeaf
- [x] CnRecordListWidgetNotes: event with leaf props + note; none without a leaf
- [x] humaniq CnHoursWidget row surface listens (humaniq PR)
  Done in humaniq#696 (`src/integrations/rowHours.mjs` ROW_RECORDED_EVENT = `cn-record-notes:recorded`, CnHoursWidget books the row field on it for its own object only; `tests/js/rowHours.test.mjs` 4/4 on development, 5 Dec).
