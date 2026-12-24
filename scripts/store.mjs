import { readFileSync } from "node:fs";
const {
  CWS_PUBLISHER,
  CWS_ITEM,
  CWS_CLIENT_ID,
  CWS_CLIENT_SECRET,
  CWS_REFRESH_TOKEN,
} = process.env;
if (
  !/^[a-p]{32}$/.test(CWS_ITEM) ||
  !/^[-a-zA-Z0-9]+$/.test(CWS_PUBLISHER) ||
  !CWS_CLIENT_ID ||
  !CWS_CLIENT_SECRET ||
  !CWS_REFRESH_TOKEN
)
  throw Error("Missing Chrome Web Store configuration");
const token = await fetch("https://oauth2.googleapis.com/token", {
  method: "POST",
  body: new URLSearchParams({
    client_id: CWS_CLIENT_ID,
    client_secret: CWS_CLIENT_SECRET,
    refresh_token: CWS_REFRESH_TOKEN,
    grant_type: "refresh_token",
  }),
});
if (!token.ok) throw Error("Chrome Web Store OAuth failed");
const { access_token } = await token.json();
const url = "v2/publishers/" + CWS_PUBLISHER + "/items/" + CWS_ITEM;
const version = JSON.parse(readFileSync("duidu/manifest.json")).version;
async function post(path, type, body) {
  const resp = await fetch("https://chromewebstore.googleapis.com/" + path, {
    method: "POST",
    headers: { Authorization: "Bearer " + access_token, "Content-Type": type },
    body,
  });
  if (!resp.ok) throw Error("Chrome Web Store HTTP " + resp.status);
  return resp.json();
}
const upload = await post(
  "upload/" + url + ":upload",
  "application/zip",
  readFileSync("dist/hanmeimei-chrome-" + version + ".zip"),
);
let state = upload.uploadState;
for (let retry = 0; state === "UPLOAD_IN_PROGRESS" && retry < 30; retry++) {
  await new Promise((resolve) => setTimeout(resolve, 10000));
  const response = await fetch(
    "https://chromewebstore.googleapis.com/" + url + ":fetchStatus",
    { headers: { Authorization: "Bearer " + access_token } },
  );
  if (!response.ok) throw Error("Store status HTTP " + response.status);
  state = (await response.json()).lastAsyncUploadState;
}
if (
  state !== "SUCCEEDED" ||
  (upload.crxVersion && upload.crxVersion !== version)
)
  throw Error("Check upload status before publishing: " + state);
const result = await post(
  url + ":publish",
  "application/json",
  JSON.stringify({ publishType: "DEFAULT_PUBLISH" }),
);
console.log("Submitted to Chrome Web Store", result.state);
