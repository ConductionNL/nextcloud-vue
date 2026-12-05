# Design
`statusOf()` resolves the tone as `statusTones[message] || statusTones[status] || STATUS_TONES[status] || 'muted'`;
unknown tones in the map are dropped. The dot is a `::before` on the status span (`currentColor`), added by the
`cn-people-widget__status--dot` class, so it takes the tone colour without extra markup. Each tone class reads its own
variable with today's colour as the fallback.
