<template>
  <div class="chatroom-container">
    <div class="chat-area" :class="{ 'full-width': !showSidebar }">
      <!-- 聊天头部组件 -->
      <ChatHeader />
      <!-- 消息列表组件 -->
      <MessageList :messages="messages" :is-loading-more="isLoadingMore" :has-more-messages="hasMoreMessages"
        :show-sidebar="showSidebar" @load-more="handleLoadMore" @at-user="handleAtUser" :vip-user-list="vipUserList"
        @send-same-message="handleSendSameMessage" @quote="handleQuote" @add-emoji="handleAddEmoji"
        @react-chat="handleReactChatMessage" @update-messages="handleUpdateMessages" />
      <!-- 消息输入组件 -->
      <RoomChatInput ref="chatInputRef" :online-users="onlineUsers" @send-message="handleSendMessage"
        @select-emoji="handleSelectEmoji" @select-image="handleSelectImage" @send-red-packet="handleSendRedPacket" />
    </div>
    <!-- 侧边栏切换按钮 -->
    <div class="sidebar-toggle" :class="{ 'sidebar-hidden': !showSidebar }" @click="toggleSidebar">
      <i :class="showSidebar ? 'fas fa-chevron-right' : 'fas fa-chevron-left'"></i>
    </div>
    <div class="sidebar" v-show="showSidebar">
      <!-- 侧边栏组件 -->
      <Sidebar :online-users="onlineUsers" :current-topic="currentTopic" @topic-click="handleTopicClick" />
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, nextTick } from "vue";
import ChatHeader from "../components/ChatHeader.vue";
import MessageList from "../components/MessageList.vue";
import RoomChatInput from "../components/RoomChatInput.vue";
import Sidebar from "../components/Sidebar.vue";
import { chatApi } from "../api/chat";
import wsManager from "../utils/websocket";
import { useUserStore } from "../stores/user";
import { useChatroomStore } from "../stores/chatroom";
import { emojiApi } from "../api/emoji";
import { ElMessage } from "element-plus";
import { useVipStore } from "../stores/vip";

const chatInputRef = ref(null);
const userStore = useUserStore();
const chatroomStore = useChatroomStore();
const vipStore = useVipStore();

// 聊天室状态
const messages = ref([]);
// 消息窗口上限：超出后裁剪最旧的消息，防止长时间挂机时数组无界增长
const MAX_MESSAGES = 500;
let trimScheduled = false;
// 追加消息：原地 push，避免每条消息全量拷贝整个数组；
// 裁剪延到下一个 tick 执行，保证"新增消息"监听先看到净增长度
const appendMessage = (msg) => {
  messages.value.push(msg);
  if (messages.value.length > MAX_MESSAGES && !trimScheduled) {
    trimScheduled = true;
    nextTick(() => {
      trimScheduled = false;
      if (messages.value.length > MAX_MESSAGES) {
        messages.value.splice(0, messages.value.length - MAX_MESSAGES);
      }
    });
  }
};
const currentPage = ref(1);
const isLoadingMore = ref(false);
const hasMoreMessages = ref(true);


// 在线用户和话题 - 从store获取
const onlineUsers = ref([]);
const currentTopic = ref("");

// 侧边栏状态
const showSidebar = ref(true);

//vip用户信息
const vipUserList = ref([]);

const bells = ref([])

// 获取用户设置
const getUserSettings = () => {
  const savedSettings = utools.dbStorage.getItem("fishpi_settings") || {};
  const currentUsername = userStore.userInfo?.userName;
  return currentUsername ? savedSettings[currentUsername] || {} : savedSettings;
};

// 切换侧边栏显示状态
const toggleSidebar = () => {
  showSidebar.value = !showSidebar.value;
  // 保存到设置中
  const userSettings = getUserSettings();
  userSettings.defaultChatSidebarCollapsed = !showSidebar.value;
  saveUserSettings(userSettings);
};

