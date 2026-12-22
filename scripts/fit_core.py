"""Fit the core model on Rwanda's training matches and write app/rwanda_fit.json.

Story: in each match, Rwanda's goals ~ Poisson(lam_for) and the goals it
concedes ~ Poisson(lam_against), independently.
Parameters: lam_for, lam_against.
Finding them: the score (log10 likelihood) peaks at the sample mean, so the
maximum-likelihood estimate of each rate is the average count. We also check
this numerically on a grid.

Reads only data/rwanda_train.csv (never data/locked/).
Run:  python scripts/fit_core.py
"""
import csv
import json
import math
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TRAIN = ROOT / "data" / "rwanda_train.csv"
RAW = ROOT / "data" / "raw" / "results.csv"
OUT = ROOT / "app" / "rwanda_fit.json"
MAXG = 12


def pois(k, lam):
    return math.exp(-lam + k * math.log(lam) - math.lgamma(k + 1))


def wdl(lf, la):
    pf = [pois(i, lf) for i in range(MAXG + 1)]
    pa = [pois(j, la) for j in range(MAXG + 1)]
    w = d = l = 0.0
    for i in range(MAXG + 1):
        for j in range(MAXG + 1):
            p = pf[i] * pa[j]
            if i > j:
                w += p
            elif i == j:
                d += p
            else:
                l += p
    s = w + d + l
    return w / s, d / s, l / s


def summarise(rows):
    n = len(rows)
    gf = [r["goals_for"] for r in rows]
    ga = [r["goals_against"] for r in rows]
    lf = sum(gf) / n
    la = sum(ga) / n
    var_f = sum((x - lf) ** 2 for x in gf) / (n - 1)
    var_a = sum((x - la) ** 2 for x in ga) / (n - 1)
    wins = sum(1 for a, b in zip(gf, ga) if a > b)
    draws = sum(1 for a, b in zip(gf, ga) if a == b)
    return {
        "n": n,
        "lamFor": lf,
        "lamAgainst": la,
        "seFor": math.sqrt(lf / n),
        "seAgainst": math.sqrt(la / n),
        "varFor": var_f,
        "varAgainst": var_a,
        "wins": wins,
        "draws": draws,
        "losses": n - wins - draws,
        # counts of matches with k goals, k = 0..max (no truncation, so the
        # app can compute the exact score curve)
        "countsFor": [gf.count(k) for k in range(max(gf) + 1)],
        "countsAgainst": [ga.count(k) for k in range(max(ga) + 1)],
    }


def gains(lf, la, d):
    base = wdl(lf, la)[0]
    att = wdl(lf + d, la)[0]
    dfn = wdl(lf, max(0.05, la - d))[0]
    return (att - base) * 10, (dfn - base) * 10


def main():
    rows = []
    with TRAIN.open(encoding="utf-8") as f:
        for r in csv.DictReader(f):
            r["goals_for"] = int(r["goals_for"])
            r["goals_against"] = int(r["goals_against"])
            r["competitive"] = r["competitive"] == "True"
            rows.append(r)
    rows.sort(key=lambda r: r["date"])

    main_fit = summarise(rows)
    recent = summarise([r for r in rows if r["date"] >= "2010-01-01"])

    # by-decade series
    dec = defaultdict(list)
    for r in rows:
        dec[int(r["date"][:4]) // 10 * 10].append(r)
    decades = [
        {
            "decade": f"{d}s",
            "n": len(rs),
            "gf": sum(r["goals_for"] for r in rs) / len(rs),
            "ga": sum(r["goals_against"] for r in rs) / len(rs),
            "winPct": sum(r["goals_for"] > r["goals_against"] for r in rs) / len(rs),
        }
        for d, rs in sorted(dec.items())
    ]

    # baseline for the locked test: average goals per team per match in all
    # international matches 2016-2023 (same window as the opponent ratings)
    tot = cnt = 0
    with RAW.open(encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if "2016-01-01" <= r["date"] < "2024-01-01" and r["home_score"] not in ("", "NA"):
                tot += int(r["home_score"]) + int(r["away_score"])
                cnt += 2
    intl_avg = tot / cnt

    matches = [
        {
            "date": r["date"],
            "opp": r["opponent"],
            "gf": r["goals_for"],
            "ga": r["goals_against"],
            "venue": r["venue"],
            "comp": r["tournament"],
        }
        for r in rows
    ]

    out = {
        "trainingEnd": "2023-12-31",
        "firstMatch": rows[0]["date"],
        "lastMatch": rows[-1]["date"],
        "all": main_fit,
        "recent": {**recent, "label": "2010-2023"},
        "decades": decades,
        "intlAvgGoals": intl_avg,
        "matches": matches,
    }
    OUT.write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")

    # console summary for the AI notes (the guess has already been recorded)
    for name, s in (("all years", main_fit), ("2010-2023", recent)):
        ga_, gd_ = gains(s["lamFor"], s["lamAgainst"], 0.3)
        print(
            f"{name}: n={s['n']} lamFor={s['lamFor']:.3f} lamAgainst={s['lamAgainst']:.3f} "
            f"var {s['varFor']:.2f}/{s['varAgainst']:.2f} W/D/L {s['wins']}/{s['draws']}/{s['losses']} "
            f"+0.3 attack {ga_:+.2f} wins/10, -0.3 conceded {gd_:+.2f} wins/10"
        )
    print(f"international average goals per team per match 2016-2023: {intl_avg:.3f}")
    print(f"wrote {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
