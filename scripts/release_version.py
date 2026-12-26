"""Choose a GitHub release tag using Chrome's numeric version ordering."""
import json
import os
import re
import subprocess
from pathlib import Path


def version(text):
    if not re.fullmatch(r"(?:0|[1-9][0-9]{0,4})(?:\.(?:0|[1-9][0-9]{0,4})){0,3}", text):
        raise ValueError(f"Invalid extension version: {text}")
    parts = tuple(map(int, text.split(".")))
    if not 0 < max(parts) <= 65535:
        raise ValueError(f"Invalid extension version: {text}")
    return parts + (0,) * (4 - len(parts))


def choose(current, releases, ref):
    candidate = version(current)
    tag = "v" + current
    if ref not in ("refs/heads/main", "refs/tags/" + tag):
        return ""
    for release in releases:
        name = release["tag_name"]
        if name == tag:
            if release["draft"]:
                raise RuntimeError(f"{tag} already has a draft. Check its assets before publishing.")
            return ""
        if ref != "refs/heads/main" or release["draft"] or release["prerelease"]:
            continue
        if re.fullmatch(r"v[0-9]+(?:\.[0-9]+){0,3}", name) and version(name[1:]) >= candidate:
            return ""
    return tag


if __name__ == "__main__":
    current = json.loads(Path("duidu/manifest.json").read_text())["version"]
    pages = subprocess.check_output([
        "gh", "api", "--paginate", "--slurp",
        "repos/{owner}/{repo}/releases?per_page=100",
    ])
    releases = [item for page in json.loads(pages) for item in page]
    tag = choose(current, releases, os.environ["GITHUB_REF"])
    print(f"Publish {tag}" if tag else f"Skip release for {current}")
    with open(os.environ["GITHUB_OUTPUT"], "a") as out:
        print(f"tag={tag}", file=out)
