# vault-site

Builds an Obsidian vault repo into a [Quartz](https://quartz.jzhao.xyz) site. Vault repos hold only notes; this repo holds the build script and the shared Quartz settings. It contains no vault content, so it can be public.

## How a vault uses it

Each vault repo gets its own Cloudflare project, connected to the vault repo with Git. Production builds from `main`, and every other branch gets a preview URL, so each PR has a rendered preview. New vaults use a Worker. Older vaults use Pages, which Cloudflare no longer offers for new projects in the dashboard.

### Worker (new vaults)

Create it with **Workers & Pages → Create application → From Git repository**.

| Worker setting | Value |
| --- | --- |
| Build command | `git clone --quiet --depth 1 --branch main https://github.com/betterwithranch/vault-site.git /tmp/vault-site && bash /tmp/vault-site/build.sh` |
| Deploy command | `npx wrangler deploy` |
| Preview command | `npx wrangler preview` |
| Preview builds | On |
| Protect with Cloudflare Access | On |

On Workers Builds, `build.sh` writes a `wrangler.jsonc` that serves `public/` with preview URLs on, unless the vault repo has its own Wrangler config. Set the variables below as build variables.

### Pages (existing vaults)

| Pages setting | Value |
| --- | --- |
| Framework preset | None |
| Build command | The same as for a Worker |
| Build output directory | `public` |
| Preview deployments | All branches |

Put Cloudflare Access in front of the `pages.dev` address and `*.<project>.pages.dev` previews before the first deploy.

### Variables

| Variable | Value |
| --- | --- |
| `NODE_VERSION` | `22.22.0` or newer (Quartz needs it) |
| `VAULT_PREFIX` | The repo's path inside the main vault, such as `30 Work/Projects`. Leave it unset for the main vault. |
| `SITE_TITLE` | The site's title |
| `HOME_NOTE` | Optional. A note to use as the home page, as a path from the repo root without `.md`, such as `Home`. |

Vault sites are private: turn on Access before the first deploy.

## What the build does

1. Clones the pinned Quartz release (`QUARTZ_VERSION` in `build.sh`).
2. Copies the vault's notes to `content/<VAULT_PREFIX>/`, so vault-absolute wikilinks such as `[[30 Work/Projects/Example Project/Overview]]` resolve. `.git`, `.obsidian`, `.claude` and `.github` are skipped.
3. Writes a home page, unless the vault has a root `index.md`: the `HOME_NOTE` note if set, otherwise a list of each folder's `Overview` note.
4. Builds with `quartz.config.yaml`, which extends Quartz's defaults.
5. On Workers Builds, writes `wrangler.jsonc` unless the vault has a Wrangler config.

Links to notes in another vault repo show as missing pages.

## Shared settings

`quartz.config.yaml` holds only changes from Quartz's defaults: no analytics, `private` and `templates` folders hidden at any depth, `CLAUDE.md` and `AGENTS.md` hidden, dates from frontmatter only, no RSS, social images or footer.

## Changing the build

Every vault builds from `main`, so a change here reaches each vault on its next build. Before you merge a change, run the build against each vault and check the result.

To test locally, run `bash /path/to/vault-site/build.sh` from a vault repo's root and open `public/`.
