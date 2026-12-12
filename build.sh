#!/usr/bin/env bash
# Build an Obsidian vault repo into a Quartz site.
#
# Run from the root of a vault repo (Cloudflare Pages or Workers Builds does
# this). The vault repo needs no Quartz files: this script fetches a pinned
# Quartz release, copies the vault's notes into it, and writes the site to
# ./public. On Workers Builds it also writes the wrangler.jsonc that serves
# ./public, unless the vault repo has its own.
#
# Settings (environment variables, all optional):
#   VAULT_PREFIX    Path this repo has inside the main vault, such as
#                   "30 Work/Projects". Notes are placed there so
#                   vault-absolute wikilinks resolve. Empty for a root vault.
#   SITE_TITLE      Site title. Defaults to the repo folder name.
#   HOME_NOTE       Note to use as the home page, as a path from the repo
#                   root without .md, such as "Home". Defaults to a list of
#                   each folder's Overview note.
#   QUARTZ_VERSION  Quartz release tag. Defaults to the pinned version below.
#   OUTPUT_DIR      Where the site is written. Defaults to ./public.
set -euo pipefail

QUARTZ_VERSION="${QUARTZ_VERSION:-v5.5.0}"
BUILDER_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VAULT_DIR="$(pwd)"
VAULT_PREFIX="${VAULT_PREFIX:-}"
VAULT_PREFIX="${VAULT_PREFIX#/}"
VAULT_PREFIX="${VAULT_PREFIX%/}"
SITE_TITLE="${SITE_TITLE:-$(basename "$VAULT_DIR")}"
HOME_NOTE="${HOME_NOTE:-}"
HOME_NOTE="${HOME_NOTE%.md}"
OUTPUT_DIR="${OUTPUT_DIR:-$VAULT_DIR/public}"
WORK_DIR="$(mktemp -d)"
QUARTZ_DIR="$WORK_DIR/quartz"

echo "vault-site: Quartz $QUARTZ_VERSION, prefix '${VAULT_PREFIX:-<root>}'"

git clone --quiet --depth 1 --branch "$QUARTZ_VERSION" \
  https://github.com/jackyzha0/quartz.git "$QUARTZ_DIR"
rm -rf "$QUARTZ_DIR/content"

# Copy the vault's notes into Quartz, under the vault prefix.
CONTENT_DIR="$QUARTZ_DIR/content"
DEST_DIR="$CONTENT_DIR${VAULT_PREFIX:+/$VAULT_PREFIX}"
mkdir -p "$DEST_DIR"
tar -C "$VAULT_DIR" \
  --exclude=./.git --exclude=./.obsidian --exclude=./.claude --exclude=./.github \
  --exclude=./node_modules --exclude=./public \
  -cf - . | tar -C "$DEST_DIR" -xf -

# A home page, unless the vault has one at its root.
if [ ! -f "$CONTENT_DIR/index.md" ]; then
  INDEX_TITLE="$SITE_TITLE"
  {
    printf -- '---\ntitle: "%s"\n---\n\n' "${INDEX_TITLE//\"/\\\"}"
    if [ -n "$HOME_NOTE" ]; then
      if [ ! -f "$DEST_DIR/$HOME_NOTE.md" ]; then
        echo "vault-site: HOME_NOTE '$HOME_NOTE' is not a note in this repo" >&2
        exit 1
      fi
      printf -- '![[%s]]\n' "${VAULT_PREFIX:+$VAULT_PREFIX/}$HOME_NOTE"
    elif [ -n "$VAULT_PREFIX" ] && [ -f "$DEST_DIR/index.md" ]; then
      printf -- '![[%s/index]]\n' "$VAULT_PREFIX"
    else
      printf -- '## Projects\n\n'
      find "$DEST_DIR" -mindepth 2 -maxdepth 2 -name Overview.md -print0 \
        | sort -z \
        | while IFS= read -r -d '' overview; do
            rel="${overview#"$CONTENT_DIR"/}"
            rel="${rel%.md}"
            name="$(basename "$(dirname "$overview")")"
            printf -- '- [[%s|%s]]\n' "$rel" "$name"
          done
    fi
  } > "$CONTENT_DIR/index.md"
fi

# Site config: the builder's shared settings plus this site's title and URL.
cp "$BUILDER_DIR/quartz.config.yaml" "$QUARTZ_DIR/vault-site.config.yaml"
BASE_URL="${CF_PAGES_URL:-localhost}"
BASE_URL="${BASE_URL#https://}"
BASE_URL="${BASE_URL#http://}"
cat > "$QUARTZ_DIR/quartz.config.yaml" <<EOF
extends: ./vault-site.config.yaml
configuration:
  pageTitle: "${SITE_TITLE//\"/\\\"}"
  baseUrl: "${BASE_URL%/}"
EOF

cd "$QUARTZ_DIR"
npm ci --no-audit --no-fund --loglevel=error
npx quartz plugin install
npx quartz plugin install --from-config
npx quartz build --directory content --output public

rm -rf "$OUTPUT_DIR"
mv "$QUARTZ_DIR/public" "$OUTPUT_DIR"
rm -rf "$WORK_DIR"
echo "vault-site: wrote $OUTPUT_DIR"

# Workers Builds runs `wrangler deploy` or `wrangler preview` next, which
# need a Worker config. Workers Builds sets the Worker's name itself.
if [ "${WORKERS_CI:-}" = "1" ] \
  && [ ! -e "$VAULT_DIR/wrangler.jsonc" ] \
  && [ ! -e "$VAULT_DIR/wrangler.json" ] \
  && [ ! -e "$VAULT_DIR/wrangler.toml" ]; then
  WORKER_NAME="$(basename "$VAULT_DIR" | tr 'A-Z' 'a-z' | tr -c 'a-z0-9\n' '-')"
  cat > "$VAULT_DIR/wrangler.jsonc" <<EOF
{
  "name": "$WORKER_NAME",
  "compatibility_date": "2026-12-01",
  "workers_dev": true,
  "assets": {
    "directory": "./${OUTPUT_DIR#"$VAULT_DIR"/}",
    "not_found_handling": "404-page"
  },
  "preview_urls": true,
  "previews": {}
}
EOF
  echo "vault-site: wrote $VAULT_DIR/wrangler.jsonc"
fi
