# Design
`markers()` maps each marker's `reason` through `this.cnTranslate`, the host translate the widget already injects (default: identity). The host's catalogue (for Dossiq `l10n/nl.js`) holds the app's own source strings, so a stored source reason resolves; a reason in another language, or written by a person, is not a key and passes through unchanged.
