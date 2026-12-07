"""Build a PPTX deck from docs/competition/BLECA_AI_PRESENTATION_CONTENT.md.

Format expected per slide:
## Slide N: Title
**Bullets**
- ...
**Visual**: text naming a screenshot file (optional)
**Speaker notes**: paragraph
usage: python3 deck.py <repoRoot> <out.pptx>
"""
import re
import sys
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Emu, Inches, Pt

root, out = Path(sys.argv[1]), Path(sys.argv[2])
src = (root / "docs/competition/BLECA_AI_PRESENTATION_CONTENT.md").read_text(encoding="utf-8")
shots = root / "docs/competition/screenshots"

PAPER, INK, BRAND, SUN, MUTED, WHITE = (RGBColor(0xF6, 0xF4, 0xEF), RGBColor(0x13, 0x20, 0x1A),
    RGBColor(0x15, 0x5A, 0x44), RGBColor(0xF5, 0xA5, 0x24), RGBColor(0x4F, 0x5B, 0x55), RGBColor(0xFF, 0xFF, 0xFF))
HEAD, BODY = "Georgia", "Arial"


def clean(text: str) -> str:
    text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
    text = re.sub(r"`(.+?)`", r"\1", text)
    text = re.sub(r"\[(.+?)\]\((.+?)\)", r"\1", text)
    return text.strip()


slides = []
for block in re.split(r"^## Slide \d+:\s*", src, flags=re.M)[1:]:
    title, _, body = block.partition("\n")
    bullets_part = re.search(r"\*\*Bullets\*\*\s*\n(.*?)(?=\n\*\*Visual\*\*|\n\*\*Speaker notes\*\*|\Z)", body, re.S)
    bullets = [clean(b) for b in re.findall(r"^\s*[-*]\s+(.+)$", bullets_part.group(1), re.M)] if bullets_part else []
    visual = re.search(r"\*\*Visual\*\*:?\s*(.+)", body)
    notes = re.search(r"\*\*Speaker notes\*\*:?\s*(.*?)(?=\n---|\n## |\Z)", body, re.S)
    slides.append({"title": clean(title), "bullets": bullets,
                   "visual": visual.group(1).strip() if visual else "",
                   "notes": clean(notes.group(1)) if notes else ""})

prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
W, H = prs.slide_width, prs.slide_height
blank = prs.slide_layouts[6]


def fill(slide, color):
    bg = slide.background.fill
    bg.solid()
    bg.fore_color.rgb = color


def textbox(slide, x, y, w, h, text, size, color, font=BODY, bold=False, anchor=MSO_ANCHOR.TOP):
    tb = slide.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = 0
    p = tf.paragraphs[0]
    r = p.add_run()
    r.text = text
    r.font.size, r.font.name, r.font.bold = Pt(size), font, bold
    r.font.color.rgb = color
    return tb


def screenshot_for(visual: str):
    for name in re.findall(r"([\w-]+\.png)", visual):
        p = shots / name
        if p.exists():
            return p
    return None


total = len(slides)
for i, s in enumerate(slides, 1):
    slide = prs.slides.add_slide(blank)
    dark = i in (1, total)
    fill(slide, INK if dark else PAPER)
    fg = WHITE if dark else INK
    # route motif: marigold dot + short line, top left
    dot = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(0.7), Inches(0.62), Inches(0.16), Inches(0.16))
    dot.fill.solid(); dot.fill.fore_color.rgb = SUN; dot.line.fill.background()
    textbox(slide, Inches(0.95), Inches(0.5), Inches(6), Inches(0.4), "BLECA AI", 12, SUN if dark else BRAND, BODY, True)
    if i not in (1,):
        textbox(slide, Inches(11.6), Inches(7.0), Inches(1.2), Inches(0.3), f"{i} / {total}", 10,
                RGBColor(0x9A, 0xA3, 0x9E) if dark else MUTED)
    img = screenshot_for(s["visual"])
    if i == 1:
        textbox(slide, Inches(0.7), Inches(2.2), Inches(11.5), Inches(1.6), s["title"], 54, WHITE, HEAD)
        sub = "\n".join(s["bullets"][:3])
        textbox(slide, Inches(0.7), Inches(4.1), Inches(10.5), Inches(2), sub, 22, RGBColor(0xD9, 0xE2, 0xDD))
    else:
        textbox(slide, Inches(0.7), Inches(1.05), Inches(12), Inches(1.2), s["title"], 36, fg, HEAD)
        text_w = Inches(6.1) if img else Inches(11.6)
        tb = slide.shapes.add_textbox(Inches(0.7), Inches(2.45), text_w, Inches(4.4))
        tf = tb.text_frame
        tf.word_wrap = True
        for j, b in enumerate(s["bullets"]):
            p = tf.paragraphs[0] if j == 0 else tf.add_paragraph()
            p.space_after = Pt(12)
            p.space_after = Pt(18 if not img else 12)
            r1 = p.add_run(); r1.text = "—  "; r1.font.color.rgb = SUN; r1.font.size = Pt(22); r1.font.name = BODY
            r2 = p.add_run(); r2.text = b; r2.font.size = Pt((26 if not img else 20) if len(s["bullets"]) <= 4 else (24 if not img else 18))
            r2.font.name = BODY; r2.font.color.rgb = fg
        if img:
            from PIL import Image
            iw, ih = Image.open(img).size
            box_w, box_h = Inches(5.6), Inches(4.6)
            scale = min(box_w / iw, box_h / ih)
            w, h = int(iw * scale), int(ih * scale)
            x = Inches(7.1) + (box_w - w) // 2
            pic = slide.shapes.add_picture(str(img), x, Inches(2.35), w, h)
            pic.line.color.rgb = RGBColor(0xDD, 0xD8, 0xCC)
            textbox(slide, Inches(7.1), Inches(2.35) + h + Inches(0.08), box_w, Inches(0.3),
                    "Screenshot with synthetic sample data", 9, MUTED)
    slide.notes_slide.notes_text_frame.text = s["notes"] + (f"\n\nVisual: {s['visual']}" if s["visual"] else "")

prs.save(out)
print(f"{len(slides)} slides -> {out}")
