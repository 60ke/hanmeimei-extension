import lockfile from "proper-lockfile";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { stat, rename, open, rm } from "node:fs/promises";
const size = 1133080448;
const file = "Hy-MT2-1.8B-Q4_K_M.gguf";
const path = fileURLToPath(new URL("./" + file, import.meta.url));
const url =
  "https://huggingface.co/tencent/Hy-MT2-1.8B-GGUF/resolve/main/" + file;
async function verify(p) {
  const digest = createHash("sha256");
  for await (const chunk of createReadStream(p)) digest.update(chunk);
  if (
    digest.digest("hex") !==
    "dc5f44fcf1fa496ee7ad725982c0c8c553a4de00259b53af84c4b89fb0c06699"
  )
    throw Error("模型完整性校验失败，请重新下载。");
}
async function runtime() {
  try {
    return await import("node-llama-cpp");
  } catch {
    throw Error(
      "请在 chatgpt-helper/hy 中运行 node setup.mjs 安装本地推理组件。",
    );
  }
}
export async function prepare(send) {
  await runtime();
  const release = await lockfile
    .lock(path, { realpath: false, stale: 15000 })
    .catch(() => {
      throw Error("另一个窗口正在准备模型，或目录不可写。请稍后重试。");
    });
  try {
    return await download(send);
  } finally {
    await release();
  }
}
async function download(send) {
  if ((await stat(path).catch(() => null))?.size === size) {
    try {
      await verify(path);
      return "模型已就绪";
    } catch {
      /* replace only after checking the new file */
    }
  }
  const part = path + ".part";
  let offset = (await stat(part).catch(() => null))?.size || 0;
  if (offset >= size) offset = 0;
  const response = await fetch(url, {
    headers: offset ? { Range: "bytes=" + offset + "-" } : {},
    signal: AbortSignal.timeout(3600000),
  }).catch(() => {
    throw Error("下载失败，请检查与 Hugging Face 的连接后重试。");
  });
  if (!response.ok) throw Error("下载失败，HTTP " + response.status);
  if (response.status === 200) offset = 0;
  if (
    response.status === 206 &&
    !response.headers.get("content-range")?.startsWith("bytes " + offset + "-")
  )
    throw Error("续传位置错误。");
  const out = await open(part, offset ? "a" : "w", 0o600);
  let last = -1;
  try {
    for await (const data of response.body) {
      offset += data.length;
      if (offset > size) throw Error("模型大小异常。");
      await out.writeFile(data);
      const percent = Math.floor((100 * offset) / size);
      if (last !== percent) {
        last = percent;
        send({ progress: percent });
      }
    }
  } finally {
    await out.close();
  }
  if (offset !== size) throw Error("下载中断，请重试续传。");
  try {
    await verify(part);
  } catch (e) {
    await rm(part, { force: true });
    throw e;
  }
  await rename(part, path);
  return "模型已就绪";
}
let state;
async function load() {
  const { getLlama } = await runtime();
  if ((await stat(path).catch(() => null))?.size !== size)
    throw Error("请在设置中选择腾讯 Hy 离线，先准备模型。");
  await verify(path);
  const llama = await getLlama({
    gpu: false,
    build: "never",
    logger: () => {},
    progressLogs: false,
  });
  const model = await llama.loadModel({ modelPath: path, gpuLayers: 0 });
  const context = await model.createContext({
    contextSize: 4096,
    threads: Math.min(8, llama.cpuMathCores || 4),
  });
  return { model, sequence: context.getSequence() };
}
export async function translate({ text, target }) {
  if (
    typeof text !== "string" ||
    text.length > 2200 ||
    !["en", "zh-CN"].includes(target)
  )
    throw Error("不支持的翻译参数");
  const { model, sequence } = await (state ??= load());
  const prompt =
    "将以下文本翻译为" +
    (target === "en" ? "英语" : "简体中文") +
    "，注意只需要输出翻译后的结果，不要额外解释：\n\n" +
    text;
  const tokens = [
    ...model.tokenize("<｜hy_begin▁of▁sentence｜><｜hy_User｜>", true),
    ...model.tokenize(prompt, false),
    ...model.tokenize("<｜hy_Assistant｜>", true),
  ];
  const end = model.tokenize("<｜hy_place▁holder▁no▁2｜>", true)[0];
  await sequence.clearHistory();
  const out = [];
  for await (const token of sequence.evaluate(tokens, { temperature: 0 })) {
    if (token === end || model.isEogToken(token)) break;
    out.push(token);
    if (out.length >= Math.min(1900, 4000 - tokens.length))
      throw Error("段落过长，请缩短后重试。");
  }
  return model.detokenize(out).trim();
}
