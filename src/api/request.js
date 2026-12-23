import axios from "axios";
import { API_CONFIG } from "./config";

/**
 * FishPi API v3 请求核心
 * - 鉴权：Authorization: Bearer <accessToken>（第三方 Web 不携带 Cookie）
 * - 响应：v3 统一信封 { code, msg, data }，成功 code === 0；
 *   失败信封的 code 可能为字符串（如 captcha_required、idempotency_conflict）
 * - 写操作自动携带 Idempotency-Key，同一操作重试安全
 * - 文件上传：先取上传票据，再携带票据上传（两步流程）
 */

const TOKEN_STORAGE_KEY = "fishpi_api_key";

function genIdempotencyKey() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `fishpi-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

class Request {
  constructor(config) {
    this.config = { ...API_CONFIG, ...config };
    this.instance = axios.create(this.config);
    // v3 第三方 Web 仅靠 Bearer 令牌鉴权，不携带 Cookie
    this.instance.defaults.withCredentials = false;

    // 请求拦截器
    this.instance.interceptors.request.use(
      (config) => {
        const token = this.getApiKey();
        if (token && !config.headers["Authorization"]) {
          config.headers["Authorization"] = `Bearer ${token}`;
        }
        // 写操作自动携带 Idempotency-Key（重试时应复用同一次调用生成的键）
        // v3 鉴权接口明确不支持 Idempotency-Key，需跳过
        const method = (config.method || "get").toLowerCase();
        const url = config.url || "";
        if (
          (method === "post" || method === "put" || method === "delete") &&
          !url.startsWith("/api/v3/auth/") &&
          !config.headers["Idempotency-Key"]
        ) {
          config.headers["Idempotency-Key"] = genIdempotencyKey();
        }
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // 响应拦截器
    this.instance.interceptors.response.use(
      (response) => {
        const res = response.data;
        // v3 统一信封：成功返回 { code, msg, data }
        if (res && typeof res === "object" && "code" in res) {
          if (res.code === 0) {
            return res;
          }
          return Promise.reject(
            this._makeError(res, response.status, null, response.config?.suppressGlobalError)
          );
        }
        // 兼容：非信封响应原样返回
        return res;
      },
      (error) => {
        console.error("API错误:", error);
        const status = error?.response?.status;
        const body = error?.response?.data;
        if (status === 401 && !error?.config?.suppressAuthInvalid) {
          // 登录令牌无效或过期
          //（suppressAuthInvalid：auth/refresh 的 401 表示刷新凭据不可用，保留旧令牌继续使用，不触发登出）
          this.clearApiKey();
          window.dispatchEvent(new CustomEvent("fishpi:login-invalid"));
        } else if (status === 403 && body?.code === "captcha_required") {
          // 需要人机验证（与登录过期区分开）
          window.dispatchEvent(new CustomEvent("fishpi:captcha-required"));
        }
        return Promise.reject(
          this._makeError(body, status, error, error?.config?.suppressGlobalError)
        );
      }
    );
  }

  // 构造统一的错误对象（Error，附带 code/msg/data/status）
  // suppressGlobalError：自愈型请求（如实时票据）失败不弹全局提示
  _makeError(body, status, fallback, suppressGlobalError) {
    const msg = body?.msg || fallback?.message || "请求失败";
    const code = body?.code !== undefined && body?.code !== null ? body.code : (status !== undefined ? status : -1);
    const err = new Error(msg);
    err.code = code;
    err.msg = msg;
    err.data = body?.data ?? null;
    err.status = status;
    // 全局错误提示：401（登录失效）与 404（常用于业务探测）不弹全局提示
    if (!suppressGlobalError && status !== 401 && status !== 404) {
      window.dispatchEvent(
        new CustomEvent("fishpi:error", {
          detail: { message: msg, code },
        })
      );
    }
    return err;
  }

  // 获取访问令牌（历史命名为 API Key，内部已改为 accessToken）
  getApiKey() {
    return utools.dbStorage.getItem(TOKEN_STORAGE_KEY);
  }

  // 设置访问令牌
  setApiKey(apiKey) {
    utools.dbStorage.setItem(TOKEN_STORAGE_KEY, apiKey);
  }

  // 清除访问令牌
  clearApiKey() {
    utools.dbStorage.removeItem(TOKEN_STORAGE_KEY);
  }

  // GET 请求；config 可携带 per-request 头/标记（如 Authorization、suppressAuthInvalid）
  async get(path, params = {}, config = {}) {
    return this.instance.get(path, { ...config, params });
  }

  // POST 请求；options.headers 可携带 Idempotency-Key 等自定义头
  async post(path, data = {}, options = {}) {
    return this.instance.post(path, data, options);
  }

  // PUT 请求
  async put(path, data = {}, options = {}) {
    return this.instance.put(path, data, options);
  }

  // DELETE 请求
  async delete(path, data = undefined, options = {}) {
    return this.instance.delete(path, { data, ...options });
  }

  /**
   * 文件上传（v3 两步流程）：
   * 1. POST /api/v3/uploads/tickets 获取上传票据与上传地址
   * 2. 携带票据向上传地址提交 multipart 文件
   * 返回旧版兼容形状 { code, msg, data: { succMap, errFiles } }
   */
  async upload(_path, files) {
    const list = Array.isArray(files) ? files : [files];
    const ticketRes = await this.post("/api/v3/uploads/tickets", {});
    const { ticket, uploadURL, fieldName = "file" } = ticketRes.data || {};
    if (!ticket || !uploadURL) {
      const err = new Error("获取上传票据失败");
      err.code = "upload_unavailable";
      err.msg = err.message;
      throw err;
    }
    const formData = new FormData();
    list.forEach((file) => {
      formData.append(fieldName, file);
    });
    // 上传票据走独立的 Authorization，且不再注入 accessToken；
    // 票据过期的 401 与登录态无关，必须 suppressAuthInvalid 防止误清登录令牌
    try {
      return await this.instance.post(uploadURL, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
          Authorization: `Bearer ${ticket}`,
        },
        timeout: 60000,
        suppressAuthInvalid: true,
      });
    } catch (error) {
      if (error?.status === 401) {
        const err = new Error("上传凭证已过期，请重新上传");
        err.code = "upload_ticket_expired";
        err.msg = err.message;
        throw err;
      }
      throw error;
    }
  }
}

export const request = new Request();
