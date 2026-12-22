"""Open the locked test set ONCE and write app/test_report.json (STOP gate 3).

Only runs with --student-approved, after the student says yes in chat.
Appends the date and time it was opened to AI-NOTES.md. Refuses to run a
second time.

Run:  python scripts/open_test.py --student-approved
"""
import argparse
import csv
import json
import math
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOCKED = ROOT / "data" / "locked" / "rwanda_test.csv"
FIT = ROOT / "app" / "rwanda_fit.json"
RATINGS_ALL = ROOT / "data" / "team_ratings_all.json"
OUT = ROOT / "app" / "test_report.json"
NOTES = ROOT / "AI-NOTES.md"
MAXG = 12


def pois(k, lam):
    return math.exp(-lam + k * math.log(lam) - math.lgamma(k + 1))


def wdl(lf, la):
    pf = [pois(i, lf) for i in range(MAXG + 1)]
    pa = [pois(j, la) for j in range(MAXG + 1)]
    w = sum(pf[i] * pa[j] for i in range(MAXG + 1) for j in range(MAXG + 1) if i > j)
    d = sum(pf[i] * pa[i] for i in range(MAXG + 1))
    l = sum(pf[i] * pa[j] for i in range(MAXG + 1) for j in range(MAXG + 1) if i < j)
    s = w + d + l
    return w / s, d / s, l / s


