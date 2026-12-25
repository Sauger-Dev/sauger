# Silo Toprr

A [Silo](https://github.com/Silo-Server/silo-server) plugin that adds a **Toprr** page to the web sidebar:

- logo tiles for streaming services, studios and TV networks, each opening its movies and TV shows
- the top 10 movies and TV shows on each service
- **In library** titles open in Silo; the rest open Silo's request page

The idea follows [Toprr](https://github.com/glenngit/toprr). No code is taken from it.

## Install

1. In Silo, open Admin, Plugins, and add this repository URL:
   `https://raw.githubusercontent.com/Sauger-Dev/sauger/silo-toprr/silo-toprr/repository.json`
2. Install **Silo Toprr**.
3. In its settings, add a TMDB API key and your country code (default `GB`).
4. Reload Silo. **Toprr** appears in the sidebar.

Turn Requests on in Silo to request titles.

## Lists

Service lists are TMDB's most popular titles for that service in your country.
With an optional [Streaming Availability](https://www.movieofthenight.com/about/api) key,
Netflix, Prime Video, Disney+, Apple TV+ and HBO show the service's own Top 10 instead,
cached for a day.

## Limits

- Web only. Plugin pages do not appear in the TV or mobile apps.
- Profile age ratings do not filter these lists. Silo's request page still applies them.
- "In library" is checked across the whole server, not per profile.

## Build

`./build.sh` tests, builds linux/amd64 and linux/arm64 and rewrites `repository.json`.
Raise `version` in `manifest.json` first so Silo offers the update.

This product uses the TMDB API but is not endorsed or certified by TMDB.
