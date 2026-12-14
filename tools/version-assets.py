#!/usr/bin/env python3
"""Stamp CSS and JS references in the HTML pages with a content hash (?v=...).

GitHub Pages lets browsers cache files for 10 minutes, so after a deploy a browser can combine the new HTML with
an old stylesheet. A changed file gets a new ?v= and is fetched again. Run after editing anything in assets/css
or assets/js:

    python3 tools/version-assets.py          # rewrite the pages
    python3 tools/version-assets.py --check  # exit 1 if a page is out of date (for CI or a pre-commit hook)
"""
import hashlib
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = ["index.html", "404.html"]
# Root-relative references to our own CSS and JS, with or without an existing ?v=.
REF = re.compile(r'(/assets/(?:css|js)/[\w.-]+\.(?:css|js))(\?v=[0-9a-f]+)?')


def stamp(match):
    path = match.group(1)
    digest = hashlib.sha256((ROOT / path.lstrip("/")).read_bytes()).hexdigest()[:10]
    return f"{path}?v={digest}"


def main():
    check = "--check" in sys.argv
    stale = []
    for name in PAGES:
        page = ROOT / name
        text = page.read_text()
        new = REF.sub(stamp, text)
        if new != text:
            stale.append(name)
            if not check:
                page.write_text(new)
    if check and stale:
        print("Out of date asset versions in: " + ", ".join(stale) + " (run python3 tools/version-assets.py)")
        return 1
    print(("Updated: " + ", ".join(stale)) if stale and not check else "Asset versions are up to date.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
