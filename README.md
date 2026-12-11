# vault-site

Builds an Obsidian vault repo into a [Quartz](https://quartz.jzhao.xyz) site. Vault repos hold only notes; this repo holds the build script and the shared Quartz settings. It contains no vault content, so it can be public.

## How a vault uses it

Each vault repo gets its own Cloudflare Pages project, connected to the vault repo with Git. Production builds from `main`, and every other branch gets a preview URL, so each PR has a rendered preview.

| Pages setting | Value |
| --- | --- |
| Framework preset | None |
| Build command | `git clone --quiet --depth 1 --branch v1 https://github.com/betterwithranch/vault-site.git /tmp/vault-site && bash /tmp/vault-site/build.sh` |
| Build output directory | `public` |
| Preview deployments | All branches |

Environment variables, set for both production and preview:

| Variable | Value |
| --- | --- |
| `NODE_VERSION` | `22.22.0` or newer (Quartz needs it) |
| `VAULT_PREFIX` | The repo's path inside the main vault, such as `30 Work/Projects`. Leave it unset for the main vault. |
| `SITE_TITLE` | The site's title |

Put Cloudflare Access in front of every vault site, covering the `pages.dev` address and `*.<project>.pages.dev` previews, before the first deploy. Vault sites are private.

## What the build does

1. Clones the pinned Quartz release (`QUARTZ_VERSION` in `build.sh`).
2. Copies the vault's notes to `content/<VAULT_PREFIX>/`, so vault-absolute wikilinks such as `[[30 Work/Projects/Example Project/Overview]]` resolve. `.git`, `.obsidian`, `.claude` and `.github` are skipped.
3. Writes a home page listing each folder's `Overview` note, unless the vault has a root `index.md`.
4. Builds with `quartz.config.yaml`, which extends Quartz's defaults.

Links to notes in another vault repo show as missing pages.

## Shared settings

`quartz.config.yaml` holds only changes from Quartz's defaults: no analytics, `CLAUDE.md` and `AGENTS.md` hidden, dates from frontmatter only, no RSS, social images or footer.

## Claude Code plugin

This repo is also a Claude Code plugin marketplace. Its `vault-publish` plugin has one skill, `publish-to-vault`. It tells agents to write documents into a vault repo as a pull request and to give you the PR's preview URL, instead of making a Claude artifact.

Install it once, at user level:

```
/plugin marketplace add betterwithranch/vault-site
/plugin install vault-publish@vault-site
```

The skill doesn't know which vaults you have. Name them in your user-level `CLAUDE.md`, for example:

```markdown
## Documents

Write documents to a vault repo with the publish-to-vault skill, not as Claude artifacts.

- Work A topics: owner/work-a-vault
- Everything else: owner/main-vault
```

## Changing the build

Vaults pin a release branch (`v1`), which only moves when you choose to. To change the build or upgrade Quartz:

1. Change it on `main`, then push it as a new release branch (`v2`).
2. Point one vault's build command at `v2` and check a PR preview.
3. Move the other vaults over.

To test locally, run `bash /path/to/vault-site/build.sh` from a vault repo's root and open `public/`.
