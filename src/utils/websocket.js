import { request } from "../api/request";
import { API_CONFIG } from "../api/config";
import { chatApi, mapChatMessage } from "../api/chat";
import { userApi } from "../api/user";

/**
 * WebSocket 连接管理（FishPi API v3 实时通道）
 *
 * v3 实时通道统一为 wss://fishpi.cn/api/v3/realtime，按频道一次性票据认证：
 * 1. POST 各频道票据接口取得 { ticket, path }（票据 60 秒内有效、一次性）
 * 2. 连接 path（URL 不带任何查询参数），收到 authentication.required 后
 *    发送 { type: "authenticate", ticket }，就绪后每 25 秒发 { type: "ping" }
 * 3. 聊天频道就绪后另发 { type: "chat.presence", active: true }
 * 4. 业务事件翻译为旧版帧（msg/revoke/chatReaction/barrager/...）后分发，
 *    消费者沿用旧版帧结构，无需感知 v3 事件差异
 *
 * 用法：
 *   wsManager.connect(url, { connectionId, channel, params })
 *   wsManager.on("message", handler, connectionId)
 * channel: chat | notifications | messages | article | breezemoons
 *（URL 含 /api/v3/realtime 且未显式给 channel 时按 chat 处理）
 *
 * 票据/断线语义（moyupi_v3_api.md）：无离线队列，断线期间事件丢失；
 * 建立、恢复连接后应主动读取 HTTP 状态；提示可能合并或重复，按事件 id 去重。
 * v3 通道意外关闭（home-channel / chat-room / home-messages）时先刷新登录
 * 状态（api/v3/auth/refresh）换新访问令牌，再取票重连。
 */

// WS 地址由票据响应的 path 拼接（不带查询参数，凭据只在 authenticate 帧提交）
const WS_ORIGIN = (() => {
  try {
    const origin = new URL(
      API_CONFIG.baseURL || "https://fishpi.cn",
      "https://fishpi.cn"
    ).origin;
    return origin.replace(/^http/, "ws");
  } catch (e) {
    return "wss://fishpi.cn";
  }
})();

// 频道 -> 一次性票据接口
const TICKET_ENDPOINTS = {
  chat: () => "/api/v3/chat/realtime-ticket",
  notifications: () => "/api/v3/realtime/tickets",
  messages: () => "/api/v3/me/messages/realtime-ticket",
  article: (params) =>
    `/api/v3/articles/${encodeURIComponent(
      String(params.articleId)
    )}/realtime-ticket`,
  breezemoons: () => "/api/v3/breezemoons/realtime-ticket",
};

// 会话 -> 最近一条消息 ID 快照（messages.changed 不带消息内容，增量比对合成旧版帧）
const pmSnapshots = new Map();

// 心跳时钟：窗口/标签页隐藏后浏览器会把 setInterval 降到约每分钟一次，
// 而服务端连续 60 秒未收到 ping 即断开，形成"断开-重取票-重同步"风暴
//（未读数反复查询、票据反复签发，最终被判定票据滥用报"实时连接凭据无效"）。
// 用 Worker 驱动节拍（Worker 定时器不受页面节流），并配合苏醒补偿，保证 25s 心跳不中断。
const heartbeatSubscribers = new Set();
const heartbeatWorker = (() => {
  try {
    const blob = new Blob(
      ["setInterval(function(){postMessage(1)},5000)"],
      { type: "application/javascript" }
    );
    const worker = new Worker(URL.createObjectURL(blob));
    worker.onmessage = () => heartbeatSubscribers.forEach((fn) => fn());
    return worker;
  } catch (e) {
    return null;
  }
})();
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) heartbeatSubscribers.forEach((fn) => fn());
  });
}

// ---------- v3 事件 -> 旧版帧翻译 ----------

// 事件缺消息快照时按消息 ID 补读
async function fetchMessageFrame(messageId) {
  try {
    return await chatApi.getMessageDetail(messageId);
  } catch (e) {
    console.warn("补读聊天消息失败:", e);
    return null;
  }
}