// 保存用户设置
const saveUserSettings = (settings) => {
  const savedSettings = utools.dbStorage.getItem("fishpi_settings") || {};
  const currentUsername = userStore.userInfo?.userName;

  if (currentUsername) {
    savedSettings[currentUsername] = {
      ...savedSettings[currentUsername],
      ...settings,
    };
  } else {
    Object.assign(savedSettings, settings);
  }

  utools.dbStorage.setItem("fishpi_settings", savedSettings);
};

// 获取当前用户黑名单
const getCurrentBlacklist = () => {
  const allBlacklists = utools.dbStorage.getItem("fishpi_blacklist") || {};
  const currentUser = userStore.userInfo?.userName;
  return currentUser ? allBlacklists[currentUser] || [] : [];
};

// 消息处理器映射
const messageHandlers = {
  online: (data) => {
    // 使用store更新数据，自动处理缓存
    chatroomStore.updateData(data);
    // 同步到本地ref
    onlineUsers.value = data.users || [];
    currentTopic.value = data.discussing || "";
  },
  msg: (data) => {
    // 确保消息有必要字段，并添加到消息列表
    if (data.oId && data.content) {
      // const originalContent = data.md || data.content || "";
      const isSelf = data.userName === userStore.userInfo?.userName;
      const hasImgTag = /\<img[^>]+src=/.test(data.content);
      const containsGenUrlInContent = /https?:\/\/fishpi\.cn\/gen/.test(data.content || '');
      const containsGenUrlInMd = /https?:\/\/fishpi\.cn\/gen/.test(data.md || '');

      if (hasImgTag && containsGenUrlInContent) {
        data.content = replaceFishpiGenImgWithLink(data.content);
      }
      else if (containsGenUrlInMd) {
        data.content = replaceFishpiGenImgWithLink(data.content);
      }
      appendMessage({ ...data, isHistory: false, isSelf });
    }
  },
  chatReaction: (data) => {
    // 增量更新某条消息的 reaction 汇总
    const idx = messages.value.findIndex((m) => m.oId === data.oId);
    if (idx === -1) return;
    const old = messages.value[idx];
    messages.value[idx] = {
      ...old,
      reactionSummary: data.summary || old.reactionSummary || [],
      // v3 表态事件直接携带当前账号的选择；旧版事件只带 actor 信息，
      // 仅当 actor 是自己时才能即时确认
      currentUserReaction:
        "currentUserReaction" in data
          ? data.currentUserReaction || ""
          : data.actorUserId === userStore.userInfo?.userId
            ? data.actorReaction || ""
            : old.currentUserReaction || "",
    };
  },
  barrager: (data) => {
    console.log("处理弹幕消息:", data);
    // 将弹幕消息添加到消息列表，包含完整的用户信息
    appendMessage({
      type: "barrager",
      content: data.barragerContent,
      time: new Date().getTime(),
      _key: `barrager-${Date.now()}`,
      isHistory: false,
      isSelf: false,
      userAvatarURL: data.userAvatarURL,
      userAvatarURL20: data.userAvatarURL20,
      userAvatarURL48: data.userAvatarURL48,
      userAvatarURL210: data.userAvatarURL210,
      userNickname: data.userNickname,
      userName: data.userName,
      barragerColor: data.barragerColor,
    });
  },
  revoke: (data) => {
    console.log("处理撤回消息:", data);
    // 找到要撤回的消息
    const index = messages.value.findIndex((msg) => msg.oId === data.oId);
    if (index !== -1) {
      // 替换为撤回提示消息
      messages.value[index] = {
        ...messages.value[index],
        content: `<div class="revoke-message">该消息已被撤回</div>`,
        isRevoked: true,
      };
    }
  },
  redPacketStatus: (data) => {
    // 添加红包领取提示消息
    appendMessage({
      type: "red-packet-status",
      content: `<div class=\"red-packet-status-message\">\n          <span class=\"receiver\">${data.whoGot}</span> 领取了 <span class=\"sender\">${data.whoGive}</span> 的红包\n        </div>`,
      time: new Date().getTime(),
      _key: `red-packet-status-${data.oId}-${Date.now()}`,
      isHistory: false,
      isSelf: false,
    });

    // 更新原红包消息的状态
    const index = messages.value.findIndex((msg) => {
      try {
        const content = JSON.parse(msg.content);
        return content.msgType === "redPacket" && msg.oId === data.oId;
      } catch {
        return false;
      }
    });

    if (index !== -1) {
      const originalMsg = messages.value[index];
      try {
        const content = JSON.parse(originalMsg.content);
        content.got = data.got;
        content.count = data.count;
        messages.value[index] = {
          ...originalMsg,
          content: JSON.stringify(content),
        };
      } catch (error) {
        console.error("更新红包状态失败:", error);
      }
    }
  },
  discussChanged: (data) => {
    // 更新当前话题
    currentTopic.value = data.newDiscuss;
    // 更新store中的话题
    chatroomStore.updateTopic(data.newDiscuss);

    // 添加话题变更提示消息
    appendMessage({
      type: "discuss-changed",
      whoChanged: data.whoChanged,
      newDiscuss: data.newDiscuss,
      time: new Date().getTime(),
      _key: `discuss-changed-${Date.now()}`,
      isHistory: false,
      isSelf: false,
    });
  },
  customMessage: (data) => {
    // 将自定义消息添加到消息列表
    appendMessage({
      type: "custom-message",
      content: data.message,
      time: new Date().getTime(),
      _key: `custom-message-${Date.now()}`,
      isHistory: false,
      isSelf: false,
    });
  },
  // v3 消息内容/卡片更新：按 oId 原位替换（列表中没有的按新消息插入）
  messageUpdated: (data) => {
    const idx = messages.value.findIndex((m) => m.oId === data.oId);
    if (idx !== -1) {
      const old = messages.value[idx];
      messages.value[idx] = {
        ...old,
        ...data,
        type: old.type,
        isHistory: old.isHistory,
        isSelf: data.userName === userStore.userInfo?.userName,
      };
    } else {
      messageHandlers.msg(data);
    }
  },
  // v3 缺口同步提示：丢弃旧缓存，重新同步当前消息窗口
  syncRequired: () => {
    messages.value = [];
    currentPage.value = 1;
    hasMoreMessages.value = true;
    loadMessages(1);
  },
  // 可以根据需要添加其他消息类型的处理器
};

