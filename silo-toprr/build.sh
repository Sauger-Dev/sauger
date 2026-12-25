#!/bin/sh
# Rebuild the binaries and the catalog. Raise "version" in manifest.json first.
set -eu
cd "$(dirname "$0")"
go test ./...
for arch in amd64 arm64; do
  CGO_ENABLED=0 GOOS=linux GOARCH=$arch go build -trimpath -buildvcs=false -ldflags "-s -w" -o "dist/silo-toprr-linux-$arch" .
done
go run ./tools/repoindex
