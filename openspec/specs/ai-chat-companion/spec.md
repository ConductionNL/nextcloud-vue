# ai-chat-companion

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [ai-chat-panel-dutch](../../changes/archive/2026-12-05-ai-chat-panel-dutch/)

## Purpose

Requirements first introduced by the `ai-chat-panel-dutch` change.

## Requirements

### Requirement: The chat panel reads in Dutch

Every string the AI chat panel translates SHALL have a Dutch and an English catalogue entry.

#### Scenario: An empty case chat
- GIVEN a Dutch user opens the assistant on a case with no conversation yet
- THEN the empty chat reads "Stel een vraag over wat u nu bekijkt."