// 连接WebSocket（通道常驻：本页只注册监听与在场状态，连接由首页统一维持）
const connectWebSocket = async () => {
  // 先注册监听，避免与常驻连接的建立时序竞争而漏帧
  wsManager.on("message", handleMessage, "chat-room");
  wsManager.setChatPresence(true);
  // 进入聊天室主动刷新在线名单/话题（buildOnlineFrame 与消息分发内部已吞错，不阻塞连接）
  wsManager.syncChatState("chat-room");
  try {
    // 先获取节点
    const response = await chatApi.getChatNode();
    if (!response.data) {
      return;
    }

    // v3 聊天室频道票据认证；已由首页建立时常驻复用（connect 对已开连接幂等）
    await wsManager.connect(response.data, {
      connectionId: "chat-room",
      channel: "chat",
    });
  } catch (error) {
    console.error("WebSocket连接失败:", error);
  }
};

// 处理接收到的消息
const handleMessage = (data) => {
  // 判断是否为黑名单用户
  if (data.userName) {
    const blacklist = getCurrentBlacklist();
    if (blacklist.some((u) => u.userName === data.userName)) {
      return; // 黑名单消息直接丢弃
    }
  }

  // 根据消息类型调用相应的处理器
  const handler = messageHandlers[data.type];

  if (handler) {
    handler(data);
  } else {
    // 如果没有特定的处理器，将其视为普通聊天消息
    // 确保消息有必要字段，并添加到消息列表
    if (data.oId && data.content) {
      const isSelf = data.userName === userStore.userInfo?.userName;
      const originalContent = data.md || data.content || "";
      appendMessage({ ...data, originalContent, isSelf });
    }
  }
};

