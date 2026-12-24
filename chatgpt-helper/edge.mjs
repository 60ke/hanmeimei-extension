import { execFile, execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { existsSync } from "node:fs";
const local = (file) => fileURLToPath(new URL(file, import.meta.url));
const win = process.platform === "win32";
const python = local(
  win ? ".edge-tts/Scripts/python.exe" : ".edge-tts/bin/python",
);
const missing = "请在 chatgpt-helper 目录运行 node edge.mjs 安装 Edge TTS。";
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  if (!existsSync(python))
    execFileSync(win ? "py" : "python3", ["-m", "venv", local(".edge-tts")], {
      stdio: "inherit",
    });
  execFileSync(
    python,
    ["-m", "pip", "install", "--disable-pip-version-check", "edge-tts==7.4.2"],
    { stdio: "inherit" },
  );
}
export function wordAudio({ text, accent }) {
  if (
    typeof text !== "string" ||
    !/^[a-z'-]{1,60}$/i.test(text) ||
    !["en-US", "en-GB"].includes(accent)
  )
    throw Error("仅支持英文单词发音。");
  if (!existsSync(python)) throw Error(missing);
  return new Promise((resolve, reject) => {
    const child = execFile(
      python,
      ["-I", local("edge-tts.py"), accent],
      {
        timeout: 17000,
        maxBuffer: 512 * 1024,
        encoding: "buffer",
        windowsHide: true,
      },
      (err, audio, stderr) => {
        if (err || audio.length < 256)
          return reject(
            Error(
              err?.code === "ENOENT" ||
                stderr.toString().includes("ModuleNotFoundError")
                ? missing
                : "Edge TTS 暂时不可用，请检查网络后重试。",
            ),
          );
        resolve(audio.toString("base64"));
      },
    );
    child.stdin.on("error", () => {});
    child.stdin.end(text);
  });
}
