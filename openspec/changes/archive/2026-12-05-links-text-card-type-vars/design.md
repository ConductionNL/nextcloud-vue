# Design
The colour is set on the label element itself, so a theme rule `a { color: ... !important }` on the link does not reach
the label through inheritance when the variable is set. Unset, both declarations resolve to `inherit`: no change for
any consumer.
