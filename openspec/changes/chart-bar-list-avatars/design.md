# Design

- Opt-in Boolean prop, default false: every existing bar list (Zuiddrecht, La Frankendesk, other KvK lists) renders as before.
- Initials are derived from the label, not from a user record: the label is what the reader sees, it needs no extra request and it works for any category that names a person. Rule: first letter of the first word, plus the first letter of the next word starting with an upper-case letter (skips Dutch tussenvoegsels: "Lotte de Graaf" is LG). One word gives one letter.
- The avatar is aria-hidden; the label stays the accessible text.
- Avatar colours: `--color-primary-element-light` background, `--color-primary-element-light-text` text (fallback `--color-primary-element`), so the kvk token set gives the board's #e6f2f5 / #00526e.
- Rows: list gap 14px, so a 28px avatar row stands 42px from the next (board pitch).
