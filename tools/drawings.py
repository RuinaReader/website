#!/usr/bin/env python3
"""Makes public/drawings.js from the banners in the repository of the app, so that they are never edited by hand here.

Usage: drawings.py <checkout of the app>
"""
import json
import re
import sys
from pathlib import Path

source = Path(sys.argv[1]) / "icons_src/ruina"
sys.path.insert(0, str(source))
from finished import finished  # noqa: E402

ORDER = "midnight onyx harbour forest crimson plum walnut rust ochre linen rainbow trans nonbinary lesbian gay-men bi pan ace".split()
paths, places, icons = [], {}, []


def place(d):
    if d not in places:
        places[d] = len(paths)
        paths.append(d)
    return places[d]


for name in ORDER:
    text = finished((source / f"banner/ruina-banner-{name}.svg").read_text())
    icon = {"id": name, "name": re.search("<title>Ruina, (.*?)</title>", text)[1], "bg": re.search('<rect [^>]*fill="(.*?)"', text)[1]}
    parts = {"ribbon": [], "letters": [], "outline": [], "mark": []}
    for tag in re.findall(r"<path[^>]*/>", text):
        get = lambda key: (re.search(rf' {key}="([^"]*)"', tag) or [None, None])[1]
        width = float(get("stroke-width") or 0)
        entry = [place(get("d")), get("fill"), get("stroke") or "none", width]
        if get("stroke-linecap") == "square":
            part = "letters"
        elif width == 5:
            part = "outline"
        else:
            part = "mark" if parts["outline"] else "ribbon"
        parts[part].append(entry)
    icons.append(icon | parts)

out = Path(__file__).resolve().parent.parent / "public/drawings.js"
out.write_text(
    "// Made by tools/drawings.py from the banners of the app. Don't edit it by hand.\n"
    f"const PATHS = {json.dumps(paths, separators=(',', ':'))};\nconst ICONS = {json.dumps(icons, separators=(',', ':'))};\n"
)
print(out, out.stat().st_size // 1024, "KB")
