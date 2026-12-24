// Install only the CPU runtime for this machine. Skip GPU packages and install scripts.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
const platform = { linux: "linux", darwin: "mac", win32: "win" }[
  process.platform
];
const arch = process.arch;
const bundle =
  platform === "mac" && arch === "arm64"
    ? "mac-arm64-metal"
    : platform + "-" + arch;
if (!platform || !["arm64", "x64"].includes(arch))
  throw Error("本机暂不支持此推理组件。");
const pkg = JSON.parse(
  readFileSync(new URL("package.json", import.meta.url), "utf8"),
);
const version = pkg.dependencies["node-llama-cpp"];
function npm(...args) {
  execFileSync(
    process.platform === "win32" ? "npm.cmd" : "npm",
    [...args, "--ignore-scripts", "--omit=optional", "--no-audit"],
    {
      cwd: new URL(".", import.meta.url),
      shell: process.platform === "win32",
      stdio: "inherit",
    },
  );
}
npm("ci");
npm("install", "--no-save", "@node-llama-cpp/" + bundle + "@" + version);
const { getLlama } = await import("node-llama-cpp");
await getLlama({ gpu: false, build: "never" });
console.log(
  "本机推理组件已就绪。请在韩梅梅设置中选择「腾讯 Hy 离线」，点击「准备并测试模型」。",
);
