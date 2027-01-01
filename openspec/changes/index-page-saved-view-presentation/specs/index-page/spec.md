## ADDED Requirements

### Requirement: A saved view opens in the presentation it was saved with

An index page MUST show an applied saved view in the view mode of its `presentation.viewType` when the page offers that mode, mapping OpenRegister's `kanban` to `board`. A view without a presentation, or with a mode the page does not offer, MUST keep the reader's mode. The board, calendar and gallery MUST read the applied view's own settings before the page config. When the view is left, cleared or replaced by a view without a presentation, and the page does not offer the board, calendar or gallery it was showing on its own, the page MUST return to its own view mode, or to the first mode it offers.

#### Scenario: A saved view opens in its saved presentation
- GIVEN an index page with saved views, and a saved view whose `presentation` is `{ viewType: "gallery", gallery: { coverField, titleField, cardFields, cardSize } }`
- WHEN the reader applies that view
- THEN the page switches to the gallery view mode, drawn with that view's gallery settings

#### Scenario: Board and calendar settings come from the view
- GIVEN a saved view whose `presentation` is `kanban` or `calendar` with its own status or date property
- WHEN the reader applies it
- THEN the page shows the board or calendar for that property

#### Scenario: A view without a presentation keeps the page's view mode
- GIVEN a saved view with no `presentation`
- WHEN the reader applies it
- THEN the view mode the reader had stays

#### Scenario: The reader can still switch
- GIVEN a view applied in its saved presentation
- WHEN the reader picks another view mode
- THEN the page shows that mode for this visit only, and the saved view is unchanged

#### Scenario: Leaving a view leaves a mode the page does not offer
- GIVEN a page that offers no calendar of its own, showing a saved calendar view
- WHEN the reader leaves or clears the view
- THEN the page shows its own view mode again, not an empty calendar
