"""Split Rwanda's international matches into training data and a locked test set.

Reads data/raw/results.csv (martj42/international_results, CC0).
Writes:
  data/rwanda_train.csv          every Rwanda match before 2024-01-01
  data/locked/rwanda_test.csv    every Rwanda match from 2024-01-01 on (LOCKED)

It prints ONLY the number of rows in each file. It never prints scores,
averages or results, so the student's guess (STOP gate 1) stays honest.

Run from the project folder:  python scripts/prepare_data.py
"""
import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw" / "results.csv"
TRAIN = ROOT / "data" / "rwanda_train.csv"
TEST = ROOT / "data" / "locked" / "rwanda_test.csv"
CUTOFF = "2024-01-01"
FIELDS = ["date", "opponent", "goals_for", "goals_against", "venue", "competitive", "tournament"]


def rwanda_rows():
    with RAW.open(newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if "Rwanda" not in (r["home_team"], r["away_team"]):
                continue
            if r["home_score"] in ("", "NA") or r["away_score"] in ("", "NA"):
                continue  # fixtures not yet played have no score
            home = r["home_team"] == "Rwanda"
            neutral = r["neutral"].strip().upper() == "TRUE"
            yield {
                "date": r["date"],
                "opponent": r["away_team"] if home else r["home_team"],
                "goals_for": int(r["home_score"] if home else r["away_score"]),
                "goals_against": int(r["away_score"] if home else r["home_score"]),
                "venue": "neutral" if neutral else ("home" if home else "away"),
                "competitive": r["tournament"] != "Friendly",
                "tournament": r["tournament"],
            }


def write(path, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        w.writerows(rows)


def main():
    rows = list(rwanda_rows())
    train = [r for r in rows if r["date"] < CUTOFF]
    test = [r for r in rows if r["date"] >= CUTOFF]
    write(TRAIN, train)
    write(TEST, test)
    print(f"training rows: {len(train)}")
    print(f"locked test rows: {len(test)}")


if __name__ == "__main__":
    main()
