<script setup>
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { request, userApi } from "./api";
import { theme, setTheme } from "./utils/theme";
import ErrorHandler from "./components/ErrorHandler.vue";

const router = useRouter();
const isLoggedIn = ref(false);
const userInfo = ref({});
// 启动恢复阶段：只显示加载动画、不渲染页面——恢复出结果前不发任何请求
const isRestoring = ref(true);

onMounted(async () => {
  window.addEventListener("fishpi:login-success", handleLoginSuccess);
  window.addEventListener("fishpi:login-invalid", handleLoginInvalid);

  // 监听系统主题变化
  window.addEventListener("system-theme-change", handleSystemThemeChange);

  // 应用当前主题
  setTheme(theme.value);

  // 启动恢复登录状态：拿到结果后才放行页面渲染（期间不发任何请求）
  try {
    await restoreLoginState();
  } catch (error) {
    console.warn("启动恢复登录状态异常:", error?.message || error);
  } finally {
    isRestoring.value = false;
  }
});

// 重新打开程序时恢复登录状态：有当前用户信息则先刷新登录状态（轮换刷新凭据并替换访问令牌）。
// 刷新结果出来前不渲染页面、不发任何请求——旧令牌一旦先行 401 会触发登出并误跳登录页，
// 此间页面只显示加载动画。刷新为尽力而为：失败保留旧令牌继续会话，不误导重新登录。
// 仅程序加载时刷新一次；登录成功事件走 checkLoginStatus 直接路由（凭据刚签发，无需轮换）
const restoreLoginState = async () => {
  const apiKey = request.getApiKey();
  const storedUser = utools.dbStorage.getItem("fishpi_user_info");

  if (apiKey && storedUser) {
    try {
      await userApi.refreshLogin();
    } catch (error) {
      console.warn("启动刷新登录状态失败:", error?.message || error);
    }
  }
  await checkLoginStatus();
};

// 检查登录状态并路由到目标页（返回路由 Promise：启动恢复阶段须等它完成再放行渲染）
const checkLoginStatus = () => {
  const apiKey = request.getApiKey();
  const storedUser = utools.dbStorage.getItem("fishpi_user_info");

  if (apiKey && storedUser) {
    isLoggedIn.value = true;
    userInfo.value = storedUser;

    // 获取默认页面设置
    const settings = utools.dbStorage.getItem("fishpi_settings") || {};
    const defaultPage = settings.defaultPage || "dashboard";

    // 根据默认页面设置进行跳转
    return router.push(`/${defaultPage === "dashboard" ? "" : defaultPage}`);
  }
  return router.push("/login");
};

// 监听登录成功事件
const handleLoginSuccess = () => {
  checkLoginStatus().catch(() => {});
};

// 监听登录失效事件
const handleLoginInvalid = () => {
  if (isRestoring.value) return; // 恢复完成前不跳登录页，避免误导重新登录
  isLoggedIn.value = false;
  router.push("/login");
  utools.showNotification("登录已失效，请重新登录");
};

// 监听系统主题变化
const handleSystemThemeChange = (event) => {
  const newTheme = event.detail.theme;
  setTheme(newTheme);
};
</script>

<template>
  <div id="app">
    <ErrorHandler />
    <!-- 启动恢复登录状态：加载动画，结果出来前不渲染页面（不发任何请求） -->
    <div v-if="isRestoring" class="auth-restoring">
      <div class="restoring-spinner"></div>
      <div class="restoring-text">正在刷新登录状态…</div>
    </div>
    <router-view v-else></router-view>
  </div>
</template>

<style>
#app {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen,
    Ubuntu, Cantarell, "Open Sans", "Helvetica Neue", sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  color: #2c3e50;
  height: 100vh;
  margin: 0;
  padding: 0;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  margin: 0;
  padding: 0;
}

/* 启动恢复登录状态的加载动画（主题变量适配明暗） */
.auth-restoring {
  height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  background: var(--background-color);
}

.restoring-spinner {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  border: 3px solid var(--border-color);
  border-top-color: var(--primary-color);
  animation: restoring-spin 0.8s linear infinite;
}

@keyframes restoring-spin {
  to {
    transform: rotate(360deg);
  }
}

.restoring-text {
  font-size: 14px;
  color: var(--sub-text-color);
}
</style>
