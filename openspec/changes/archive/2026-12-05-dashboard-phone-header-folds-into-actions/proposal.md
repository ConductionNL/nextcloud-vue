# Proposal: dashboard-phone-header-folds-into-actions

## Why

Live check of pipelinq My work at 390px (28 Nov 2026, pipelinq `my-work-saved-views-and-phone` 9.1, REQ-MW-170) against board PqMobiel: the board draws the phone header as the title and one "Acties" button, which opens the quick actions (New ticket, New contact). `headerActionsViewport: "wide"` took the header actions off the phone, but nothing put them anywhere else, so on a phone the agent could no longer start a ticket from My work. The header also still drew a Refresh button and Arrange page next to the Actions menu, which the board does not draw. And the selected phone pill (the "All 10" chip) drew its label in the same main ink as its fill, so it could not be read: the board look's compact-group rule wins over the pill rule. The group headings ("OVERDUE", "TODAY") scrolled away with their rows, where REQ-MW-170 keeps a group's heading in view while its rows scroll.

## What changes

- CnDashboardPage: header actions that `headerActionsViewport` keeps off the window are items of the page's Actions menu instead (same dialogs, same `run()`, links stay links), and Arrange page (`layoutPanel`) moves into that menu too. The header's auto-refresh button stays off that window when the menu already offers Refresh.
- look-board.css: on a phone the chosen pill of a `phonePills` compact group reads in the background colour, the others in the main ink, with the pill's own 12px padding.
- CnRecordListWidget: `stickyGroupHeadings: true` keeps a group's heading at the top of the scroll area while its rows scroll under it.
