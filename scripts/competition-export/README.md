# Competition document exports

Regenerates `docs/competition/exports/` from the Markdown in `docs/competition/`.

Needs Node 20 with Playwright and Chromium, `pandoc`, Python 3 with `python-pptx` and Pillow.

```bash
cd scripts/competition-export
npm init -y && npm install mermaid@11
node export.mjs ../.. ../../docs/competition/exports --docx BLECA_AI_PRD.md,BLECA_AI_COMPETITION_PITCH.md,BLECA_AI_BUSINESS_MODEL.md,BLECA_AI_JUDGES_QUESTIONS_AND_ANSWERS.md,BLECA_AI_LIVE_DEMO_SCRIPT.md,BLECA_AI_PRESENTATION_CONTENT.md
python3 deck.py ../.. ../../docs/competition/exports/BLECA_AI_PRESENTATION.pptx
```

- `export.mjs` renders each Mermaid diagram to PNG in a headless browser, then uses pandoc
  to make HTML (printed to PDF in the brand fonts) and Word files.
- `deck.py` builds the 16:9 deck from `BLECA_AI_PRESENTATION_CONTENT.md` (one slide per
  `## Slide N:` heading; bullets, visual and speaker notes), placing the named screenshots.
  It uses Georgia and Arial so it looks the same on machines without the brand fonts.
