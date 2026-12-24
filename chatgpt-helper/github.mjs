// Credentials stay with GitHub CLI. No arbitrary URLs, commands or paths come from the extension.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
const gh =
  process.env.DUIDU_GH ||
  [
    "/home/linuxbrew/.linuxbrew/bin/gh",
    "/opt/homebrew/bin/gh",
    "/usr/local/bin/gh",
    "/usr/bin/gh",
  ].find(existsSync) ||
  "gh";
const name = "duidu-vocabulary";
const env = {
  ...process.env,
  GH_HOST: "github.com",
  GH_PROMPT_DISABLED: "1",
  GH_NO_UPDATE_NOTIFIER: "1",
  GH_NO_EXTENSIONS: "1",
  NO_COLOR: "1",
};
delete env.GH_TOKEN;
delete env.GITHUB_TOKEN;
function cli(args, input, notify) {
  return new Promise((resolve, reject) => {
    const proc = spawn(gh, args, {
      env,
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
      timeout: notify ? 900000 : 35000,
    });
    let stdout = "",
      stderr = "",
      sent = false;
    proc.stdout.setEncoding("utf8");
    proc.stderr.setEncoding("utf8");
    proc.stdout.on("data", (d) => (stdout += d));
    proc.stderr.on("data", (d) => {
      stderr += d;
      const code = stderr.match(/\b[A-Z0-9]{4}-[A-Z0-9]{4}\b/)?.[0];
      if (notify && code && !sent) {
        sent = true;
        notify({ device: code });
      }
    });
    proc.on("error", () =>
      reject(Error("找不到 GitHub CLI，请先安装 gh 并重新注册助手。")),
    );
    proc.stdin.on("error", () => {});
    proc.stdin.end(input === undefined ? "" : JSON.stringify(input));
    proc.on("close", (code) => {
      if (code === 0) return resolve(stdout);
      if (/HTTP 404/.test(stderr)) return resolve(null);
      if (/HTTP 409|HTTP 422/.test(stderr))
        return reject(
          Error("远端文件已变化或仓库名称冲突，请先恢复后再备份。"),
        );
      if (/HTTP 403/.test(stderr))
        return reject(Error("GitHub 拒绝访问，请确认已授权私有仓库访问权限。"));
      reject(Error("GitHub 请求失败，请检查网络和 GitHub CLI 登录状态。"));
    });
  });
}
async function api(path, data, method = "POST") {
  const args = ["api", "--hostname", "github.com", path];
  if (data) args.push("--method", method, "--input", "-");
  const r = await cli(args, data);
  return r === null ? null : JSON.parse(r);
}
export async function github(m, notify) {
  if (m.action === "ghConnect") {
    try {
      await cli(["auth", "status", "--hostname", "github.com", "--active"]);
    } catch (e) {
      if (e.message.includes("找不到")) throw e;
      await cli(
        [
          "auth",
          "login",
          "--hostname",
          "github.com",
          "--git-protocol",
          "https",
          "--web",
          "--skip-ssh-key",
        ],
        undefined,
        notify,
      );
    }
  }
  const user = await api("user");
  if (!user?.login || !/^[a-z\d-]+$/i.test(user.login))
    throw Error("请先连接 GitHub。");
  const owner = user.login;
  if (m.action === "ghConnect") return { owner };
  if (m.owner !== owner) throw Error("GitHub 账号已变化，请重新连接。");
  const config = ["ghPushConfig", "ghPullConfig"].includes(m.action);
  const kind = config ? "设置" : "生词本";
  const push = m.action === "ghPush" || m.action === "ghPushConfig";
  if (!push && !config && m.action !== "ghPull") throw Error("操作无效");
  let data;
  if (push && config) {
    if (!m.settings || typeof m.settings !== "object") throw Error("设置为空");
    data = Buffer.from(
      JSON.stringify(
        { format: "duidu-settings-v1", settings: m.settings },
        null,
        2,
      ),
    );
    if (data.length > 200000) throw Error("设置过大");
  } else if (push) {
    if (!Array.isArray(m.words) || !m.words.length)
      throw Error("生词本为空，不覆盖备份。");
    const words = m.words.map(({ text, ipa, translation }) => ({
      text,
      ipa,
      translation,
    }));
    data = Buffer.from(
      JSON.stringify({ format: "duidu-words-v1", words }, null, 2),
    );
    if (data.length > 800000)
      throw Error("生词本超过 800 KB，请使用本地导出。");
  }
  const repo = "repos/" + owner + "/" + name;
  let r = await api(repo);
  if (!r && push)
    r = await api("user/repos", {
      name,
      private: true,
      description: "韩梅梅 · 私有备份",
      auto_init: true,
    });
  if (!r) throw Error("此账号还没有韩梅梅备份。");
  if (
    r.private !== true ||
    r.fork ||
    r.owner?.id !== user.id ||
    r.name !== name
  )
    throw Error("目标仓库不是本人的专用私有仓库，已停止操作。");
  const file =
    repo + (config ? "/contents/settings.json" : "/contents/words.json");
  const old = await api(file);
  let doc;
  if (old) {
    if (old.type !== "file" || old.encoding !== "base64" || old.size > 800000)
      throw Error("远端文件格式或大小不支持。");
    try {
      doc = JSON.parse(Buffer.from(old.content, "base64").toString("utf8"));
    } catch {}
    if (
      config
        ? doc?.format !== "duidu-settings-v1" ||
          !doc.settings ||
          old.size > 200000
        : doc?.format !== "duidu-words-v1" || !Array.isArray(doc.words)
    )
      throw Error("远端文件不属于韩梅梅，已停止操作。");
  }
  if (!push) {
    if (!doc) throw Error("没有找到" + kind + "备份。");
    if (config) return { settings: doc.settings };
    return { words: doc.words };
  }
  if (!old || !data.equals(Buffer.from(old.content, "base64"))) {
    const saved = await api(
      file,
      {
        message: "备份韩梅梅" + kind,
        content: data.toString("base64"),
        ...(old ? { sha: old.sha } : {}),
      },
      "PUT",
    );
    if (!saved?.content?.sha) throw Error("未确认备份成功，请稍后重试。");
  }
  return config ? { saved: true } : { count: m.words.length };
}
