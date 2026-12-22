# files-compact-folder-line-option Specification

## Purpose

TBD - created by archiving change files-compact-folder-line-option. Update Purpose after archive.

## Requirements

### Requirement: a compact files list can leave its folder line out

A CnFilesWidget with `content.layout: 'compact'` MUST draw its folder line unless `content.folderLine` is exactly `false`; with `false` it MUST draw no folder line and no toolbar.

#### Scenario: Team files on a department dashboard
- GIVEN `content: { layout: 'compact', folderPath: '/Vergunningen', folderLine: false }`
- THEN no "Folder Vergunningen" line is drawn and the first file row follows the card header

#### Scenario: default
- GIVEN `content: { layout: 'compact', folderPath: '/Vergunningen' }`
- THEN the "Folder Vergunningen" line is drawn as before

### Requirement: a host style sets the compact row height

A compact row's block padding MUST be `var(--cn-files-row-padding-block, 7px)`.

#### Scenario: a token set with taller rows
- GIVEN a style that sets `--cn-files-row-padding-block: 12px`
- THEN each compact row has 12px above and below its text
