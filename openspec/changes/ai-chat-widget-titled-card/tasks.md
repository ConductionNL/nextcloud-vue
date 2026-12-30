## 1. Build

- [x] 1.1 `ai-chat` in CONTENT_ONLY_TYPES; `titled` panel without titlebar, `menu` event; widget `header` with pill + menuActions; note, placeholder, sendLabel (tests/components/CnAiChatWidgetEmbedded.spec.js, 3 cases red on development)
- [x] 1.2 dossiq: case-assistant-chat content pill "Hermiq", note, placeholder, sendLabel
  - 5 Dec 2026 (filinq, overflow): checked on dossiq development 5f7dab88, `src/menu-layout.simple.json` widget `case-assistant-chat` (type `ai-chat`, tab `ai-oversight`). Its content sets `pill: "Hermiq"`, a `note` (with `noteFrom` hermiq residency), `placeholder: "Ask something about this case"` and `sendLabel: "Ask"`.
- [ ] 1.3 Live check DqZaakAssistent after release
  - 6 Dec 2026 (or-x3): not done. On a live dossiq (development, nc-vue 2.312.0-dev.23) without Hermiq the Assistent tab and side card draw the set-up state, so the chat itself needs a stack with hermiq enabled. Seen there and fixed in CnDetailWidgetHost: the set-up text named the widget in English ("What the assistant did on this case heeft de app Hermiq nodig"); it now goes through the host's translate (`tests/components/CnDetailWidgetHost.requiredApp.spec.js`).