// 加载历史消息
const loadMessages = async (page = 1) => {
  if (isLoadingMore.value || (!hasMoreMessages.value && page !== 1)) return;
  isLoadingMore.value = true;
  try {
    const response = await chatApi.getChatMessages(page);
    if (response.data && response.data.length > 0) {
      // 过滤黑名单消息
      const blacklist = getCurrentBlacklist();
      const filteredMessages = response.data.filter((msg) => {
        if (!msg.userName) return true;
        return !blacklist.some((u) => u.userName === msg.userName);
      });
      // 所有分页的消息都需要翻转
      const reversedMessages = filteredMessages
        .reverse()
        .map((msg) => {
          try {
            const hasImgTag = /\<img[^>]+src=/.test(msg.content);
            const containsGenUrlInContent = /https?:\/\/fishpi\.cn\/gen/.test(msg.content || '');
            const containsGenUrlInMd = /https?:\/\/fishpi\.cn\/gen/.test(msg.md || '');

            if (hasImgTag && containsGenUrlInContent) {
              msg.content = replaceFishpiGenImgWithLink(msg.content);
            }
            else if (containsGenUrlInMd) {
              msg.content = replaceFishpiGenImgWithLink(msg.content);
            }
            return {
              ...msg,
              content,
              originalContent: msg.md || msg.content || '',
              isHistory: true,
            };
          } catch (e) {
            return {
              ...msg,
              originalContent: msg.md || msg.content || '',
              isHistory: true,
            };
          }
        });

      if (page === 1) {
        messages.value = reversedMessages;
        // 只在第一次加载时滚动到底部
        nextTick(() => {
          const messageList = document.querySelector(".message-list");
          if (messageList) {
            messageList.scrollTop = messageList.scrollHeight;
          }
        });
      } else {
        // 保存当前滚动位置
        const messageList = document.querySelector(".message-list");
        const scrollHeight = messageList.scrollHeight;
        const scrollTop = messageList.scrollTop;

        // 将新消息添加到数组前面（原地前插，避免全量拷贝）
        messages.value.unshift(...reversedMessages);

        // 在下一个渲染周期恢复滚动位置
        nextTick(() => {
          const newScrollHeight = messageList.scrollHeight;
          messageList.scrollTop = scrollTop + (newScrollHeight - scrollHeight);
        });
      }

      // 检查是否还有更多消息
      if (filteredMessages.length < 20) {
        hasMoreMessages.value = false;
      }
    } else {
      hasMoreMessages.value = false;
    }
  } catch (error) {
    console.error("加载消息失败:", error);
    hasMoreMessages.value = false;
  } finally {
    isLoadingMore.value = false;
  }
};

// 处理加载更多消息
const handleLoadMore = () => {
  currentPage.value++;
  loadMessages(currentPage.value);
};

// 处理发送消息
const handleSendMessage = async (content) => {
  if (!content || !content.trim()) return;

  try {
    await chatApi.sendMessage(content);
  } catch (error) {
    console.error("发送消息失败:", error);
  }
};

// 处理选择表情
const handleSelectEmoji = (emoji) => {
  if (typeof emoji === "string") {
    // 默认表情已经在 RoomChatInput 中处理了
    return;
  }

  // 处理表情包 - 发送 Markdown 格式的图片表情
  const markdownEmoji = `![图片表情](${emoji.cover})`;
  chatApi
    .sendMessage(markdownEmoji)
    .then(() => {
      // 重新加载消息列表
      messages.value = [];
      currentPage.value = 1;
      hasMoreMessages.value = true;
      loadMessages(1);
    })
    .catch((error) => {
      console.error("发送表情包消息失败:", error);
    });
};

// 处理选择图片
const handleSelectImage = () => {
  // TODO: 处理图片选择
  console.log("选择图片");
};

// 处理发送红包
const handleSendRedPacket = async (redPacketData) => {
  try {
    const { msg, money, count, type, gesture, recivers } = redPacketData;
    const redPacketContent = JSON.stringify({
      msg,
      money,
      // 猜拳红包固定 1 份，不可修改
      count: type === "rockPaperScissors" ? 1 : count,
      type,
      gesture,
      recivers: recivers || [],
    });

    const content = `[redpacket]${redPacketContent}[/redpacket]`;
    const res = await chatApi.sendMessage(content);
    const points = res?.data?.principalPoints;
    ElMessage.success(
      points != null
        ? `红包已发送，共扣除 ${points} 积分`
        : "红包已发送"
    );
  } catch (error) {
    console.error("发送红包失败:", error);
    ElMessage.error(error?.msg || error?.message || "发送红包失败");
  }
};

