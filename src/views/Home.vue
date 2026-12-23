<template>
  <div class="main-layout">
    <WelcomeDialog />
    <div class="sidebar">
      <div class="logo">
        <div class="logo-container" id="logo-animate"></div>
      </div>
      <nav class="navigation">
        <ul>
          <li v-for="item in navItems" :key="item.path" @click="navigateTo(item.path)"
            :class="['nav-item', { active: currentPath === item.path }]">
            <i :class="item.icon"></i>
            <div class="tooltip">{{ item.name }}</div>
            <span v-if="item.path === '/private-chat' && unreadPrivateCount > 0" class="notification-badge">
              {{ unreadPrivateCount }}
            </span>
            <span v-if="
              item.path === '/notifications' &&
              notificationStore.unreadCount > 0
            " class="notification-badge">
              {{ notificationStore.unreadCount }}
            </span>
          </li>
        </ul>
      </nav>
      <div class="user-info-container">
        <div class="user-info-details">
          <div class="user-avatar" @click="showUserProfile" @mouseenter="showUserCard = true"
            @mouseleave="showUserCard = false">
            <img :src="userStore.userInfo?.userAvatarURL" alt="用户头像" />
          </div>
          <div v-if="showUserCard" class="user-card" @mouseenter="showUserCard = true"
            @mouseleave="showUserCard = false">
            <div class="user-card-item" @click.stop="showSwitchAccount">
              <i class="fas fa-exchange-alt"></i>
              <span>切换账号</span>
            </div>
            <div class="user-card-item" @click.stop="logout">
              <i class="fas fa-sign-out-alt"></i>
              <span>退出登录</span>
            </div>
          </div>
          <!-- 活跃度展示 -->
          <div class="collapsed-liveness" @click="refreshLiveness">
            <div class="liveness-info" :class="{ signed: livenessStore.liveness >= 10 }">
              <i class="fas fa-fire"></i>
              <span>{{ livenessStore.liveness || 0 }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="content-area">
      <router-view v-slot="{ Component }">
        <keep-alive>
          <component :is="Component" v-if="$route.meta.keepAlive" />
        </keep-alive>
        <component :is="Component" v-if="!$route.meta.keepAlive" />
      </router-view>
    </div>
    <!-- 账号切换弹窗 -->
    <el-dialog v-model="showAccountDialog" title="管理我的账号" width="360px" :close-on-click-modal="false"
      class="account-switch-dialog">
      <div class="account-list">
        <div v-if="savedAccounts.length === 0" class="no-accounts">
          <i class="fas fa-user-plus"></i>
          <span>还没有添加其他账号，点击下方“添加新账号”即可绑定更多账号哦~</span>
        </div>
        <template v-else>
          <div class="account-list-tip">点击账号头像即可切换登录</div>
          <div v-for="account in savedAccounts" :key="account.userName" class="account-item"
            @click="switchToAccount(account)">
            <img :src="account.userAvatarURL" :alt="account.userNickname" class="account-avatar" />
            <div class="account-info">
              <div class="account-name">{{ account.userNickname }}</div>
              <div class="account-username">@{{ account.userName }}</div>
            </div>
            <el-button type="danger" size="small" circle class="delete-account-btn"
              @click="(event) => deleteAccount(account, event)">
              <i class="fas fa-trash-alt"></i>
            </el-button>
          </div>
        </template>
      </div>
      <template #footer>
        <div class="dialog-footer">
          <el-button @click="showAccountDialog = false">关闭</el-button>
          <el-button type="primary" @click="goToLogin">添加新账号</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, h, ref, computed, watch } from "vue";
import { useRouter, useRoute } from "vue-router";
import { request, userApi } from "../api";
import { useUserStore } from "../stores/user";
import { useNotificationStore } from "../stores/notification";
import { useLivenessStore } from "../stores/liveness";
import wsManager from "../utils/websocket";
import { ElMessage, ElMessageBox } from "element-plus";
import { chatApi } from "../api/chat";
import * as lottie from "lottie-web";
import logoData from "../js/logo";
import WelcomeDialog from "../components/WelcomeDialog.vue";

const router = useRouter();
const route = useRoute();
const currentPath = computed(() => route.path);
const userStore = useUserStore();
const notificationStore = useNotificationStore();
const livenessStore = useLivenessStore();
const unreadPrivateCount = ref(0);
const isCollapsed = ref(true);
const showUserCard = ref(false);
const showAccountDialog = ref(false);
const savedAccounts = ref([]);

