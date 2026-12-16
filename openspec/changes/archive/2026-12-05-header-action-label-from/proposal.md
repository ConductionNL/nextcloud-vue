# Proposal: header-action-label-from

## Why

dossiq's case page declares one generic session action, "Plan a session", shown when the case type declares sessions.
Board DqComplaints names it "Schedule hearing" for a complaint (nl "Hoorgesprek plannen"): the act is the case type's,
and its name should be too. Declaring one action per case type in the page is what decision 182 rules out.

## What changes

- A header action of CnDetailPage may carry `labelFrom`, a path in the record's context read like a `visibleWhen`
  field. Its value, a string or a language map read in the user's language, becomes the action's label wherever the
  page draws it (quick action button, primary button, Actions menu).
- A path that answers nothing keeps `label`. The manifest schema takes `labelFrom` on header actions.