const handleAtUser = (userName) => {
  chatInputRef.value?.insertAtUser(userName);
};

// 处理+1按钮
const handleSendSameMessage = (content) => {
  if (!content) return;
  handleSendMessage(content);
};

// 贴 emoji：聊天室消息 reaction
const handleReactChatMessage = async ({ oId, value }) => {
  if (!oId || !value) return;
  try {
    const res = await chatApi.reactToChatMessage(oId, value);
    if (res.code === 0 && res.data) {
      const idx = messages.value.findIndex((m) => m.oId === oId);
      if (idx !== -1) {
        const old = messages.value[idx];
        messages.value[idx] = {
          ...old,
          reactionSummary: res.data.summary || old.reactionSummary || [],
          currentUserReaction: res.data.currentUserReaction ?? old.currentUserReaction ?? "",
        };
      }
    }
  } catch (e) {
    ElMessage.error(e?.message || "贴 emoji 失败");
  }
};

// 处理话题点击
const handleTopicClick = (formattedTopic) => {
  chatInputRef.value?.insertTopic(formattedTopic);
};

// 处理引用消息
const handleQuote = (message) => {
  chatInputRef.value?.setQuote(message);
};

// 处理添加表情
const handleAddEmoji = async (item) => {
  try {
    // 从消息内容中提取图片URL
    const match = item.content.match(/<img[^>]+src=["']([^"']+)["']/);
    if (!match || !match[1]) {
      ElMessage.warning("无法提取表情图片地址");
      return;
    }

    const imgSrc = match[1];
    const groupId = await emojiApi.getAllGroupId();
    if (!groupId) {
      ElMessage.error("未找到“全部”表情分组");
      return;
    }
    const addRes = await emojiApi.addUrlEmoji(groupId, imgSrc, { sort: 0 });
    if (addRes.code === 0) {
      ElMessage.success("添加表情成功");
    } else {
      ElMessage.error(addRes.msg || "添加表情失败");
    }
  } catch (error) {
    console.error("添加表情失败:", error);
    ElMessage.error("添加表情失败：" + (error.message || "未知错误"));
  }
};

// 处理黑名单过滤后的消息更新
const handleUpdateMessages = (filteredMessages) => {
  messages.value = filteredMessages;
};

// 定义账号切换处理函数
const handleAccountSwitch = async () => {
  // 清空消息列表
  messages.value = [];
  currentPage.value = 1;
  hasMoreMessages.value = true;
  // 清除聊天室缓存
  chatroomStore.clearCache();
  // 重新连接并加载消息
  await connectWebSocket();
  await loadMessages();
  // 重新获取侧边栏状态
  const userSettings = getUserSettings();
  showSidebar.value = !userSettings.defaultChatSidebarCollapsed;
};

// 监听黑名单更新事件
const handleBlacklistUpdated = (event) => {
  const { action, userName } = event.detail;

  if (action === "add") {
    // 添加黑名单：过滤当前消息列表，移除该用户的消息
    const blacklist = getCurrentBlacklist();
    const blacklistUserNames = blacklist.map((u) => u.userName);

    // 过滤掉黑名单用户的消息
    const filteredMessages = messages.value.filter((msg) => {
      if (!msg.userName) return true; // 系统消息保留
      return !blacklistUserNames.includes(msg.userName);
    });

    messages.value = filteredMessages;
  } else if (action === "remove") {
    // 移除黑名单：需要重新加载消息，因为可能有该用户的历史消息需要显示
    // 重新加载当前页的消息
    const currentMessages = messages.value;
    currentPage.value = 1;
    hasMoreMessages.value = true;
    loadMessages(1);
  }
};

