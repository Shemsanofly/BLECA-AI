// Export docs/competition/*.md to PDF (and DOCX for chosen files), rendering Mermaid to PNG.
// usage: node export.mjs <repoRoot> <outDir> [--docx a.md,b.md]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [root, outDir, ...rest] = process.argv.slice(2);
const docxList = (rest[rest.indexOf("--docx") + 1] || "").split(",").filter(Boolean);
const srcDir = path.join(root, "docs/competition");
const work = path.resolve("work");
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(path.join(work, "img"), { recursive: true });
fs.mkdirSync(outDir, { recursive: true });
const fonts = path.join(root, "frontend/app/fonts");
const mermaidJs = path.resolve("node_modules/mermaid/dist/mermaid.min.js");

const css = `
@font-face { font-family: Fraunces; src: url('${pathToFileURL(path.join(fonts, "Fraunces.woff2"))}'); font-weight: 100 900; }
@font-face { font-family: Instrument; src: url('${pathToFileURL(path.join(fonts, "InstrumentSans.woff2"))}'); font-weight: 100 900; }
html { font-family: Instrument, system-ui, sans-serif; color: #13201a; font-size: 10.5pt; line-height: 1.5; }
body { max-width: 170mm; margin: 0 auto; }
h1, h2, h3 { font-family: Fraunces, Georgia, serif; font-weight: 500; line-height: 1.15; color: #13201a; break-after: avoid; }
h1 { font-size: 24pt; margin: 0 0 6mm; padding-bottom: 3mm; border-bottom: 2px solid #155a44; }
h2 { font-size: 15pt; margin: 8mm 0 2mm; }
h3 { font-size: 12pt; margin: 5mm 0 1.5mm; }
a { color: #155a44; }
code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 9pt; background: #f1eee6; padding: 0 2px; border-radius: 2px; }
pre { background: #f6f4ef; border: 1px solid #e3ded2; padding: 3mm; overflow-wrap: anywhere; white-space: pre-wrap; font-size: 8.5pt; }
pre code { background: none; padding: 0; }
table { border-collapse: collapse; width: 100%; margin: 3mm 0; font-size: 9pt; break-inside: auto; }
th, td { border-bottom: 1px solid #ddd8cc; padding: 1.5mm 2mm; text-align: left; vertical-align: top; }
th { border-bottom: 1.5px solid #155a44; font-weight: 600; }
tr { break-inside: avoid; }
blockquote { margin: 3mm 0; padding: 1mm 4mm; border-left: 3px solid #f5a524; color: #3d4a43; }
img { max-width: 100%; display: block; margin: 3mm auto; break-inside: avoid; }
ul, ol { padding-left: 6mm; }
li { margin: 0.6mm 0; }
input[type=checkbox] { margin-right: 2mm; }
`;

const browser = await chromium.launch();
const mpage = await browser.newPage({ deviceScaleFactor: 2 });
await mpage.setContent(`<html><body style="margin:0;background:white"><div id="c"></div></body></html>`);
await mpage.addScriptTag({ path: mermaidJs });
await mpage.evaluate(() => window.mermaid.initialize({ startOnLoad: false, theme: "base", fontFamily: "Helvetica, Arial, sans-serif",
  themeVariables: { primaryColor: "#e6f1ec", primaryBorderColor: "#155a44", primaryTextColor: "#13201a", lineColor: "#155a44",
    secondaryColor: "#fdf3dc", tertiaryColor: "#f6f4ef", fontSize: "14px" } }));

const errors = [];
const files = fs.readdirSync(srcDir).filter((f) => /^BLECA_AI_.*\.md$/.test(f)).sort();
for (const f of files) {
  const base = f.replace(/\.md$/, "");
  let md = fs.readFileSync(path.join(srcDir, f), "utf8");
  let n = 0;
  const blocks = [...md.matchAll(/```mermaid\n([\s\S]*?)```/g)];
  for (const m of blocks) {
    n += 1;
    const id = `${base}-${n}`;
    const res = await mpage.evaluate(async ([id, code]) => {
      try {
        const { svg } = await window.mermaid.render("m" + id.replace(/[^a-zA-Z0-9]/g, ""), code);
        document.getElementById("c").innerHTML = svg;
        return { ok: true };
      } catch (e) { return { ok: false, err: String(e.message || e).slice(0, 300) }; }
    }, [id, m[1]]);
    if (!res.ok) { errors.push(`${f} diagram ${n}: ${res.err}`); md = md.replace(m[0], `*(Diagram ${n} could not be rendered)*\n`); continue; }
    const png = path.join(work, "img", `${id}.png`);
    await (await mpage.$("#c svg")).screenshot({ path: png, omitBackground: false });
    md = md.replace(m[0], `![](img/${id}.png)\n`);
  }
  const tmp = path.join(work, `${base}.md`);
  fs.writeFileSync(tmp, md);
  const title = (md.match(/^#\s+(.+)$/m) || [, base])[1];
  fs.writeFileSync(path.join(work, "style.css"), css);
  const html = path.join(work, `${base}.html`);
  execFileSync("pandoc", [tmp, "-f", "gfm", "-t", "html5", "-s", "--metadata", `pagetitle=${title}`, "--css", "style.css", "-o", html], { cwd: work });
  const page = await browser.newPage();
  await page.goto(pathToFileURL(html).href, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: path.join(outDir, `${base}.pdf`), format: "A4", printBackground: true,
    margin: { top: "18mm", bottom: "18mm", left: "18mm", right: "18mm" }, displayHeaderFooter: true,
    headerTemplate: `<div></div>`,
    footerTemplate: `<div style="font-size:7pt;color:#7a837e;width:100%;padding:0 18mm;display:flex;justify-content:space-between;font-family:Helvetica"><span>BLECA AI · BLECA SMARTLABS</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>` });
  await page.close();
  if (docxList.includes(f)) {
    execFileSync("pandoc", [tmp, "-f", "gfm", "-t", "docx", "--resource-path", work, "-o", path.join(outDir, `${base}.docx`)], { cwd: work });
  }
  console.log("exported", f, blocks.length ? `(${blocks.length} diagrams)` : "");
}
await browser.close();
if (errors.length) { console.log("MERMAID ERRORS:\n" + errors.join("\n")); process.exitCode = 2; }
