# Proposal: record-notes-pickers

Board PqContactMoment files a conversation under two subjects, "Onderwerp" and "Tweede onderwerp", drawn as two selects in a row above the question. CnRecordNotesWidget writes one text field and one outcome select behind a button, so a contact-centre screen could not show the subjects it is filed under, nor let the agent change them while talking.

`content.pickers` adds selects above the text. Each writes its own field of the record as soon as a value is chosen (a PATCH of that key only, as the text already does). Generic: any record with fields chosen from a short list (a subject, a category, a reason). Opt-in; without `pickers` the widget is unchanged. No schema change.