// 话题文本（话题变更后重读 GET /api/v3/chat/topic）
async function fetchTopicText() {
  try {
    const res = await chatApi.getTopic();
    return res.data?.text || "";
  } catch (e) {
    console.warn("读取话题失败:", e);
    return "";
  }
}

// 在线名单 + 话题 -> 旧版 online 帧（必须带 discussing，否则会清空话题显示）
async function buildOnlineFrame() {
  try {
    const [onlineRes, topic] = await Promise.all([
      chatApi.getOnlineUsers(),
      fetchTopicText(),
    ]);
    return {
      type: "online",
      users: onlineRes.data?.users || [],
      discussing: topic,
    };
  } catch (e) {
    console.warn("读取在线名单失败:", e);
    return null;
  }
}

// messages.changed 无消息内容：读取会话列表并与快照比对，
// 合成旧版私信帧（Home 的 newIdleChatMessage 与 PrivateChat 的消息帧）
async function buildPrivateMessageFrames(connectionId) {
  let list = [];
  try {
    list = await chatApi.getConversationSummaries();
  } catch (e) {
    console.warn("读取私信会话失败:", e);
    return [];
  }
  const snapshot = pmSnapshots.get(connectionId) || new Map();
  const isFirstSync = snapshot.size === 0;
  const frames = [];
  for (const c of list) {
    const peer = c.peer || {};
    const last = c.lastMessage || {};
    const key = String(c.peerId);
    const lastId = last.id != null ? String(last.id) : "";
    const prevId = snapshot.get(key);
    snapshot.set(key, lastId || prevId || "");
    // 首次同步只建立基线（页面挂载时已用 HTTP 加载现状），此后差异才是新消息
    if (isFirstSync || !lastId || lastId === prevId || last.fromMe) continue;
    const html = last.contentHtml || last.content || "";
    frames.push({
      command: "newIdleChatMessage",
      senderUserName: peer.userName,
      preview:
        last.preview || String(html).replace(/<[^>]+>/g, "").slice(0, 30),
      senderAvatar: peer.userAvatarURL || "",
    });
    frames.push({
      user_session: key,
      senderUserName: peer.userName,
      senderAvatar: peer.userAvatarURL || "",
      oId: last.id,
      content: html,
      markdown: last.content || "",
      time: last.sentAt,
    });
  }
  pmSnapshots.set(connectionId, snapshot);
  return frames;
}

/**
 * v3 实时事件 -> 旧版帧数组。
 * 协议要求忽略无法识别的提示类型。
 */
