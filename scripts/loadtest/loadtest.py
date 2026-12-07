#!/usr/bin/env python3
"""Small async load test for the BLECA AI API's read endpoints.

Runs a weighted mix of GET requests at one or more concurrency levels for a fixed
duration each, and prints requests/sec, latency percentiles and error rate per
endpoint and per level. AI endpoints (/api/v1/ai/*) are never called.

    python loadtest.py --base-url http://localhost:8000 --token "$TOKEN" \
        --concurrency 1 10 25 50 --duration 20

Tokens: pass --token several times (or --tokens-file, one per line); virtual users
are assigned tokens round-robin. For a LOCAL API that verifies legacy HS256 tokens
you may instead pass --mint-hs256-secret (the API's SUPABASE_JWT_SECRET) and
--mint-users N to mint N synthetic learner tokens. Never use that against a shared
or production deployment.

Requires: httpx (and PyJWT only for --mint-hs256-secret).
"""
from __future__ import annotations

import argparse
import asyncio
import json
import math
import random
import sys
import time
import uuid
from collections import defaultdict
from dataclasses import dataclass, field

import httpx

# name -> (path, weight, needs_auth). "{course_id}" is filled from GET /api/v1/courses.
DEFAULT_MIX: dict[str, tuple[str, int, bool]] = {
    "health": ("/health", 1, False),
    "health_ready": ("/health/ready", 1, False),
    "me": ("/api/v1/me", 2, True),
    "courses": ("/api/v1/courses", 3, True),
    "course_detail": ("/api/v1/courses/{course_id}", 2, True),
    "learner_profile": ("/api/v1/learner/profile", 3, True),   # dashboard summary
    "roadmap": ("/api/v1/roadmap/current", 2, True),
    "notifications": ("/api/v1/notifications", 3, True),
    "results": ("/api/v1/learner/results", 1, True),
    "certificates": ("/api/v1/learner/certificates", 1, True),
    "tutor_history": ("/api/v1/tutor/conversations", 1, True),
}


@dataclass
class Stats:
    latencies: list[float] = field(default_factory=list)  # seconds, successful + failed
    errors: int = 0
    status: dict[int | str, int] = field(default_factory=lambda: defaultdict(int))

    def add(self, seconds: float, status: int | str, ok: bool) -> None:
        self.latencies.append(seconds)
        self.status[status] += 1
        if not ok:
            self.errors += 1


def pct(sorted_values: list[float], p: float) -> float:
    if not sorted_values:
        return float("nan")
    k = max(0, min(len(sorted_values) - 1, math.ceil(p / 100 * len(sorted_values)) - 1))
    return sorted_values[k]


def summarize(stats: Stats, elapsed: float) -> dict:
    lat = sorted(stats.latencies)
    n = len(lat)
    return {
        "requests": n,
        "rps": n / elapsed if elapsed else 0.0,
        "p50_ms": pct(lat, 50) * 1000,
        "p95_ms": pct(lat, 95) * 1000,
        "p99_ms": pct(lat, 99) * 1000,
        "max_ms": (lat[-1] * 1000) if lat else float("nan"),
        "errors": stats.errors,
        "error_rate": stats.errors / n if n else 0.0,
        "status": dict(stats.status),
    }


def mint_tokens(secret: str, count: int) -> list[str]:
    import jwt  # PyJWT
    now = int(time.time())
    out = []
    for i in range(count):
        sub = str(uuid.uuid5(uuid.NAMESPACE_URL, f"bleca-loadtest-user-{i}"))
        out.append(jwt.encode({
            "sub": sub, "aud": "authenticated", "role": "authenticated",
            "email": f"loadtest{i}@example.invalid", "iat": now, "exp": now + 6 * 3600,
            "user_metadata": {"full_name": f"Load Test {i}"},
        }, secret, algorithm="HS256"))
    return out


async def prepare(client: httpx.AsyncClient, tokens: list[str], enroll: bool) -> str | None:
    """Warm each user (first request creates the profile), optionally enrol them in every
    published course, and return a course id for the course-detail endpoint."""
    course_id = None
    for tok in tokens:
        h = {"Authorization": f"Bearer {tok}"}
        r = await client.get("/api/v1/me", headers=h)
        r.raise_for_status()
        courses = (await client.get("/api/v1/courses", headers=h)).json()
        if courses and course_id is None:
            course_id = courses[0]["id"]
        if enroll:
            for c in courses:
                if not c.get("enrolled"):
                    (await client.post(f"/api/v1/courses/{c['id']}/enroll", headers=h)).raise_for_status()
    return course_id


async def run_level(base_url: str, tokens: list[str], mix: dict, concurrency: int,
                    duration: float, timeout: float, seed: int) -> tuple[dict[str, Stats], float]:
    names = list(mix)
    weights = [mix[n][1] for n in names]
    stats: dict[str, Stats] = {n: Stats() for n in names}
    limits = httpx.Limits(max_connections=concurrency, max_keepalive_connections=concurrency)
    async with httpx.AsyncClient(base_url=base_url, timeout=timeout, limits=limits) as client:
        start = time.perf_counter()
        deadline = start + duration

        async def user(idx: int) -> None:
            rng = random.Random(seed + idx)
            headers = {"Authorization": f"Bearer {tokens[idx % len(tokens)]}"} if tokens else {}
            while time.perf_counter() < deadline:
                name = rng.choices(names, weights)[0]
                path, _, auth = mix[name]
                t0 = time.perf_counter()
                try:
                    r = await client.get(path, headers=headers if auth else None)
                    stats[name].add(time.perf_counter() - t0, r.status_code, r.status_code < 400)
                except httpx.HTTPError as exc:
                    stats[name].add(time.perf_counter() - t0, type(exc).__name__, False)

        await asyncio.gather(*(user(i) for i in range(concurrency)))
        elapsed = time.perf_counter() - start
    return stats, elapsed


