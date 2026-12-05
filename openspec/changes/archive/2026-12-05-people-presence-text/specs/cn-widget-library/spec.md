## ADDED Requirements

### Requirement: A people widget's presence line can be worded by its placement
CnPeopleWidget MUST word its presence line with `content.presenceSummaryText` when that is a non-blank text, replacing
`{present}` and `{total}`, both over the list and in the header note; otherwise it MUST keep "{present} of {total}
present".

#### Scenario: A team strip with its own wording
- GIVEN a people widget with presenceSummary true and presenceSummaryText "{total} collega's, {present} aanwezig"
- WHEN 9 of 11 listed colleagues are present
- THEN the presence line reads "11 collega's, 9 aanwezig"

#### Scenario: No wording given
- GIVEN a people widget with presenceSummary true and no presenceSummaryText
- THEN the presence line reads "9 of 11 present", as before