async function translateRealtimeFrame(channel, msg, connectionId) {
  const type = msg?.type || "";
  const data = msg?.data || {};

  if (channel === "chat") {
    switch (type) {
      case "chat.message.created": {
        const m = data.message
          ? mapChatMessage(data.message)
          : await fetchMessageFrame(data.messageId);
        return m ? [{ ...m, type: "msg" }] : [{ type: "syncRequired" }];
      }
      case "chat.message.updated": {
        const m = data.message
          ? mapChatMessage(data.message)
          : await fetchMessageFrame(data.messageId);
        return m ? [{ ...m, type: "messageUpdated" }] : [{ type: "syncRequired" }];
      }
      case "chat.message.deleted":
        return [{ type: "revoke", oId: data.messageId }];
      case "chat.message.reactions":
        if (data.reactionsUnavailable) return [];
        return [
          {
            type: "chatReaction",
            oId: data.messageId,
            summary: data.reactions?.summary || [],
            currentUserReaction: data.reactions?.currentUserReaction || "",
          },
        ];
      case "chat.topic_changed":
        return [
          {
            type: "discussChanged",
            whoChanged: "",
            newDiscuss: await fetchTopicText(),
          },
        ];
      case "chat.sync_required":
        return [{ type: "syncRequired" }];
      case "chat.barrager": {
        const a = data.author || {};
        return [
          {
            type: "barrager",
            barragerContent: data.content || "",
            barragerColor: data.color || "#FFFFFF",
            userName: a.userName,
            userNickname: a.userNickname || a.userName,
            userAvatarURL: a.userAvatarURL || "",
            userAvatarURL20: a.userAvatarURL || "",
            userAvatarURL48: a.userAvatarURL || "",
            userAvatarURL210: a.userAvatarURL || "",
          },
        ];
      }
      case "chat.red_packet.claimed":
        return [
          {
            type: "redPacketStatus",
            oId: data.packetId,
            whoGot: data.actor?.userName || "",
            whoGive: data.sender?.userName || "",
            got: data.got ?? 0,
            count: data.count ?? 0,
          },
        ];
      case "chat.presence.changed": {
        // 进出场提示（仅配置了提示或座驾的用户触发；text 为替换后的纯文本）
        const frames = [];
        if (data.text) frames.push({ type: "customMessage", message: data.text });
        const online = await buildOnlineFrame();
        if (online) frames.push(online);
        return frames;
      }
      default:
        return [];
    }
  }

  if (channel === "notifications") {
    return type === "notifications.changed"
      ? [{ command: "refreshNotification" }]
      : [];
  }

  if (channel === "messages") {
    if (type !== "messages.changed") return [];
    // 除合成帧外附带刷新指令：按文档用未读数接口读取当前状态
    const frames = await buildPrivateMessageFrames(connectionId);
    return [...frames, { command: "refreshPrivateUnread" }];
  }

  if (channel === "article") {
    return type === "article.changed"
      ? [{ type: "articleChanged", articleId: data.articleId }]
      : [];
  }

  if (channel === "breezemoons") {
    return type === "breezemoons.changed"
      ? [{ type: "breezemoonsChanged" }]
      : [];
  }

  return [];
}

class WebSocketManager {
  constructor() {
    this.connections = new Map(); // 存储多个连接
    this.eventHandlers = new Map();
    this.reconnectAttempts = new Map();
    // 重连指数退避：1s 起步、60s 封顶（+抖动），无限重试保持通道常驻；
    // 严禁固定短间隔反复取票连接——票据高频轮换会触发登录凭证失效
    this.reconnectDelay = 1000;
    this.maxReconnectDelay = 60000;
    this.refreshTimers = new Map(); // 授权到期前的主动换票定时器
    this.refreshing = new Set(); // 正在“换票重连”的连接
    this.chatPresenceActive = false; // 聊天室在场状态（仅打开聊天室页面时为 true）
    this.isConnecting = new Map();
    this.isManualClose = new Map();
    this.reconnectTimers = new Map();
    this.socketState = new WeakMap(); // ws 实例 -> 连接状态（票据/就绪，避免并发 socket 串用票据）
    this.preReadyFailures = new Map(); // 连续取票/认证失败计数（抬高退避下限，避免被拒期间高频换票）
    this.heartbeatStates = new Map(); // 心跳状态（Worker 节拍 + 唤醒补偿）
    // connectionId -> { channel, ticket, resolveConnect, seenEventIds }
    this.channelState = new Map();
  }