const navItems = [
  { path: "/", name: "鱼塘首页", icon: "fas fa-house" },
  { path: "/chatroom", name: "鱼塘聊天", icon: "fas fa-comments" },
  { path: "/private-chat", name: "康康私信", icon: "fas fa-envelope" },
  { path: "/posts", name: "康康帖子", icon: "fas fa-book-reader" },
  { path: "/moon", name: "清风明月", icon: "fas fa-moon" },
  { path: "/games", name: "鱼排游戏", icon: "fas fa-gamepad" },
  { path: "/gamespark", name: "游园", icon: "fas fa-cat" },
  { path: "/notifications", name: "消息通知", icon: "fas fa-bell" },
  { path: "/vip", name: "开通VIP", icon: "fas fa-gem" },
  { path: "/settings", name: "系统设置", icon: "fas fa-cog" },
];

// 添加新用户判断逻辑
const isNewUser = computed(() => {
  return userStore.userInfo?.userRole === "新人";
});

// 刷新活跃度
const refreshLiveness = () => {
  livenessStore.fetchLiveness();
};

// 私信未读数（v3: GET /api/v3/me/messages/unread-count）
// 帧突发/重连同步时合并请求，避免未读数接口被连环调用
let refreshPrivateUnreadTimer = null;
const refreshPrivateUnread = () => {
  if (refreshPrivateUnreadTimer) clearTimeout(refreshPrivateUnreadTimer);
  refreshPrivateUnreadTimer = setTimeout(async () => {
    refreshPrivateUnreadTimer = null;
    try {
      const res = await chatApi.getUnreadMessageCount();
      const count = res?.data?.count;
      if (typeof count === "number") {
        unreadPrivateCount.value = count;
      }
    } catch (error) {
      console.error("获取私信未读数失败:", error);
    }
  }, 500);
};

// 处理私信消息
const handleMessage = (data) => {
  if (route.path === "/private-chat") {
    return; // 如果在私信页面，不处理消息
  }

  // 同步/刷新指令：按 v3 文档用未读数接口读取当前状态
  if (data.command === "refreshNotificationCount") {
    notificationStore.fetchUnreadCount(true);
    return;
  }
  if (data.command === "refreshPrivateUnread") {
    refreshPrivateUnread();
    return;
  }
  // 处理私信消息
  if (data.command === "newIdleChatMessage") {
    // unreadPrivateCount.value++;

    // 获取用户设置
    const userSettings = utools.dbStorage.getItem("fishpi_settings") || {};
    const currentUsername = userStore.userInfo?.userName;
    const settings = currentUsername
      ? userSettings[currentUsername] || {}
      : userSettings;
    const enableBackgroundNotification =
      settings.enableBackgroundNotification !== false;

    // 如果页面可见，使用 ElMessage
    if (document.visibilityState === "visible" && unreadPrivateCount.unreadCount > 0) {
      ElMessage({
        message: `收到来自 ${data.senderUserName} 的私信：${data.preview}`,
        type: "info",
        duration: 5000,
        showClose: true,
        grouping: false,
        position: "top-right",
        icon: () => {
          return h("img", {
            src: data.senderAvatar,
            style: {
              width: "20px",
              height: "20px",
              borderRadius: "50%",
              marginRight: "8px",
            },
          });
        },
      });
    } else if (enableBackgroundNotification && unreadPrivateCount.unreadCount > 0) {
      // 如果页面不可见且开启了后台通知，使用 utools 通知
      utools.showNotification(
        `收到来自 ${data.senderUserName} 的私信：${data.preview}`,
        "fishpi"
      );
    }
  }
  // 处理通知刷新
  if (data.command === "refreshNotification") {
    // 通知变更：按文档重新拉取未读数（角标实时刷新）
    notificationStore.fetchUnreadCount(true);
    if (!("count" in data)) {
      // 如果在通知页面，刷新通知列表
      if (route.path === "/notifications") {
        // 触发通知页面的刷新
        const event = new CustomEvent("refresh-notifications");
        window.dispatchEvent(event);
      }
      // 获取用户设置
      const userSettings = utools.dbStorage.getItem("fishpi_settings") || {};
      const currentUsername = userStore.userInfo?.userName;
      const settings = currentUsername
        ? userSettings[currentUsername] || {}
        : userSettings;
      const enableBackgroundNotification =
        settings.enableBackgroundNotification !== false;

      // 如果页面可见，使用 ElMessage
      // if (document.visibilityState === "visible" && notificationStore.unreadCount > 0) {
      //   ElMessage({
      //     message: "有新的通知！",
      //     type: "info",
      //     duration: 3000,
      //     showClose: true,
      //     position: "top-right",
      //   });
      // } else if (enableBackgroundNotification && notificationStore.unreadCount > 0) {
      //   // 如果页面不可见且开启了后台通知，使用 utools 通知
      //   utools.showNotification("有新的通知！", "fishpi");
      // }
    }
  }
};

