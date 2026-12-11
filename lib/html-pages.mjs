// Serve HTML files from the vault as standalone pages.
//
// Quartz copies non-Markdown files as they are but drops the .html extension,
// so report.html is written as "report" and browsers download it. This script
// restores the extension, which Cloudflare Pages then serves at /report and
// /report.html. Links to these pages get data-router-ignore and
// data-no-popover, so Quartz opens them as full pages instead of swapping them
// into the current page or previewing them on hover.
//
// Usage: node html-pages.mjs <site dir>
import { readdirSync, readFileSync, writeFileSync, renameSync, openSync, readSync, closeSync } from "node:fs"
import { join, relative, sep } from "node:path"

const siteDir = process.argv[2]
if (!siteDir) {
  console.error("usage: node html-pages.mjs <site dir>")
  process.exit(1)
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) walk(path, out)
    else out.push(path)
  }
  return out
}

function startsLikeHtml(path) {
  const fd = openSync(path, "r")
  const buf = Buffer.alloc(512)
  const n = readSync(fd, buf, 0, buf.length, 0)
  closeSync(fd)
  const head = buf.subarray(0, n).toString("utf8").replace(/^﻿/, "").trimStart().toLowerCase()
  return head.startsWith("<!doctype html") || head.startsWith("<html")
}

const files = walk(siteDir)
const slugs = new Set()
for (const file of files) {
  const name = file.split(sep).pop()
  if (name.includes(".") || !startsLikeHtml(file)) continue
  renameSync(file, file + ".html")
  slugs.add(relative(siteDir, file).split(sep).join("/"))
}

let links = 0
if (slugs.size > 0) {
  const anchor = /<a\b([^>]*?)\bdata-slug="([^"]+)"([^>]*)>/g
  for (const page of files.filter((f) => f.endsWith(".html"))) {
    const html = readFileSync(page, "utf8")
    const updated = html.replace(anchor, (whole, before, slug, after) => {
      if (!slugs.has(slug) || whole.includes("data-router-ignore")) return whole
      links++
      return `<a${before}data-slug="${slug}" data-router-ignore data-no-popover${after}>`
    })
    if (updated !== html) writeFileSync(page, updated)
  }
}

console.log(`vault-site: ${slugs.size} HTML pages kept as pages, ${links} links updated`)