  /**
   * 连接到 WebSocket 服务器
   * @param {string} url WebSocket 服务器地址
   * @param {Object} options 连接选项（v3 频道：{ channel, params }）
   * @returns {Promise} 连接结果（v3 在认证就绪后 resolve）
   */
  async connect(url, options = {}) {
    const connectionId = options.connectionId || url; // 使用 connectionId 或 url 作为唯一标识

    if (this.isConnecting.get(connectionId)) {
      throw new Error("正在连接中...");
    }

    if (
      this.connections.has(connectionId) &&
      this.connections.get(connectionId).readyState === WebSocket.OPEN
    ) {
      return this.connections.get(connectionId);
    }

    this.isConnecting.set(connectionId, true);
    this.isManualClose.set(connectionId, false);

    // v3 实时通道：频道票据认证；否则旧版直连（apiKey 走查询串，兼容保留）
    const isV3 = !!options.channel || /\/api\/v3\/realtime/.test(url || "");
    const channel = options.channel || "chat";

    let websocketUrl = url;
    try {
      if (isV3) {
        const state = {
          channel,
          ticket: null,
          resolveConnect: null,
          authSent: false, // 同一连接只应答一次认证挑战（票据一次性）
          authed: false,
          seenEventIds: new Set(),
        };
        this.channelState.set(connectionId, state);
        const ticket = await this.fetchTicket(channel, options.params || {});
        state.ticket = ticket.ticket;
        websocketUrl = `${WS_ORIGIN}${ticket.path || "/api/v3/realtime"}`;
      } else {
        if (!url.includes("apiKey=")) {
          const apiKey = request.getApiKey();
          if (apiKey) {
            websocketUrl = `${url}${
              url.includes("?") ? "&" : "?"
            }apiKey=${apiKey}`;
          }
        }
        if (options.params) {
          Object.entries(options.params).forEach(([key, value]) => {
            if (!websocketUrl.includes(`${key}=`)) {
              websocketUrl = `${websocketUrl}${
                websocketUrl.includes("?") ? "&" : "?"
              }${key}=${value}`;
            }
          });
        }
      }
    } catch (error) {
      this.isConnecting.set(connectionId, false);
      this.channelState.delete(connectionId);
      // 取票失败（票据接口限流/暂不可用等）：按退避自动重试保持通道常驻；
      // 401 登录失效由 request 层清凭证并触发登出，不再反复取票
      if (
        isV3 &&
        error?.status !== 401 &&
        !this.isManualClose.get(connectionId)
      ) {
        this.preReadyFailures.set(
          connectionId,
          (this.preReadyFailures.get(connectionId) || 0) + 1
        );
        this.handleReconnect(url, options, connectionId);
      }
      throw error;
    }

    // 取票期间被手动关闭（如账号切换）：不再创建连接
    if (this.isManualClose.get(connectionId)) {
      this.channelState.delete(connectionId);
      this.isConnecting.set(connectionId, false);
      throw new Error(`连接已取消: ${connectionId}`);
    }

    return new Promise((resolve, reject) => {
      try {
        const ws = new WebSocket(websocketUrl);
        this.connections.set(connectionId, ws);
        const state = this.channelState.get(connectionId);
        if (isV3 && state) {
          state.resolveConnect = resolve;
          state.rejectConnect = reject;
          // 票据绑定到 socket 实例：即使新旧连接短暂并存，
          // 各自也只使用自己的票据应答，杜绝票据重放（服务端会拒绝并断开）
          this.socketState.set(ws, state);
        }

        ws.onopen = () => {
          console.log(`WebSocket 连接已建立: ${connectionId}`);
          this.isConnecting.set(connectionId, false);
          // 注意：退避计数在 ready（认证成功）时才清零，
          // 避免“连接建立但认证失败”的循环被误判为成功而无限快重试
          if (this.reconnectTimers.has(connectionId)) {
            clearTimeout(this.reconnectTimers.get(connectionId));
            this.reconnectTimers.delete(connectionId);
          }
          if (!isV3) resolve(ws);
        };

        ws.onclose = (event) => {
          console.log(`WebSocket 连接已关闭: ${connectionId}`, event);
          this.isConnecting.set(connectionId, false);
          this.stopHeartbeat(connectionId);
          if (isV3 && state && !state.authed && !this.isManualClose.get(connectionId)) {
            // 就绪前被关闭（票据被拒/认证失败）：累计失败次数抬高重试下限
            this.preReadyFailures.set(
              connectionId,
              (this.preReadyFailures.get(connectionId) || 0) + 1
            );
          }
          if (isV3 && state && state.resolveConnect) {
            // 认证就绪前被关闭（票据失效等）：让等待 connect 的调用方感知失败
            state.resolveConnect = null;
            state.rejectConnect = null;
            reject(new Error(`实时连接在就绪前关闭: ${connectionId}`));
          }
          // 只有在非手动关闭的情况下才进行重连（重连会重新取票）
          if (!this.isManualClose.get(connectionId)) {
            // 授权到期前的主动换票重连：立即取新票据，不计入退避
            const immediate = this.refreshing.has(connectionId);
            this.refreshing.delete(connectionId);
            // 意外关闭（home-channel / chat-room / home-messages 等 v3 常驻通道）：
            // 先重新获取登录状态换新访问令牌再重连；refreshLogin 单飞 + 冷却，
            // 多通道同时断开也只刷新一次，不会并发轮换刷新凭据
            if (isV3) userApi.refreshLogin().catch(() => {});
            this.handleReconnect(url, options, connectionId, immediate);
          }
        };

        ws.onerror = (error) => {
          console.error(`WebSocket 错误: ${connectionId}`, error);
          this.isConnecting.set(connectionId, false);
          reject(error);
        };

        ws.onmessage = (event) => {
          let data;
          try {
            data = JSON.parse(event.data);
          } catch (e) {
            console.error("消息解析错误:", e);
            return;
          }
          if (isV3) {
            this.handleRealtimeMessage(data, connectionId, ws);
          } else {
            this.handleMessage(data, connectionId);
          }
        };
      } catch (error) {
        this.isConnecting.set(connectionId, false);
        reject(error);
      }
    });
  }

