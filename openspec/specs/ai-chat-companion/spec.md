# ai-chat-companion Specification

## Purpose

TBD - created by archiving change ai-chat-panel-dutch. Update Purpose after archive.

## Requirements

### Requirement: The chat panel reads in Dutch

Every string the AI chat panel translates SHALL have a Dutch and an English catalogue entry.

#### Scenario: An empty case chat
- GIVEN a Dutch user opens the assistant on a case with no conversation yet
- THEN the empty chat reads "Stel een vraag over wat u nu bekijkt."