// 连接实时通道：通知 + 私信 + 聊天室（登录后常驻，不随页面切换断开）
const connectRealtimeChannels = async () => {
  for (const [connectionId, channel] of [
    ["home-channel", "notifications"],
    ["home-messages", "messages"],
    ["chat-room", "chat"],
  ]) {
    try {
      await wsManager.connect("wss://fishpi.cn/api/v3/realtime", {
        connectionId,
        channel,
      });

      // 聊天室帧只在聊天室页面监听（websocket 层据此跳过无人监听的补读）
      if (channel !== "chat") {
        wsManager.on("message", handleMessage, connectionId);
      }
    } catch (error) {
      console.error(`实时通道连接失败 (${channel}):`, error);
    }
  }
};

onMounted(async () => {
  console.log("Home 组件挂载...");
  await userStore.init();
  await notificationStore.init();
  await livenessStore.init();

  // 初始化 logo 动画
  const params = {
    container: document.getElementById("logo-animate"),
    renderer: "svg",
    loop: false,
    autoplay: false,
    animationData: logoData,
  };

  const anim = lottie.loadAnimation(params);

  // 如果初始状态是收起，则播放动画
  if (isCollapsed.value) {
    anim.goToAndPlay(27, true);
  }

  // 添加鼠标悬停事件
  setTimeout(() => {
    const logoElement = document.getElementById("logo-animate");
    if (logoElement) {
      logoElement.addEventListener("mouseenter", () => {
        anim.goToAndPlay(10, true);
      });
    }
  }, 1000);

  // 如果未登录，跳转到登录页
  if (!userStore.isLoggedIn) {
    router.push("/login");
    return;
  }

  // 获取私信未读数（v3: GET /api/v3/me/messages/unread-count）
  refreshPrivateUnread();

  // 连接实时通道：通知 + 私信（v3 票据认证）
  connectRealtimeChannels();
});

onUnmounted(() => {
  // 组件卸载（登出）时关闭全部常驻实时通道
  wsManager.close("home-channel");
  wsManager.close("home-messages");
  wsManager.close("chat-room");
});

const navigateTo = (route) => {
  if (route === "/private-chat") {
    unreadPrivateCount.value = 0; // 进入私信页面时重置未读数
  }
  router.push(route);
};

const logout = () => {
  userStore.logout();
  request.clearApiKey();
  router.push("/login");
};

const showUserProfile = () => {
  router.push(`/user/${userStore.userInfo?.userName}`);
};

const showSwitchAccount = () => {
  // 获取已保存的账号列表
  const accounts = utools.dbStorage.getItem("fishpi_accounts") || [];
  savedAccounts.value = accounts.filter(
    (account) => account.userName !== userStore.userInfo?.userName
  );
  showAccountDialog.value = true;
};

const deleteAccount = (account, event) => {
  event.stopPropagation(); // 阻止事件冒泡
  ElMessageBox.confirm(
    `确定要移除账号 ${account.userNickname} 吗？移除后可随时重新登录~`,
    "移除账号",
    {
      confirmButtonText: "确定",
      cancelButtonText: "取消",
      type: "warning",
    }
  )
    .then(() => {
      const accounts = utools.dbStorage.getItem("fishpi_accounts") || [];
      const updatedAccounts = accounts.filter(
        (acc) => acc.userName !== account.userName
      );
      utools.dbStorage.setItem("fishpi_accounts", updatedAccounts);
      savedAccounts.value = updatedAccounts.filter(
        (acc) => acc.userName !== userStore.userInfo?.userName
      );
      ElMessage.success("账号移除成功");
    })
    .catch(() => {
      // 用户取消删除
    });
};

