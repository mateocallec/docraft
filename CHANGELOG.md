# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-07-27

### Added

- Initial release of Docraft.
- Field detection and replacement engine with configurable delimiters (default `{{` / `}}`).
- Support for `.docx`, `.odt`, `.pdf`, `.pages` (macOS only) and `.md` documents.
- Interactive CLI prompting for each detected field.
- Non-interactive mode via `--field KEY=VALUE` and `--data <file.json>`, for automation.
- `docraft config` subcommand to read/update the delimiter configuration.

[Unreleased]: https://github.com/mateocallec/docraft/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/mateocallec/docraft/releases/tag/v0.1.0
