// Replace Obsidian embeds of CSV files (![[data.csv]]) with Markdown tables.
//
// Runs on the copy of the vault inside Quartz's content folder, never on the
// vault itself. The first CSV row becomes the table header. A plain link to a
// CSV file ([[data.csv]]) is left alone and downloads the file.
//
// Usage: node csv-embeds.mjs <content dir>
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs"
import { join, dirname, basename, relative } from "node:path"

const contentDir = process.argv[2]
if (!contentDir) {
  console.error("usage: node csv-embeds.mjs <content dir>")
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

const files = walk(contentDir)
const csvFiles = files.filter((f) => f.toLowerCase().endsWith(".csv"))

// Resolve a link target the way Obsidian does: a path from the vault root,
// then a path from the note's folder, then a file name that is unique.
function resolve(target, noteDir) {
  for (const candidate of [join(contentDir, target), join(noteDir, target)]) {
    if (existsSync(candidate)) return candidate
  }
  const name = basename(target).toLowerCase()
  const matches = csvFiles.filter((f) => basename(f).toLowerCase() === name)
  if (matches.length === 1) return matches[0]
  // The vault prefix is part of the path here, so also try a target that
  // ends with the given path.
  const suffix = "/" + target.toLowerCase()
  const bySuffix = csvFiles.filter((f) => f.toLowerCase().endsWith(suffix))
  return bySuffix.length === 1 ? bySuffix[0] : null
}

// RFC 4180: quoted fields may hold commas, quotes ("") and line breaks.
function parseCsv(text) {
  const rows = []
  let row = []
  let field = ""
  let quoted = false
  text = text.replace(/^﻿/, "")
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ",") {
      row.push(field)
      field = ""
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++
      row.push(field)
      rows.push(row)
      row = []
      field = ""
    } else field += c
  }
  if (field !== "" || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""))
}

function cell(value) {
  return value.trim().replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>")
}

function toTable(rows) {
  if (rows.length === 0) return "*Empty table.*"
  const width = Math.max(...rows.map((r) => r.length))
  const pad = (r) => [...r, ...Array(width - r.length).fill("")]
  const line = (r) => "| " + pad(r).map(cell).join(" | ") + " |"
  const [header, ...body] = rows
  return [line(header), "| " + Array(width).fill("---").join(" | ") + " |", ...body.map(line)].join(
    "\n",
  )
}

const embed = /!\[\[([^\]|#]+\.csv)(?:\|[^\]]*)?\]\]/gi
let replaced = 0
let missing = 0

for (const note of files.filter((f) => f.endsWith(".md"))) {
  const lines = readFileSync(note, "utf8").split("\n")
  let fence = null
  let changed = false
  const out = lines.map((line) => {
    const opener = line.match(/^\s*(`{3,}|~{3,})/)
    if (opener) {
      if (fence === null) fence = opener[1][0]
      else if (opener[1][0] === fence) fence = null
      return line
    }
    if (fence !== null || !embed.test(line)) return line
    embed.lastIndex = 0
    changed = true
    return line.replace(embed, (whole, target) => {
      const file = resolve(target.trim(), dirname(note))
      if (!file) {
        missing++
        console.warn(`vault-site: ${relative(contentDir, note)}: no CSV file for ${whole}`)
        return whole
      }
      replaced++
      return "\n\n" + toTable(parseCsv(readFileSync(file, "utf8"))) + "\n\n"
    })
  })
  if (changed) writeFileSync(note, out.join("\n"))
}

console.log(`vault-site: ${replaced} CSV embeds rendered as tables, ${missing} not found`)
