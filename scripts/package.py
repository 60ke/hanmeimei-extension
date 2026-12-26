from pathlib import Path
import re,json,zipfile,subprocess,os,gzip,struct
root=Path("duidu")
manifest=json.loads((root/"manifest.json").read_text())
v=manifest["version"]
if os.getenv("GITHUB_REF_TYPE")=="tag" and os.environ["GITHUB_REF_NAME"]!="v"+v:
    raise ValueError("Tag must match manifest version")
for f in [*root.glob("*.js"),*Path("chatgpt-helper").rglob("*.mjs")]:
    if "node_modules" not in f.parts: subprocess.run(["node","--check",str(f)],check=True)
for size,icon in manifest["icons"].items():
    assert struct.unpack(">II",(root/icon).read_bytes()[16:24])==(int(size),)*2
for f in root.glob("*.gz"):
    assert len(gzip.decompress(f.read_bytes()))>100000
out=Path("dist")
out.mkdir(exist_ok=True)
files="book.js en-GB.tsv.gz en.tsv.gz page.js popup.html popup.js settings.html settings.js shared.js ui.css ui.js worker.js CMU-LICENSE.txt IPA-LICENSE.txt UK-IPA-GPL-3.txt UK-IPA-NOTICE.txt".split()+list(manifest["icons"].values())
locales = [root / "_locales" / lang / "messages.json" for lang in ("en", "zh_CN")]
keys = [set(json.loads(p.read_text())) for p in locales]
assert keys[0] == keys[1], "Locale keys differ"
for path in [*root.glob("*.html"), *root.glob("*.js"), root / "manifest.json"]:
    source = path.read_text()
    used = set(re.findall(r'__MSG_(\w+?)__', source))
    used.update(re.findall(r'hmmText\(\s*"(\w+)"', source))
    assert used <= keys[0], (path, used - keys[0])
files.extend(str(p.relative_to(root)) for p in locales)
for target in ["chrome","unpacked"]:
    m=manifest.copy()
    if target=="chrome": del m["key"]
    with zipfile.ZipFile(out/f"hanmeimei-{target}-{v}.zip","w",zipfile.ZIP_DEFLATED) as z:
        for name in ["manifest.json",*sorted(files)]:
            item=zipfile.ZipInfo(name)
            item.compress_type=zipfile.ZIP_DEFLATED
            z.writestr(item,json.dumps(m,ensure_ascii=False,indent=2).encode() if name=="manifest.json" else (root/name).read_bytes())
    with zipfile.ZipFile(z.filename) as check:
        assert check.testzip() is None