  /**
   * 取一次性频道票据（每次连接/重连都重新签发）
   */
  async fetchTicket(channel, params) {
    const builder = TICKET_ENDPOINTS[channel];
    if (!builder) {
      throw new Error(`未知实时频道: ${channel}`);
    }
    // 票据失败由连接层退避自愈，不弹全局错误提示（401 仍走登出流程）
    const res = await request.post(builder(params), {}, {
      suppressGlobalError: true,
    });
    return res.data || {};
  }

  /**
   * 处理 v3 实时帧：认证握手、心跳与业务事件翻译分发
   */
  async handleRealtimeMessage(msg, connectionId, ws) {
    // 优先取绑定在本 socket 上的状态：并发 socket 各用自己的票据，防止串用/重放
    const state = this.socketState.get(ws) || this.channelState.get(connectionId);
    if (!state) return;
    const type = msg?.type || "";

    if (type === "authentication.required") {
      // 票据一次性、重复认证会被服务端关闭：同一连接只应答一次挑战
      if (state.authSent) {
        console.warn(`收到重复认证挑战，主动断开重连: ${connectionId}`);
        try {
          ws.close();
        } catch (e) {}
        return;
      }
      state.authSent = true;
      ws.send(JSON.stringify({ type: "authenticate", ticket: state.ticket }));
      return;
    }

    if (type === "ready") {
      state.authed = true;
      if (state.resolveConnect) {
        const resolve = state.resolveConnect;
        state.resolveConnect = null;
        state.rejectConnect = null;
        resolve(ws);
      }
      // 认证成功：清零退避与连续失败计数
      this.reconnectAttempts.set(connectionId, 0);
      this.preReadyFailures.delete(connectionId);
      // 连接授权到期服务端会关闭，且刷新令牌不会延长已建立连接：到期前主动换票重连
      this.scheduleAuthRefresh(connectionId, ws, msg?.data?.expiresAt);
      // 心跳：25 秒一次（连续 60 秒未发送会被服务端关闭）
      this.startHeartbeat(connectionId, ws);
      // 建立/恢复连接后主动读取 HTTP 状态
      this.syncOnReady(connectionId, ws, state.channel);
      return;
    }

    if (type === "pong") return;

    // 事件去重：仅对可标识事件（消息类带 id/revision）；
    // changed 等无 id 提示不做幂等去重——重复触发只是多做一次幂等的 HTTP 重读，
    // 而若按 "type::" 空键去重会把第二条及以后的变更提示全部丢掉（角标不再更新）
    const data = msg?.data || {};
    const eventId = data.id ?? data.messageId ?? "";
    if (eventId) {
      const dedupeKey = `${type}:${eventId}:${data.revision ?? ""}`;
      if (state.seenEventIds.has(dedupeKey)) return;
      state.seenEventIds.add(dedupeKey);
      if (state.seenEventIds.size > 500) {
        state.seenEventIds.delete(state.seenEventIds.values().next().value);
      }
    }

    // 聊天室帧无人监听（未打开聊天室）时不做补读：页面打开会重新加载现状，空闲保持连接即可
    if (state.channel === "chat" && !this.hasMessageHandlers(connectionId)) {
      return;
    }

    try {
      const frames = await translateRealtimeFrame(
        state.channel,
        msg,
        connectionId
      );
      for (const frame of frames) {
        this.handleMessage(frame, connectionId);
      }
    } catch (error) {
      console.error("实时事件处理失败:", error);
    }
  }