def gains(lf, la, d=0.3):
    base = wdl(lf, la)[0]
    return (wdl(lf + d, la)[0] - base) * 10, (wdl(lf, max(0.05, la - d))[0] - base) * 10


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--student-approved", action="store_true")
    args = ap.parse_args()
    if not args.student_approved:
        raise SystemExit("Refusing: the locked test set opens only with --student-approved (STOP gate 3).")
    if OUT.exists() and json.loads(OUT.read_text(encoding="utf-8")).get("opened"):
        raise SystemExit("Refusing: the locked test set has already been opened once.")

    opened_at = datetime.now().isoformat(timespec="seconds")

    fit = json.loads(FIT.read_text(encoding="utf-8"))
    ra = json.loads(RATINGS_ALL.read_text(encoding="utf-8"))
    lf, la = fit["all"]["lamFor"], fit["all"]["lamAgainst"]
    avg = fit["intlAvgGoals"]
    rw = ra["teams"]["Rwanda"]
    zero = {"attack": 0.0, "defence": 0.0}

    rows = []
    with LOCKED.open(encoding="utf-8") as f:
        for r in csv.DictReader(f):
            rows.append({"date": r["date"], "opp": r["opponent"], "gf": int(r["goals_for"]),
                         "ga": int(r["goals_against"]), "venue": r["venue"]})
    n = len(rows)

    def opp_rates(m):
        o = ra["teams"].get(m["opp"], zero)
        h = ra["home"]
        f_ = math.exp(ra["base"] + rw["attack"] - o["defence"] + (h if m["venue"] == "home" else 0))
        a_ = math.exp(ra["base"] + o["attack"] - rw["defence"] + (h if m["venue"] == "away" else 0))
        return f_, a_

    models = {
        "Core model (Rwanda's two rates)": lambda m: (lf, la),
        "Baseline (average international rates)": lambda m: (avg, avg),
        "Opponent model (team ratings)": opp_rates,
    }
    scores, totals, per_match = [], [], {}
    aw = sum(m["gf"] > m["ga"] for m in rows)
    ad = sum(m["gf"] == m["ga"] for m in rows)
    al = n - aw - ad
    for name, rates in models.items():
        s = 0.0
        pw = pd = pl = 0.0
        probs = []
        for m in rows:
            f_, a_ = rates(m)
            s += math.log10(pois(m["gf"], f_)) + math.log10(pois(m["ga"], a_))
            w, d, l = wdl(f_, a_)
            pw += w
            pd += d
            pl += l
            probs.append((w, d, l))
        per_match[name] = probs
        scores.append({"name": name, "score": s, "perMatch": s / n})
        gap = (abs(pw - aw) + abs(pd - ad) + abs(pl - al)) / (3 * n)
        totals.append({"model": name, "win": pw, "draw": pd, "loss": pl,
                       "actualWin": aw, "actualDraw": ad, "actualLoss": al, "avgGap": gap})

    # calibration of P(win) in coarse bins, for the opponent model (the core
    # model gives every match the same P(win), so it has only one bin)
    opp_name = "Opponent model (team ratings)"
    edges = [(0.0, 0.25, "under 25%"), (0.25, 0.45, "25-45%"), (0.45, 1.01, "over 45%")]
    bins = []
    for lo, hi, label in edges:
        idx = [i for i, p in enumerate(per_match[opp_name]) if lo <= p[0] < hi]
        if idx:
            bins.append({"label": label, "n": len(idx),
                         "predicted": sum(per_match[opp_name][i][0] for i in idx) / len(idx),
                         "actual": sum(rows[i]["gf"] > rows[i]["ga"] for i in idx) / len(idx)})
    bin_gap = sum(abs(b["predicted"] - b["actual"]) * b["n"] for b in bins) / max(1, sum(b["n"] for b in bins))
    core_gap = totals[0]["avgGap"]

    # verdict for the opponent model: are its confident predictions too extreme?
    if bin_gap <= 0.08:
        verdict, why = "calibrated", f"its predicted win chances are within {round(bin_gap * 100)} points of what happened, on average."
    else:
        low = [b for b in bins if b["predicted"] < 0.35]
        high = [b for b in bins if b["predicted"] >= 0.35]
        too_extreme = (all(b["actual"] > b["predicted"] for b in low) and all(b["actual"] < b["predicted"] for b in high))
        too_timid = (all(b["actual"] < b["predicted"] for b in low) and all(b["actual"] > b["predicted"] for b in high))
        if too_extreme:
            verdict, why = "overconfident", "where it was most sure, results were less extreme than it predicted."
        elif too_timid:
            verdict, why = "underconfident", "results were more extreme than it predicted."
        else:
            verdict, why = ("overconfident" if bin_gap > 0.15 else "calibrated"), \
                f"the average gap is {round(bin_gap * 100)} points, with no clear pattern."

    tf = sum(m["gf"] for m in rows) / n
    ta = sum(m["ga"] for m in rows) / n
    ga_, gd_ = gains(tf, ta)
    main_answer = "attack" if gains(lf, la)[0] > gains(lf, la)[1] else "defence"
    answer = "attack" if ga_ > gd_ else "defence"
    holds = "still holds" if answer == main_answer else "flips"
    sentence = (f"On the {n} test matches, Rwanda scored {tf:.2f} and conceded {ta:.2f} goals per match. "
                f"With those rates, scoring 0.3 more adds {ga_:.2f} wins per 10 and conceding 0.3 fewer adds {gd_:.2f}, "
                f"so the answer ({main_answer}) {holds} for the current team"
                + ("." if answer == main_answer else f": now {answer} helps more.")
                + f" ({n} matches is a small sample, so this is a rough check.)")

    report = {
        "opened": True,
        "openedAt": opened_at,
        "n": n,
        "models": scores,
        "totals": totals,
        "bins": bins,
        "binModel": opp_name,
        "coreAvgGap": core_gap,
        "verdictModel": opp_name,
        "verdict": verdict,
        "verdictWhy": why,
        "question": {"lamFor": tf, "lamAgainst": ta, "attackWins": ga_, "defenceWins": gd_,
                     "answer": answer, "sentence": sentence},
        "matches": [{**m, "pWin": p[0], "pDraw": p[1], "pLoss": p[2]}
                    for m, p in zip(rows, per_match["Core model (Rwanda's two rates)"])],
    }
    OUT.write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    with NOTES.open("a", encoding="utf-8") as f:
        f.write(f"\n- **Locked test set opened** on {opened_at} with "
                "`python scripts/open_test.py --student-approved`, after the student approved it in chat.\n")
    for s in scores:
        print(f"{s['name']}: score {s['score']:.1f} ({s['perMatch']:.2f} per match)")
    for t in totals:
        print(f"{t['model']}: predicted W/D/L {t['win']:.1f}/{t['draw']:.1f}/{t['loss']:.1f}, "
              f"actual {aw}/{ad}/{al}, average gap {t['avgGap']:.3f}")
    print("bins", [(b["label"], b["n"], round(b["predicted"], 2), round(b["actual"], 2)) for b in bins])
    print(f"verdict ({opp_name}): {verdict}: {why}")
    print(sentence)


if __name__ == "__main__":
    main()
