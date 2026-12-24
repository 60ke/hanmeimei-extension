import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
const base = path.dirname(fileURLToPath(import.meta.url)),
  name = "local.duidu.chat",
  win = process.platform === "win32",
  mac = process.platform === "darwin",
  remove = process.argv.includes("--remove");
const host = path.join(base, win ? "run.cmd" : "run.sh"),
  main = path.join(base, "host.mjs");
const quote = (s) => "'" + s.replaceAll("'", "'\\''") + "'";
if (!remove)
  fs.writeFileSync(
    host,
    win
      ? '@echo off\r\n"' + process.execPath + '" "' + main + '" %*\r\n'
      : "#!/bin/sh\nexec " +
          quote(process.execPath) +
          " " +
          quote(main) +
          ' "$@"\n',
    { mode: 0o700 },
  );
const manifest = {
  name,
  description: "Hanmeimei ChatGPT account helper",
  type: "stdio",
  path: host,
  allowed_origins: ["chrome-extension://mamepoieahdjklmffpofhdlccifmdcmj/"],
};
const roots = win
  ? [base]
  : (mac
      ? ["Google/Chrome", "Microsoft Edge", "Chromium"]
      : ["google-chrome", "microsoft-edge", "chromium"]
    ).map((browser) =>
      path.join(
        os.homedir(),
        mac ? "Library/Application Support" : ".config",
        browser,
        "NativeMessagingHosts",
      ),
    );
for (const root of roots) {
  const file = path.join(root, name + ".json");
  if (remove) {
    if (fs.existsSync(file) && JSON.parse(fs.readFileSync(file)).path === host)
      fs.unlinkSync(file);
  } else {
    fs.mkdirSync(root, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(manifest, null, 2));
  }
  if (win)
    for (const vendor of ["Google\\Chrome", "Microsoft\\Edge"]) {
      const key =
        "HKCU\\Software\\" + vendor + "\\NativeMessagingHosts\\" + name;
      if (remove) {
        try {
          if (
            execFileSync("reg", ["query", key, "/ve"]).toString().includes(file)
          )
            execFileSync("reg", ["delete", key, "/f"]);
        } catch {}
      } else
        execFileSync("reg", [
          "add",
          key,
          "/ve",
          "/t",
          "REG_SZ",
          "/d",
          file,
          "/f",
        ]);
    }
  console.log(remove ? "已解除注册" : "已注册", file);
}