// 获取关键提醒列表
const getBells = () => {
  const savedBells = utools.dbStorage.getItem("fishpi_bells") || [];
  return savedBells;
}
// 将徽章链接图片表情 fishpi.cn/gen 的 <img> 标签替换为 <a> 链接，避免被转义后显示标签文本
const replaceFishpiGenImgWithLink = (htmlstring) => {
  if (typeof htmlstring !== 'string') return htmlstring;

  // 检测字符串中是否存在目标链接
  if (!/https?:\/\/fishpi\.cn\/gen/i.test(htmlstring)) {
    return htmlstring;
  }

  return htmlstring.replace(/<img\b[^>]*>/gi, (imgTag) => {
    // 提取 img 的 src
    const srcMatch = imgTag.match(
      /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i
    );

    if (!srcMatch) return imgTag;

    const src = srcMatch[1] ?? srcMatch[2] ?? srcMatch[3] ?? '';

    // 只替换 fishpi.cn/gen 图片
    if (!/^https?:\/\/fishpi\.cn\/gen/i.test(src)) {
      return imgTag;
    }

    // 防止 src 中的双引号破坏 href 属性
    const href = src.replace(/"/g, '&quot;');

    return `<a href="${href}">徽章链接图片表情</a>`;
  });
}

onMounted(async () => {
  // 先确保从接口 / 本地缓存中加载 VIP 信息
  try {
    await vipStore.refresh(false); // 使用缓存（如果有效），避免频繁请求
  } catch (e) {
    console.warn("加载 VIP 信息失败：", e);
  }

  vipUserList.value = vipStore.vipProfile || [];

  // 初始化聊天室store
  chatroomStore.init();


  // 从缓存加载数据到本地ref
  onlineUsers.value = chatroomStore.cachedOnlineUsers;
  currentTopic.value = chatroomStore.cachedTopic;

  bells.value = getBells();

  // 从设置中获取侧边栏状态
  const userSettings = getUserSettings();
  showSidebar.value = !userSettings.defaultChatSidebarCollapsed;

  connectWebSocket();
  loadMessages();
  // 设置输入框焦点
  nextTick(() => {
    chatInputRef.value?.focus();
  });

  // 监听账号切换事件
  window.addEventListener("fishpi:account-switched", handleAccountSwitch);

  // 监听黑名单更新事件
  window.addEventListener("fishpi:blacklist-updated", handleBlacklistUpdated);
});

onUnmounted(() => {
  // 常驻聊天室通道保留，仅移除本页监听并退出在场状态
  wsManager.off("message", handleMessage, "chat-room");
  wsManager.setChatPresence(false);
  // 移除事件监听
  window.removeEventListener("fishpi:account-switched", handleAccountSwitch);
  window.removeEventListener(
    "fishpi:blacklist-updated",
    handleBlacklistUpdated
  );
});
</script>

<style scoped>
.chatroom-container {
  display: flex;
  height: 100vh;
  overflow: hidden;
  background-color: var(--background-color);
  position: relative;
}

.chat-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  transition: all 0.3s ease;
}

.chat-area.full-width {
  margin-right: 0;
}

.sidebar {
  width: 150px;
  background-color: var(--card-bg);
  border-left: 1px solid var(--border-color);
  transition: all 0.3s ease;
}

.sidebar-toggle {
  position: absolute;
  right: 150px;
  top: 50%;
  transform: translateY(-50%);
  width: 12px;
  height: 40px;
  background-color: var(--hover-bg);
  border: 1px solid var(--border-color);
  border-right: none;
  border-radius: 12px 0 0 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 10;
  transition: all 0.3s ease;
  opacity: 0;
  pointer-events: none;
}

.sidebar-toggle.sidebar-hidden {
  right: 0;
}

.sidebar-toggle:hover {
  background-color: var(--border-color);
}

.sidebar-toggle i {
  font-size: 12px;
  color: var(--sub-text-color);
}

/* 通知消息样式 */
.notification-message {
  text-align: center;
  color: var(--sub-text-color);
  font-size: 12px;
  margin: 8px auto;
  padding: 4px 0;
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
}

.notification-message .changer {
  color: var(--primary-color);
  font-weight: 500;
}

.notification-message .new-topic {
  color: var(--primary-color);
  font-weight: 500;
  font-style: italic;
}

.sidebar-toggle {
  opacity: 1;
  pointer-events: auto;
}
</style>