def print_level(concurrency: int, stats: dict[str, Stats], elapsed: float) -> dict:
    total = Stats()
    for s in stats.values():
        total.latencies += s.latencies
        total.errors += s.errors
        for k, v in s.status.items():
            total.status[k] += v
    rows = {name: summarize(s, elapsed) for name, s in stats.items() if s.latencies}
    overall = summarize(total, elapsed)
    print(f"\n=== concurrency {concurrency}  ({elapsed:.1f}s) ===")
    print(f"{'endpoint':<16}{'reqs':>7}{'rps':>9}{'p50ms':>9}{'p95ms':>9}{'p99ms':>9}{'maxms':>9}{'err%':>7}")
    for name, r in list(rows.items()) + [("ALL", overall)]:
        print(f"{name:<16}{r['requests']:>7}{r['rps']:>9.1f}{r['p50_ms']:>9.1f}{r['p95_ms']:>9.1f}"
              f"{r['p99_ms']:>9.1f}{r['max_ms']:>9.1f}{100 * r['error_rate']:>7.2f}")
    non_ok = {k: v for k, v in overall["status"].items() if not (isinstance(k, int) and k < 400)}
    if non_ok:
        print(f"non-2xx/3xx outcomes: {non_ok}")
    return {"concurrency": concurrency, "elapsed_s": elapsed, "overall": overall, "endpoints": rows}


async def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--base-url", default="http://localhost:8000")
    ap.add_argument("--token", action="append", default=[], help="Bearer token (repeatable)")
    ap.add_argument("--tokens-file", help="file with one bearer token per line")
    ap.add_argument("--mint-hs256-secret", help="LOCAL ONLY: mint HS256 test tokens with this secret")
    ap.add_argument("--mint-users", type=int, default=5)
    ap.add_argument("--concurrency", type=int, nargs="+", default=[1, 10, 25, 50, 100])
    ap.add_argument("--duration", type=float, default=20.0, help="seconds per concurrency level")
    ap.add_argument("--warmup", type=float, default=3.0, help="seconds of untimed warm-up first")
    ap.add_argument("--timeout", type=float, default=30.0)
    ap.add_argument("--endpoints", nargs="+", help=f"subset of: {' '.join(DEFAULT_MIX)}")
    ap.add_argument("--enroll", action="store_true", help="enrol every user in every published course first")
    ap.add_argument("--json-out", help="write all results to this JSON file")
    ap.add_argument("--seed", type=int, default=1)
    args = ap.parse_args()

    tokens = list(args.token)
    if args.tokens_file:
        tokens += [ln.strip() for ln in open(args.tokens_file, encoding="utf-8") if ln.strip()]
    if args.mint_hs256_secret:
        tokens += mint_tokens(args.mint_hs256_secret, args.mint_users)

    mix = dict(DEFAULT_MIX)
    if args.endpoints:
        unknown = set(args.endpoints) - set(mix)
        if unknown:
            ap.error(f"unknown endpoints: {sorted(unknown)}")
        mix = {k: v for k, v in mix.items() if k in args.endpoints}
    if not tokens:
        print("No tokens: only unauthenticated endpoints will be exercised.", file=sys.stderr)
        mix = {k: v for k, v in mix.items() if not v[2]}

    async with httpx.AsyncClient(base_url=args.base_url, timeout=args.timeout) as client:
        course_id = await prepare(client, tokens, args.enroll) if tokens else None
    if "course_detail" in mix:
        if course_id:
            path, w, auth = mix["course_detail"]
            mix["course_detail"] = (path.format(course_id=course_id), w, auth)
        else:
            mix.pop("course_detail")
    if not mix:
        ap.error("nothing to request")

    print(f"target {args.base_url}  users={len(tokens)}  endpoints={list(mix)}  duration={args.duration}s/level")
    if args.warmup > 0:
        await run_level(args.base_url, tokens, mix, min(args.concurrency), args.warmup, args.timeout, 0)

    results = []
    for c in args.concurrency:
        stats, elapsed = await run_level(args.base_url, tokens, mix, c, args.duration, args.timeout, args.seed)
        results.append(print_level(c, stats, elapsed))

    print("\n=== summary (all endpoints) ===")
    print(f"{'conc':>5}{'reqs':>8}{'rps':>9}{'p50ms':>9}{'p95ms':>9}{'p99ms':>9}{'err%':>7}")
    for r in results:
        o = r["overall"]
        print(f"{r['concurrency']:>5}{o['requests']:>8}{o['rps']:>9.1f}{o['p50_ms']:>9.1f}"
              f"{o['p95_ms']:>9.1f}{o['p99_ms']:>9.1f}{100 * o['error_rate']:>7.2f}")
    if args.json_out:
        with open(args.json_out, "w", encoding="utf-8") as f:
            json.dump({"base_url": args.base_url, "users": len(tokens), "duration_s": args.duration,
                       "mix": {k: {"path": v[0], "weight": v[1]} for k, v in mix.items()},
                       "levels": results}, f, indent=2, default=str)
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