  /**
   * 连接就绪后的初始状态同步
   */
  async syncOnReady(connectionId, ws, channel) {
    // 首次 ready 和重连 ready 后都主动读取 HTTP 状态（v3 协议约定）
    try {
      if (channel === "chat") {
        // 在场状态跟随聊天室页面；重连后按当前状态重发
        ws.send(
          JSON.stringify({
            type: "chat.presence",
            active: !!this.chatPresenceActive,
          })
        );
        if (this.hasMessageHandlers(connectionId)) {
          await this.syncChatState(connectionId);
        }
      } else if (channel === "messages") {
        // 断线期间的差异合成旧版帧补发，并按文档用未读数接口读取当前状态
        const frames = await buildPrivateMessageFrames(connectionId);
        for (const frame of frames) {
          this.handleMessage(frame, connectionId);
        }
        this.handleMessage({ command: "refreshPrivateUnread" }, connectionId);
      } else if (channel === "notifications") {
        this.handleMessage(
          { command: "refreshNotificationCount" },
          connectionId
        );
      }
    } catch (error) {
      console.warn("实时通道初始同步失败:", error);
    }
  }

  /**
   * 主动同步聊天室现状（在线名单+话题）：进入聊天室时调用；
   * 常驻连接复用时不会触发 ready 同步，页面打开需主动重载现状
   */
  async syncChatState(connectionId) {
    const online = await buildOnlineFrame();
    if (online) this.handleMessage(online, connectionId);
  }

  startHeartbeat(connectionId, ws) {
    this.stopHeartbeat(connectionId);
    const state = { ws, lastPingAt: 0, tick: null, timer: null };
    const tick = () => {
      if (this.heartbeatStates.get(connectionId) !== state) return;
      if (ws.readyState !== WebSocket.OPEN) return;
      // 节流唤醒后立即补偿：宁可多发也不能出现 60s 空窗被服务端断开
      if (Date.now() - state.lastPingAt >= 25000) {
        state.lastPingAt = Date.now();
        try {
          ws.send(JSON.stringify({ type: "ping" }));
        } catch (e) {}
      }
    };
    state.tick = tick;
    this.heartbeatStates.set(connectionId, state);
    heartbeatSubscribers.add(tick);
    // Worker 不可用时退回普通定时器（仍受页面节流，仅兜底）
    if (!heartbeatWorker) {
      state.timer = setInterval(tick, 5000);
    }
    tick();
  }

  stopHeartbeat(connectionId) {
    const state = this.heartbeatStates.get(connectionId);
    if (state) {
      if (state.tick) heartbeatSubscribers.delete(state.tick);
      if (state.timer) clearInterval(state.timer);
      this.heartbeatStates.delete(connectionId);
    }
  }

