import { createChatGPT } from "./devkit.mjs";
import { Entry } from "@napi-rs/keyring";
import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
const origin = "chrome-extension://mamepoieahdjklmffpofhdlccifmdcmj/";
if (process.argv[2] !== origin) process.exit(1);
process.umask(0o077);
function key(create = false) {
  const entry = new Entry("local.duidu.chat", "duidu-v1");
  let encoded = entry.getPassword();
  if (!encoded && create) {
    encoded = randomBytes(32).toString("base64");
    entry.setPassword(encoded);
  }
  if (!encoded) throw Error("请解锁系统钥匙串");
  return Buffer.from(encoded, "base64");
}
const app = createChatGPT({
  appName: "Hanmeimei",
  appId: "duidu-reader",
  redirectPort: 0,
  sendHostId: true,
  openBrowser(url) {
    send({ authorize: url });
  },
  credentialEncryption: {
    id: "duidu-keyring-v1",
    isAvailable() {
      try {
        new Entry("local.duidu.chat", "duidu-v1").getPassword();
        return true;
      } catch {
        return false;
      }
    },
    encrypt(text) {
      const iv = randomBytes(12),
        cipher = createCipheriv("aes-256-gcm", key(true), iv);
      const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), data]);
    },
    decrypt(bytes) {
      const data = Buffer.from(bytes),
        cipher = createDecipheriv("aes-256-gcm", key(), data.subarray(0, 12));
      cipher.setAuthTag(data.subarray(12, 28));
      return Buffer.concat([
        cipher.update(data.subarray(28)),
        cipher.final(),
      ]).toString("utf8");
    },
  },
});
async function run(m) {
  if (m.action === "wordAudio")
    return (await import("./edge.mjs")).wordAudio(m);
  if (
    ["ghConnect", "ghPush", "ghPull", "ghPushConfig", "ghPullConfig"].includes(
      m.action,
    )
  )
    return (await import("./github.mjs")).github(m, send);
  if (m.action === "login") {
    const current = await app.getSession();
    await app.signIn({
      reconsent: current.status === "connected" && !current.sharing,
    });
  } else if (m.action === "logout") await app.disconnect();
  else if (m.action === "translate") {
    const model = m.model || (await app.listModels())[0]?.slug;
    if (!model) throw Error("没有可用的模型，请检查账号授权");
    return (
      await app.streamResponse({
        model,
        instructions: m.instructions,
        input: m.text,
      })
    ).text;
  } else if (m.action !== "status") throw Error("未知操作");
  const { status, sharing } = await app.getSession();
  return { status, sharing };
}
function send(r, done) {
  const data = Buffer.from(JSON.stringify(r)),
    header = Buffer.alloc(4);
  header.writeUInt32LE(data.length);
  process.stdout.write(Buffer.concat([header, data]), done);
}
function reply(r) {
  send(r, () => process.exit(0));
}
let input = Buffer.alloc(0);
process.stdin.on("data", async (chunk) => {
  input = Buffer.concat([input, chunk]);
  if (input.length < 4 || input.length < 4 + input.readUInt32LE()) return;
  process.stdin.pause();
  try {
    const msg = JSON.parse(input.subarray(4).toString());
    if (msg.action === "hyPrepare")
      return reply({
        value: await (await import("./hy/engine.mjs")).prepare(send),
      });
    if (msg.action === "hyTranslate") {
      const value = await (await import("./hy/engine.mjs")).translate(msg);
      input = Buffer.alloc(0);
      send({ value });
      process.stdin.resume();
      return;
    }
    reply({ value: await run(msg) });
  } catch (e) {
    reply({ error: e.message || "授权失败" });
  }
});
