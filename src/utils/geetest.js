// 极验4人机验证（v3 注册/找回密码/访问限制均要求极验4结果）
import { userApi } from "../api";

const GEETEST_JS = "https://static.geetest.com/v4/gt4.js";

function loadGeetestScript() {
  return new Promise((resolve, reject) => {
    if (typeof window.initGeetest4 === "function") {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = GEETEST_JS;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("人机验证组件加载失败"));
    document.head.appendChild(script);
  });
}

/**
 * 完成一次极验4验证，返回可直接作为 captcha 参数提交的 JSON 字符串。
 * 失败/取消时 reject。
 */
export async function completeGeetest() {
  await loadGeetestScript();
  const opt = await userApi.getCaptchaOptions();
  const captchaId = opt.data?.captchaId;
  if (!captchaId) {
    throw new Error("人机验证组件不可用，请稍后再试");
  }
  return new Promise((resolve, reject) => {
    window.initGeetest4(
      {
        captchaId,
        product: "popup",
        protocol: "https://",
      },
      (captcha) => {
        captcha
          .onReady(() => captcha.verify())
          .onSuccess(() => {
            const r = captcha.getValidate();
            resolve(
              JSON.stringify({
                lot_number: r.lot_number,
                captcha_output: r.captcha_output,
                pass_token: r.pass_token,
                gen_time: r.gen_time,
              })
            );
          })
          .onError(() => reject(new Error("人机验证失败，请重试")));
        if (typeof captcha.onClose === "function") {
          captcha.onClose(() => reject(new Error("已取消人机验证")));
        }
      }
    );
  });
}