  /**
   * 处理重连逻辑：指数退避 + 抖动，无限重试保持通道常驻（手动关闭除外）。
   * 严禁固定短间隔反复取票连接——票据高频轮换会导致登录凭证被判定异常而失效。
   * @param {string} url WebSocket 服务器地址
   * @param {Object} options 连接选项
   * @param {string} connectionId 连接标识
   * @param {boolean} immediate 是否为授权到期前的主动换票（立即重连、不计退避）
   */
  handleReconnect(url, options, connectionId, immediate = false) {
    if (this.isManualClose.get(connectionId)) {
      return;
    }

    // v3 频道（票据认证）重连前需刷新登录状态换新访问令牌
    const isV3 = !!options.channel || /\/api\/v3\/realtime/.test(url || "");

    const attempts = this.reconnectAttempts.get(connectionId) || 0;
    if (!immediate) {
      this.reconnectAttempts.set(connectionId, attempts + 1);
    }

    // 连续取票/认证失败时抬高重试下限：服务端拒绝期间严禁高频换票
    //（高频签发票据会被判定票据滥用，最终报"实时连接凭据无效"）
    const fails = this.preReadyFailures.get(connectionId) || 0;
    const floor = fails >= 6 ? 60000 : fails >= 3 ? 15000 : 0;

    const base = immediate
      ? 500
      : Math.max(
          floor,
          Math.min(
            this.reconnectDelay * Math.pow(2, attempts),
            this.maxReconnectDelay
          )
        );
    // 加 0~30% 抖动，避免多通道同时重连
    const delay = base + Math.floor(Math.random() * base * 0.3);
    console.log(
      `安排重连 ${connectionId} (第 ${attempts + 1} 次，${Math.round(
        delay / 1000
      )}s 后)...`
    );

    if (this.reconnectTimers.has(connectionId)) {
      clearTimeout(this.reconnectTimers.get(connectionId));
    }

    const timer = setTimeout(async () => {
      // 重连取票前确保换用新登录凭证：关闭时触发的刷新仍在进行则等它完成，
      // 刚刷新过则命中冷却直接复用新令牌
      if (isV3) {
        try {
          await userApi.refreshLogin();
        } catch (e) {}
      }
      if (this.isManualClose.get(connectionId)) return;
      // v3 连接在 connect 内重新取票
      this.connect(url, options).catch((error) => {
        console.error(`重连失败: ${connectionId}`, error);
        // 登录凭证失效（401）不再反复取票，由全局登出流程接管
        if (error?.status === 401) {
          console.warn(`登录凭证失效，停止实时重连: ${connectionId}`);
          return;
        }
        // 取票/连接失败继续按退避重试；已有重连计划时不重复安排
        if (
          !this.isManualClose.get(connectionId) &&
          !this.reconnectTimers.has(connectionId)
        ) {
          this.handleReconnect(url, options, connectionId);
        }
      });
    }, delay);

    this.reconnectTimers.set(connectionId, timer);
  }

