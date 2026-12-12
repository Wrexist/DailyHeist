#!/usr/bin/env python3
"""Tally the jury: vetoes, weighted geometric mean, per-juror Borda rank.
Usage: python3 jury/tally.py [--status proposed] [--top 15] [--write]
Scores live in jury/backlog.json; weights in jury/weights.json."""
import json, math, sys, pathlib

ROOT = pathlib.Path(__file__).parent
JURORS = ["design", "puzzle", "ux", "art", "feel", "retention", "viral", "eng", "qa", "player", "legal", "producer"]


def main():
    args = sys.argv[1:]
    status = args[args.index("--status") + 1] if "--status" in args else None
    top = int(args[args.index("--top") + 1]) if "--top" in args else 15
    weights = json.loads((ROOT / "weights.json").read_text())["weights"]
    backlog = json.loads((ROOT / "backlog.json").read_text())
    items = [i for i in backlog["ideas"] if status is None or i.get("status") == status]

    for it in items:
        s = it["scores"]
        missing = [j for j in JURORS if j not in s]
        if missing:
            raise SystemExit(f"{it['id']}: missing scores from {missing}")
        wsum = sum(weights[j] for j in JURORS)
        it["_score"] = round(math.exp(sum(weights[j] * math.log(max(s[j], 0.5)) for j in JURORS) / wsum), 2)
        it["_veto"] = it.get("vetoes", [])
        # A juror scoring 2 or less flags a near-veto worth reading.
        it["_flags"] = [j for j in JURORS if s[j] <= 2]

    alive = [i for i in items if not i["_veto"]]
    borda = {i["id"]: 0.0 for i in alive}
    for j in JURORS:
        for pos, it in enumerate(sorted(alive, key=lambda x: -x["scores"][j])):
            borda[it["id"]] += weights[j] * (len(alive) - pos)
    for it in alive:
        it["_borda"] = round(borda[it["id"]], 1)
        # value per effort, gently: a 0.5-day idea is not 4x better than a 2-day one
        it["_value"] = round(it["_score"] / (0.6 + 0.4 * it.get("effort", 1)), 2)
    alive.sort(key=lambda x: (-x["_score"], -x["_borda"]))

    print(f"{'rank':<5}{'id':<22}{'score':>6}{'borda':>8}{'value':>7}{'days':>6}  title")
    for n, it in enumerate(alive[:top], 1):
        print(f"{n:<5}{it['id']:<22}{it['_score']:>6}{it['_borda']:>8}{it['_value']:>7}{it.get('effort', '?'):>6}  {it['title']}")
    vetoed = [i for i in items if i["_veto"]]
    if vetoed:
        print("\nVetoed:")
        for it in vetoed:
            print(f"  {it['id']:<22} by {', '.join(it['_veto'])}: {it.get('veto_reason', '')}")

    if "--write" in args:
        lines = ["| # | Idea | Score | Borda | Days |", "|---|---|---|---|---|"]
        lines += [f"| {n} | {it['title']} | {it['_score']} | {it['_borda']} | {it.get('effort', '?')} |" for n, it in enumerate(alive[:top], 1)]
        (ROOT / "ranking.md").write_text("# Current ranking\n\n" + "\n".join(lines) + "\n")


if __name__ == "__main__":
    main()