const switchToAccount = async (account) => {
  try {
    // 目标账号以本地存储的最新副本为准（弹窗打开后其令牌可能已轮换）
    const storedAccounts = utools.dbStorage.getItem("fishpi_accounts") || [];
    let targetAccount =
      storedAccounts.find((acc) => acc.userName === account.userName) || account;

    // 切换前先刷新目标账号的登录状态（用其刷新凭据轮换新访问令牌），失败保留原令牌
    try {
      const refreshed = await userApi.refreshLogin({
        token: targetAccount.apiKey,
        force: true,
      });
      if (refreshed.refreshed && refreshed.accessToken) {
        targetAccount = { ...targetAccount, apiKey: refreshed.accessToken };
      }
    } catch (error) {
      console.warn("刷新目标账号登录状态失败:", error?.msg || error?.message);
    }

    // 校验目标账号登录态：已失效则保留当前会话，提示重新登录该账号
    try {
      await userApi.verifyAccountLogin(targetAccount.apiKey);
    } catch (error) {
      if (error?.status === 401) {
        ElMessage.warning(
          `账号 ${targetAccount.userNickname || targetAccount.userName} 登录已失效，请重新登录`
        );
        return;
      }
      // 网络等其他错误不阻断切换
    }

    // 保存当前账号设置
    const currentUsername = userStore.userInfo?.userName;
    if (currentUsername) {
      const settings = utools.dbStorage.getItem("fishpi_settings") || {};
      settings[currentUsername] = settings[currentUsername] || {};
      utools.dbStorage.setItem("fishpi_settings", settings);
    }

    // 断开旧的 WebSocket 连接
    wsManager.close("home-channel");
    wsManager.close("home-messages");
    wsManager.close("chat-room");

    // 切换到新账号（setUserInfo 会把刷新后的令牌写回账号列表，避免下次切回时回退旧令牌）
    userStore.setUserInfo(targetAccount);
    showAccountDialog.value = false;
    ElMessage.success("账号切换成功");
    router.push("/");

    // 重新连接实时通道
    connectRealtimeChannels();

    // 触发账号切换事件
    window.dispatchEvent(new CustomEvent("fishpi:account-switched"));

    // 同步一次最新用户资料（登录态已校验通过，尽力而为）
    userStore.fetchUserInfo(true).catch(() => { });
  } catch (error) {
    console.error("切换账号失败:", error);
    ElMessage.error("切换账号失败，请重试");
  }
};

const goToLogin = () => {
  showAccountDialog.value = false;
  router.push("/login");
};
</script>

<style scoped>
.main-layout {
  display: flex;
  height: 100vh;
  background-color: var(--main-layout-bg);
}

