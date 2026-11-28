# Changelog

All notable changes to this repository are documented in this file. Each model release has its own tag.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- Site for web applications on GitHub Pages (CORS allowed): the files of every release, unchanged, the weights split into parts under 100 MB, with a manifest giving the size and SHA-256 of every file and part (`scripts/build-site.mjs`, workflow `pages.yml`, on demand and on each release).

- Weekly Dependabot updates for GitHub Actions.

### Fixed

- The manifest check accepts underscores in release names.
- The expected SHA-256 of `granite-r2-q8_0.gguf` is the output of the converter at engine tag v0.2.0 (`719ab1b3…`). The first value came from a converter built before the version bump, which is recorded in the file.

## granite-r2-q8_0-v1 - 2026-11-28

### Added

- granite-embedding-97m-multilingual-r2 converted to GGUF Q8_0 by semantic-atlas-convert (engine v0.2.0): `granite-r2-q8_0.gguf` (SHA-256 `719ab1b3…af29`), with the unchanged tokenizer and configuration, the Apache-2.0 license and a NOTICE.
- Reproducible build script, manifest check, and a release workflow that builds, checks, attests and publishes from a tag.
