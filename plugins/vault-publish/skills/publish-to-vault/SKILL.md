---
name: publish-to-vault
description: Write a document for the user (plan, report, runbook, analysis, decision record, notes) into their Obsidian vault repo as a pull request, and give them the PR's preview-site link to read it. Use this instead of creating a Claude artifact, Claude Doc or other hosted page whenever the user has vault repos, and when updating a document that already lives in a vault. Not for code changes, and not when the user explicitly asks for an artifact.
---

# Publish to vault

The user keeps documents in Obsidian vault repos: Git repos of Markdown notes. Each vault repo has a Cloudflare Pages site built by [vault-site](https://github.com/betterwithranch/vault-site). Every branch gets its own preview URL, behind Cloudflare Access, that rebuilds on each push. That preview is where the user reads what you write, so it replaces an artifact link.

## 1. Pick the vault repo

- Use the vault the user's instructions (CLAUDE.md, memory) name for this topic.
- If the session already works in a vault repo and the doc belongs there, use it.
- Otherwise ask which vault. Don't guess between vaults: they can belong to different companies.
- In a cloud session, attach the repo with write access and clone it.

## 2. Follow the vault's rules

Read the vault's `CLAUDE.md` or `AGENTS.md` before writing. Folder layout, file names, frontmatter and writing style come from there, not from this skill.

## 3. Choose the branch

- **Updating a doc that has an open PR:** push to that PR's branch. The preview URL stays the same.
- **New doc:** branch from the default branch. In a cloud session, use the branch the session was assigned.
- The preview address uses only the first 28 characters of the branch name, so keep the start of the name distinct.

## 4. Write the doc

- Markdown, with Obsidian wikilinks (`[[Folder/Note]]`) between notes in the vault and ordinary links to anything outside it.
- **Tables of data:** a CSV file next to the note, embedded with `![[file.csv]]`. The site shows it as a table with the first row as the header. Small tables can be plain Markdown.
- **Diagrams:** ` ```mermaid ` code blocks.
- **Interactive or custom-designed pages:** a self-contained `.html` file next to the note, with its CSS and JavaScript inline, linked from the note with `[[name.html]]`. The site serves it as its own page. There is nowhere to save data between visits.
- Never put credentials or secrets in a vault.

## 5. Commit, push and open the PR

- One PR per doc or topic. The title says which doc it adds or changes.
- Follow the session's rules for commit messages and PR descriptions.

## 6. Get the preview URL

Cloudflare Pages builds the branch a minute or two after each push. It then:

- adds a check run named **Cloudflare Pages** to the head commit, and
- comments on the PR with a table that includes the **Branch Preview URL**.

Read the URL from that comment (`gh api repos/<owner>/<repo>/issues/<number>/comments`). The comment is updated in place on later pushes.

If there is no comment yet, wait for the check run. Its `details_url` contains `/pages/view/<project>/`, and the branch URL is `https://<alias>.<project>.pages.dev`, where `<alias>` is the branch name lowercased, with each character other than `a-z` and `0-9` replaced by `-`, cut to 28 characters. Prefer the comment when it exists.

If the check run fails, tell the user the build failed, with the check's link, and don't give a preview URL as if it works. Broken YAML frontmatter is a common cause.

The site is behind Cloudflare Access, so fetching it from a session returns a redirect to a login page. That is expected. Use the check run's result to confirm the build, not a fetch of the site.

## 7. Report

Give the user the preview URL and the PR link. To link a note directly, append its site path: the note's path in the vault without `.md`, lowercased, with spaces replaced by `-`. A vault that is a folder of a larger vault adds that folder's path in front (for example `30-work/projects/`). If you don't know the site path, the branch preview URL alone is fine, because its home page lists the projects.

Don't also create an artifact for the same document.
