## 1. Build

- [x] 1.1 Side card panel look, pill shown; stacked input (tests/components/CnAiChatWidgetEmbedded.spec.js)
- [x] 1.2 Board amend: DqZaakAssistent draws dictation and attach under the input (users keep features)
  - 5 Dec 2026 (filinq, overflow): checked on design-system main d9e082d, `screens-src/zuiddrecht/DqCaseAssistant.dc.html` (DqZaakAssistent aliases to it in `screens-src/board-aliases.json`). In the Assistent side card the input row wraps: the text box (`flex: 1 1 calc(100% - 104px)`) and "Vragen" share the first line, and "Dicteren" and "Bestand toevoegen" wrap under them.
- [ ] 1.3 Live check DqZaakAssistent
  - 6 Dec 2026 (or-x3): not done. On a live dossiq (development, nc-vue 2.312.0-dev.23) without Hermiq the Assistent tab and side card draw the set-up state, so the chat itself needs a stack with hermiq enabled. Seen there and fixed in CnDetailWidgetHost: the set-up text named the widget in English ("What the assistant did on this case heeft de app Hermiq nodig"); it now goes through the host's translate (`tests/components/CnDetailWidgetHost.requiredApp.spec.js`).
