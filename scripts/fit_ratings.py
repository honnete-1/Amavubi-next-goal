"""Fit an attack and defence rating for every team (Maher 1982 model).

Story: when team A plays team B, A's goals are Poisson with rate
    exp(base + attack_A - defence_B + home * [A at home]),
and B's goals are Poisson the same way, independently.
Parameters: base, home, and one attack and one defence value per team.

Finding them: climb the score (log likelihood) with a small pull toward 0 for
every team's ratings (an L2 penalty, weight PENALTY). Teams we've seen little
of are assumed to be about average.

Matches: every international match from 2016-01-01 to 2023-12-31
(STOP gate 2, the student's choice). Nothing from 2024 on is used.
Run:  python scripts/fit_ratings.py
"""
import csv
import json
import math
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw" / "results.csv"
TRAIN = ROOT / "data" / "rwanda_train.csv"
OUT = ROOT / "app" / "team_ratings.json"
OUT_ALL = ROOT / "data" / "team_ratings_all.json"  # every team, for the locked test (not uploaded)
START, END = "2016-01-01", "2024-01-01"
PENALTY = 3.0
# The 54 CAF member associations, spelled as in results.csv
CAF = [
    "Algeria",
    "Angola",
    "Benin",
    "Botswana",
    "Burkina Faso",
    "Burundi",
    "Cameroon",
    "Cape Verde",
    "Central African Republic",
    "Chad",
    "Comoros",
    "Congo",
    "DR Congo",
    "Djibouti",
    "Egypt",
    "Equatorial Guinea",
    "Eritrea",
    "Eswatini",
    "Ethiopia",
    "Gabon",
    "Gambia",
    "Ghana",
    "Guinea",
    "Guinea-Bissau",
    "Ivory Coast",
    "Kenya",
    "Lesotho",
    "Liberia",
    "Libya",
    "Madagascar",
    "Malawi",
    "Mali",
    "Mauritania",
    "Mauritius",
    "Morocco",
    "Mozambique",
    "Namibia",
    "Niger",
    "Nigeria",
    "Rwanda",
    "Senegal",
    "Seychelles",
    "Sierra Leone",
    "Somalia",
    "South Africa",
    "South Sudan",
    "Sudan",
    "São Tomé and Príncipe",
    "Tanzania",
    "Togo",
    "Tunisia",
    "Uganda",
    "Zambia",
    "Zimbabwe",
]


def main():
    games = []
    with RAW.open(encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if START <= r["date"] < END and r["home_score"] not in ("", "NA"):
                games.append((r["home_team"], r["away_team"], int(r["home_score"]),
                              int(r["away_score"]), r["neutral"].upper() != "TRUE"))
    teams = sorted({g[0] for g in games} | {g[1] for g in games})
    idx = {t: i for i, t in enumerate(teams)}
    T = len(teams)
    # each match gives two "goal rows": (scorer, conceder, goals, scorer-at-home)
    sc = np.array([idx[g[0]] for g in games] + [idx[g[1]] for g in games])
    co = np.array([idx[g[1]] for g in games] + [idx[g[0]] for g in games])
    k = np.array([g[2] for g in games] + [g[3] for g in games], dtype=float)
    hm = np.array([1.0 if g[4] else 0.0 for g in games] + [0.0] * len(games))

    att = np.zeros(T)
    dfn = np.zeros(T)
    base, home = math.log(k.mean()), 0.0
    def rates():
        return np.exp(base + att[sc] - dfn[co] + home * hm)

    # climb the score one block of parameters at a time (attack, then
    # defence, then base and home), each with a Newton step; the score is
    # concave, so this climbs steadily to the top
    for it in range(300):
        mu = rates()
        att += (np.bincount(sc, k - mu, T) - PENALTY * att) / (np.bincount(sc, mu, T) + PENALTY)
        mu = rates()
        dfn += (-np.bincount(co, k - mu, T) - PENALTY * dfn) / (np.bincount(co, mu, T) + PENALTY)
        mu = rates()
        base += math.log(k.sum() / mu.sum())
        mu = rates()
        home += math.log((k * hm).sum() / (mu * hm).sum())
    mu = rates()
    print("check: total goals", k.sum(), "predicted", round(float(mu.sum()), 1))
    # centre the ratings so 0 means "an average team" (weighted by matches);
    # this moves the same amount into base and leaves every rate unchanged
    wts = np.bincount(sc, minlength=T).astype(float)
    m_att = float((att * wts).sum() / wts.sum())
    m_dfn = float((dfn * wts).sum() / wts.sum())
    att -= m_att
    dfn -= m_dfn
    base += m_att - m_dfn
    mu = np.exp(base + att[sc] - dfn[co] + home * hm)
    ll10 = float(((k * np.log(mu) - mu - np.array([math.lgamma(x + 1) for x in k])) / math.log(10)).sum())

    nmatch = np.bincount(sc, minlength=T)  # each team appears once as scorer per match
    keep = set(n for n in CAF if n in idx)
    with TRAIN.open(encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["date"] >= START and r["opponent"] in idx:
                keep.add(r["opponent"])
    # check: do the ratings reproduce scoring in matches between CAF teams?
    caf_idx = {idx[n] for n in CAF if n in idx}
    sel = np.array([(s_ in caf_idx and c_ in caf_idx) for s_, c_ in zip(sc, co)])
    caf_check = {"matches": int(sel.sum() // 2), "predicted": round(float(mu[sel].sum() / (sel.sum() / 2)), 2),
                 "actual": round(float(k[sel].sum() / (sel.sum() / 2)), 2)}
    print("CAF v CAF goals per match: predicted", caf_check["predicted"], "actual", caf_check["actual"])
    out = {
        "cafCheck": caf_check,
        "window": "all international matches 2016-2023",
        "matchesUsed": len(games),
        "teamsFitted": T,
        "penalty": PENALTY,
        "score": ll10,
        "base": base,
        "home": home,
        "teams": sorted(
            [
                {"name": t, "attack": round(float(att[idx[t]]), 4),
                 "defence": round(float(dfn[idx[t]]), 4), "matches": int(nmatch[idx[t]]),
                 "caf": t in CAF}
                for t in keep
            ],
            key=lambda x: x["name"],
        ),
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    OUT_ALL.write_text(json.dumps({"base": base, "home": home, "teams": {
        t: {"attack": float(att[idx[t]]), "defence": float(dfn[idx[t]]), "matches": int(nmatch[idx[t]])} for t in teams
    }}, ensure_ascii=False), encoding="utf-8")
    rw = next(t for t in out["teams"] if t["name"] == "Rwanda")
    print(f"matches {len(games)}, teams {T}, kept {len(out['teams'])}, base {base:.3f} "
          f"(avg {math.exp(base):.2f} goals), home {home:.3f} (x{math.exp(home):.2f}), score {ll10:.0f}")
    print("Rwanda", rw)
    top = sorted(out["teams"], key=lambda t: -(t["attack"] + t["defence"]))
    print("strongest kept:", [(t["name"], round(t["attack"] + t["defence"], 2)) for t in top[:6]])
    print("weakest kept:", [(t["name"], round(t["attack"] + t["defence"], 2)) for t in top[-4:]])
    print("non-CAF kept:", [t["name"] for t in out["teams"] if not t["caf"]])


if __name__ == "__main__":
    main()
