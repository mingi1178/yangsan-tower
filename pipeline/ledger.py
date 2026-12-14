"""Extract only reviewed building facts from the Ministry's 2026-10 register.

Run with the official mart_djy_03.txt (or the downloaded zip). City generation
uses the small checked-in selection and does not require the national archive.
"""

import argparse
import json
import zipfile
from contextlib import ExitStack
from pathlib import Path

DATA = Path("data/snapshot/ledger.json")
SCHEDULES = Path("data/overrides")


def schedules():
    for source in sorted(SCHEDULES.glob("[0-9][0-9]-*.json")):
        for key, row in json.loads(source.read_text()).items():
            yield key, row, source


def select(source):
    outer = json.loads((SCHEDULES / "outer-homes.json").read_text())
    homes = {v["register"]: v for v in outer.values()}
    wanted = {row["register"] for _, row, _ in schedules() if "register" in row}
    result = {}
    with ExitStack() as stack:
        if zipfile.is_zipfile(source):
            archive = stack.enter_context(zipfile.ZipFile(source))
            inp = stack.enter_context(archive.open("mart_djy_03.txt"))
        else:
            inp = stack.enter_context(source.open("rb"))
        for line in inp:
            if b"|48330|" not in line:
                continue
            row = line.decode("utf-8-sig").rstrip("\r\n").split("|")
            if row[0] in homes:
                home = homes.pop(row[0])
                if home["levels"] != int(row[43]) or home["height"] != float(row[42]):
                    raise ValueError(f"Outer home changed: {row[0]}")
            if row[8] != "48330" or row[0] not in wanted:
                continue
            if len(row) < 74 or row[0] in result:
                raise ValueError(f"Unexpected record {row[0]}")
            result[row[0]] = {
                "area": float(row[26] or 0),
                "height": float(row[42] or 0),
                "levels": int(row[43] or 0),
                "basements": int(row[44] or 0),
                "roof": row[38],
                "use": row[35],
            }
    missing = (wanted - result.keys()) | homes.keys()
    if missing:
        raise ValueError(f"Missing reviewed records {sorted(missing)}")
    rows = [
        "  " + json.dumps(i) + ": " + json.dumps(result[i], ensure_ascii=False)
        for i in sorted(result)
    ]
    DATA.write_text("{\n" + ",\n".join(rows) + "\n}\n")
    print(f"Selected {len(rows)} records")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("path", type=Path)
    select(parser.parse_args().path)
