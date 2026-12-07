# Load-test raw output

Produced by `scripts/loadtest/loadtest.py` on 2026-12-07, on one machine (4 vCPU Xeon
2.3 GHz, 16 GB RAM, PostgreSQL 16 on loopback). Load generator and API ran on the
same machine, so results at 50+ concurrent users are partly limited by the generator.
Synthetic data: 20 minted learner accounts, 6 published courses, 18 modules, 72 lessons.
Read-only API mix; no AI endpoints were called.

| File | Code | Workers | Levels |
|---|---|---|---|
| `2026-12-07_baseline_f9e4744_1worker.txt` | commit f9e4744 (before this work) | 1 | 1, 10, 25, 50, 100 (25 s each) |
| `2026-12-07_baseline_f9e4744_4workers.txt` | commit f9e4744 | 4 | 1, 10, 25, 50, 100 (25 s each) |
| `2026-12-07_before_1worker.txt` | commit 8e8745b (same data layer as baseline) | 1 | 1, 10, 50 (15 s each) |
| `2026-12-07_after_1worker.txt` | batched nested reads + cached foreign keys | 1 | 1, 10, 50 (15 s each) |
| `2026-12-07_after_4workers.txt` | same as above | 4 | 10, 50 (15 s each) |

The before/after pair ran back to back against the same database.
