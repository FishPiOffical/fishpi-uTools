const fs = require("node:fs");
const path = require("node:path");
const https = require("node:https");

// fishpi.cn 的 auth 接口校验请求来源（Origin/Referer 须为站内来源，且拒绝
// Sec-Fetch-Site: cross-site 的跨站请求），浏览器跨域请求必被 403「请求来源不合法」
// 拒绝。preload 拥有 Node 能力，用 https 直连并完全自控请求头：伪造站内来源、
// 不发送浏览器强制附带的 Sec-Fetch-*。登录 Cookie（刷新凭据，HttpOnly）由页面侧
// 自管并经 cookieHeader 传入（见 src/api/user.js）。
const AUTH_REQUEST_PATHS = new Set([
  "/api/v3/auth/login",
  "/api/v3/auth/refresh",
  "/api/v3/auth/logout",
]);
const AUTH_REQUEST_TIMEOUT_MS = 15000;

function authRequest(pathname, body, cookieHeader) {
  return new Promise((resolve) => {
    if (!AUTH_REQUEST_PATHS.has(pathname)) {
      resolve({
        status: 0,
        json: null,
        setCookie: [],
        error: "authRequest: 不支持的接口路径 " + pathname,
      });
      return;
    }
    const payload = JSON.stringify(body && typeof body === "object" ? body : {});
    const headers = {
      "Content-Type": "application/json",
      Origin: "https://fishpi.cn",
      Referer: "https://fishpi.cn/",
    };
    const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
    if (ua) headers["User-Agent"] = ua;
    if (cookieHeader) headers.Cookie = cookieHeader;
    const req = https.request(
      {
        hostname: "fishpi.cn",
        port: 443,
        path: pathname,
        method: "POST",
        headers,
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          let json = null;
          try {
            json = JSON.parse(Buffer.concat(chunks).toString("utf-8"));
          } catch (e) {
            // 非 JSON 响应（如网关错误页）保持 null，由调用方按状态码处理
          }
          resolve({
            status: res.statusCode,
            json,
            setCookie: res.headers["set-cookie"] || [],
          });
        });
      }
    );
    req.on("error", (error) => {
      resolve({
        status: 0,
        json: null,
        setCookie: [],
        error: String((error && error.message) || error),
      });
    });
    req.setTimeout(AUTH_REQUEST_TIMEOUT_MS, () => {
      req.destroy(new Error("authRequest 超时"));
    });
    req.write(payload);
    req.end();
  });
}

// 通过 window 对象向渲染进程注入 nodejs 能力
window.services = {
  // fishpi.cn 鉴权接口直连（登录/刷新/退出），自控来源头与登录 Cookie
  authRequest,
  // 读文件
  readFile(file) {
    return fs.readFileSync(file, { encoding: "utf-8" });
  },
  // 文本写入到下载目录
  writeTextFile(text) {
    const filePath = path.join(
      window.utools.getPath("downloads"),
      Date.now().toString() + ".txt"
    );
    fs.writeFileSync(filePath, text, { encoding: "utf-8" });
    return filePath;
  },
  // 图片写入到下载目录
  writeImageFile(base64Url) {
    const matchs = /^data:image\/([a-z]{1,20});base64,/i.exec(base64Url);
    if (!matchs) return;
    const filePath = path.join(
      window.utools.getPath("downloads"),
      Date.now().toString() + "." + matchs[1]
    );
    fs.writeFileSync(filePath, base64Url.substring(matchs[0].length), {
      encoding: "base64",
    });
    return filePath;
  },
};