  /**
   * 订阅聊天室在场状态（聊天室页面进入/离开时调用；重连 ready 后按此状态重发）
   */
  setChatPresence(active) {
    this.chatPresenceActive = !!active;
    for (const [id, state] of this.channelState.entries()) {
      if (state.channel !== "chat") continue;
      const ws = this.connections.get(id);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: "chat.presence",
            active: this.chatPresenceActive,
          })
        );
      }
    }
  }

  /**
   * 授权到期前主动换票重连（连接授权到期服务端会关闭；刷新令牌不会延长已建立连接）
   */
  scheduleAuthRefresh(connectionId, ws, expiresAt) {
    this.clearAuthRefresh(connectionId);
    let ts = Number(expiresAt);
    if (Number.isFinite(ts) && ts > 0) {
      if (ts > 1e10) {
        // 毫秒时间戳
      } else if (ts > 1e8) {
        ts *= 1000; // 秒级时间戳
      } else {
        ts = Date.now() + ts * 1000; // 有效期时长（秒）
      }
    }
    if (!Number.isFinite(ts) || ts <= Date.now()) return;
    // 到期前 30 秒换票（至少留 5 秒），对用户表现为无缝换票不掉线
    const delay = Math.max(5000, ts - Date.now() - 30000);
    const timer = setTimeout(async () => {
      this.refreshTimers.delete(connectionId);
      if (this.isManualClose.get(connectionId)) return;
      // 实时授权即将到期：先刷新登录状态换新访问令牌并替换旧令牌，
      // 再取新票据重建连接（刷新访问令牌不会延长已有连接，需重新取票连接）
      console.log(`实时授权即将到期，刷新登录态并换票重连: ${connectionId}`);
      try {
        await userApi.refreshLogin();
      } catch (e) {}
      if (this.isManualClose.get(connectionId)) return;
      if (ws.readyState === WebSocket.CLOSED) return; // 已断线，重连流程已启动
      this.refreshing.add(connectionId);
      try {
        ws.close();
      } catch (e) {
        this.refreshing.delete(connectionId);
      }
    }, delay);
    this.refreshTimers.set(connectionId, timer);
  }

  clearAuthRefresh(connectionId) {
    const timer = this.refreshTimers.get(connectionId);
    if (timer) {
      clearTimeout(timer);
      this.refreshTimers.delete(connectionId);
    }
    this.refreshing.delete(connectionId);
  }

  /**
   * 发送消息
   * @param {Object} data 要发送的数据
   * @param {string} connectionId 连接标识
   */
  send(data, connectionId) {
    const ws = this.connections.get(connectionId);
    if (ws && ws.readyState === WebSocket.OPEN) {
      console.log(`发送消息到 ${connectionId}:`, data);
      ws.send(data);
    } else {
      console.error(`WebSocket 未连接: ${connectionId}`);
    }
  }

  /**
   * 关闭连接
   * @param {string} connectionId 连接标识
   */
  close(connectionId) {
    if (connectionId) {
      // 关闭指定连接
      this.isManualClose.set(connectionId, true);
      this.stopHeartbeat(connectionId);
      this.clearAuthRefresh(connectionId);
      this.preReadyFailures.delete(connectionId);
      if (this.reconnectTimers.has(connectionId)) {
        clearTimeout(this.reconnectTimers.get(connectionId));
        this.reconnectTimers.delete(connectionId);
      }
      const ws = this.connections.get(connectionId);
      if (ws) {
        ws.close();
        this.connections.delete(connectionId);
      }
      this.channelState.delete(connectionId);
    } else {
      // 关闭所有连接
      this.connections.forEach((ws, id) => {
        this.isManualClose.set(id, true);
        this.stopHeartbeat(id);
        this.clearAuthRefresh(id);
        this.preReadyFailures.delete(id);
        if (this.reconnectTimers.has(id)) {
          clearTimeout(this.reconnectTimers.get(id));
          this.reconnectTimers.delete(id);
        }
        ws.close();
      });
      this.connections.clear();
      this.channelState.clear();
    }
  }

  /**
   * 是否存在消息处理器（用于无人监听时跳过补读）
   */
  hasMessageHandlers(connectionId) {
    const scoped = this.eventHandlers.get(`message:${connectionId}`);
    const global = this.eventHandlers.get("message");
    return (
      (!!scoped && scoped.size > 0) || (!!global && global.size > 0)
    );
  }

  /**
   * 注册事件处理器
   * @param {string} event 事件名称
   * @param {Function} handler 处理函数
   * @param {string} connectionId 连接标识
   */
  on(event, handler, connectionId) {
    const key = connectionId ? `${event}:${connectionId}` : event;
    if (!this.eventHandlers.has(key)) {
      this.eventHandlers.set(key, new Set());
    }
    this.eventHandlers.get(key).add(handler);
  }

  /**
   * 移除事件处理器
   * @param {string} event 事件名称
   * @param {Function} handler 处理函数
   * @param {string} connectionId 连接标识
   */
  off(event, handler, connectionId) {
    const key = connectionId ? `${event}:${connectionId}` : event;
    if (this.eventHandlers.has(key)) {
      this.eventHandlers.get(key).delete(handler);
    }
  }

  /**
   * 处理接收到的消息
   * @param {Object} data 接收到的数据
   * @param {string} connectionId 连接标识
   */
  handleMessage(data, connectionId) {
    // 触发特定连接的消息事件
    const specificKey = `message:${connectionId}`;
    if (this.eventHandlers.has(specificKey)) {
      this.eventHandlers.get(specificKey).forEach((handler) => {
        try {
          handler(data);
        } catch (error) {
          console.error(`处理消息时出错:`, error);
        }
      });
    }

    // 触发全局消息事件
    if (this.eventHandlers.has("message")) {
      this.eventHandlers.get("message").forEach((handler) => {
        try {
          handler(data);
        } catch (error) {
          console.error(`处理消息时出错:`, error);
        }
      });
    }
  }
}

// 创建单例实例
const wsManager = new WebSocketManager();

export default wsManager;