.sidebar {
  width: 64px;
  background-color: var(--sidebar-bg, #fff);
  padding: 10px 10px 10px 10px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  border-right: 1px solid var(--border-color, #eee);
  flex-shrink: 0;
  transition: all 0.3s ease;
  position: relative;
}

.logo {
  font-size: 24px;
  font-weight: bold;
  text-align: center;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
}

.logo-container {
  width: 55px;
  height: 55px;
  padding-bottom: 6px;
  margin: 0 auto;
}

.navigation ul {
  list-style: none;
  padding: 0;
}

.navigation li {
  padding: 10px 0;
  cursor: pointer;
  display: flex;
  align-items: center;
  transition: background-color 0.3s;
}

.navigation li:hover {
  background-color: var(--hover-bg, #f0f0f0);
}

.navigation i {
  margin-right: 10px;
  font-size: 18px;
}

.user-info-container {
  padding: 10px;
  border-top: 1px solid var(--border-color, #eee);
}

.user-info-details {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 6px;
  border-radius: 8px;
  transition: all 0.3s ease;
  position: relative;
}

.user-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  cursor: pointer;
  overflow: hidden;
  margin-right: 0;
  margin-bottom: 4px;
  flex-shrink: 0;
  border: 2px solid var(--avatar-border, #fff);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  transition: all 0.3s ease;
}

.user-avatar:hover {
  transform: scale(1.05);
  border-color: var(--primary-color, #409eff);
  box-shadow: 0 4px 16px rgba(64, 158, 255, 0.3);
}

.user-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: all 0.3s ease;
}

.user-avatar:hover img {
  filter: brightness(1.2) contrast(1.1);
}

.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  padding: 12px;
  cursor: pointer;
  transition: all 0.3s ease;
  margin: 4px 0;
  color: var(--sub-text-color, #8c8c8c);
  white-space: nowrap;
  justify-content: center;
}

.nav-item:hover {
  border-radius: 8px;
}

.nav-item.active {
  color: var(--primary-color);
  font-weight: 500;
  background-color: var(--hover-bg, #f0f0f0);
  border-radius: 8px;
}

.nav-item i {
  margin-right: 0;
  font-size: 18px;
  width: 20px;
  text-align: center;
}

.notification-badge {
  background-color: var(--badge-bg, #ff4d4f);
  color: var(--badge-text, #fff);
  border-radius: 10px;
  padding: 2px 6px;
  font-size: 12px;
  margin-left: 8px;
  min-width: 18px;
  height: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  position: absolute;
  top: 0;
  right: 0;
  transform: translate(50%, -50%);
}

.collapsed-liveness {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 4px;
  font-size: 12px;
}

.collapsed-liveness .liveness-info {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--point-color, #ff4d4f);
}

.collapsed-liveness .liveness-info.signed {
  color: var(--signed-color, #52c41a);
}

.tooltip {
  position: absolute;
  left: 100%;
  top: 50%;
  transform: translateY(-50%);
  background-color: var(--tooltip-bg, #333);
  color: var(--tooltip-text, #fff);
  padding: 6px 12px;
  border-radius: 4px;
  font-size: 14px;
  white-space: nowrap;
  opacity: 0;
  visibility: hidden;
  transition: all 0.3s ease;
  z-index: 1000;
  margin-left: 10px;
}

.tooltip::before {
  content: "";
  position: absolute;
  right: 100%;
  top: 50%;
  transform: translateY(-50%);
  border-width: 6px;
  border-style: solid;
  border-color: transparent var(--tooltip-bg, #333) transparent transparent;
}

.nav-item:hover .tooltip {
  opacity: 1;
  visibility: visible;
}

.user-card {
  position: absolute;
  left: 100%;
  top: 0;
  background-color: var(--card-bg, #fff);
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
  padding: 8px 0;
  z-index: 1000;
  min-width: 120px;
  margin-left: 10px;
}

.user-card-item {
  padding: 8px 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  transition: all 0.3s ease;
}

.user-card-item span {
  color: var(--text-color, #222);
  /* 默认深色，优先用你的主题变量 */
}

.user-card-item:hover {
  background-color: var(--hover-bg, #f5f5f5);
}

.user-card-item i {
  width: 16px;
  color: var(--sub-text-color, #666);
}

.content-area {
  flex-grow: 1;
}

/* Placeholder styles for content areas */
.content-area>div {
  height: 100%;
  background-color: var(--card-bg, #fff);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.nav-item span {
  font-size: 14px;
}

.bottom-tooltip {
  position: absolute;
  left: 100%;
  top: 50%;
  transform: translateY(-50%);
  background-color: var(--tooltip-bg, #333);
  color: var(--tooltip-text, #fff);
  padding: 6px 12px;
  border-radius: 4px;
  font-size: 14px;
  white-space: nowrap;
  opacity: 0;
  visibility: hidden;
  transition: all 0.3s ease;
  z-index: 1000;
  margin-left: 10px;
}

.bottom-tooltip::before {
  content: "";
  position: absolute;
  right: 100%;
  top: 50%;
  transform: translateY(-50%);
  border-width: 6px;
  border-style: solid;
  border-color: transparent var(--tooltip-bg, #333) transparent transparent;
}

.user-info-details:hover .bottom-tooltip {
  opacity: 1;
  visibility: visible;
}

/* 欢迎弹框样式 */
:deep(.welcome-dialog) {
  .el-message-box__content {
    padding: 20px;
  }

  .el-message-box__title {
    font-size: 18px;
    font-weight: bold;
  }

  .el-message-box__message {
    padding: 0;
  }

  .el-message-box__btns {
    padding: 10px 20px 20px;
  }

  .el-button--primary {
    background-color: var(--primary-color, #409eff);
    border-color: var(--primary-color, #409eff);
  }

  a {
    display: inline-block;
    margin-top: 10px;
    padding: 8px 16px;
    background-color: #f0f9ff;
    border-radius: 4px;
    transition: all 0.3s ease;

    &:hover {
      background-color: #e6f7ff;
    }
  }
}

.account-switch-dialog :deep(.el-dialog__body) {
  padding: 20px;
}

.account-list {
  max-height: 300px;
  overflow-y: auto;
}

.no-accounts {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 20px;
  color: var(--sub-text-color, #999);
}

.no-accounts i {
  font-size: 24px;
}

.account-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.3s ease;
  position: relative;
}

.account-item:hover {
  background-color: var(--hover-bg, #f5f5f5);
}

.account-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
}

.account-info {
  flex: 1;
  min-width: 0;
}

.account-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-color);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.account-username {
  font-size: 12px;
  color: var(--sub-text-color, #999);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.delete-account-btn {
  opacity: 0;
  transition: all 0.3s ease;
  margin-left: auto;
}

.account-item:hover .delete-account-btn {
  opacity: 1;
}

.delete-account-btn:hover {
  transform: scale(1.1);
}

.account-list-tip {
  color: var(--sub-text-color, #999);
  font-size: 13px;
  text-align: center;
  margin-bottom: 8px;
}
</style>