/**
 * 聊天与私信 API（v3 适配层）
 *
 * API 规则见 moyupi_v3_api.md：
 * - 聊天室消息：GET /api/v3/chat/messages（升序游标分页：before/after + nextBefore/nextAfter），
 *   发送 POST /api/v3/chat/messages（纯 Markdown，不支持红包/音乐/天气等包装指令）
 * - 红包：POST /api/v3/chat/red-packets（专属红包 recipientIds 传用户 ID；
 *   心跳/猜拳必须 riskAccepted=true；猜拳发送者必传 gesture）
 * - 私信：会话列表 GET /api/v3/me/conversations（peerId 唯一定位会话），
 *   消息读写在 /api/v3/me/conversations/{peerId}/messages，已读 POST .../read
 * - 表情回应：PUT/DELETE /api/v3/chat/messages/{targetId}/reactions
 * - 所有写操作需要 Idempotency-Key（request 层自动注入）
 *
 * 旧版代码期待 chat-room/* 与 chat/* 的返回结构（消息 content 为
 * HTML 或卡片 JSON 字符串、openRedPacket 返回 {who, info, money, type} 等），
 * 这里在 API 层转换为旧版形状，视图组件无需感知 v3 结构差异。
 */
import { request } from "./request";
import { userApi } from "./user";

/** 生成幂等键（confirmation_required 确认重试时必须沿用同一个） */
function newIdempotencyKey() {
  return `fishpi-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * 写操作确认重试：v3 扣积分等敏感接口可能返回 409 confirmation_required，
 * 需保留同一个 Idempotency-Key 与请求体原样重发一次。
 */
async function withConfirm(fn) {
  const key = newIdempotencyKey();
  try {
    return await fn(key);
  } catch (e) {
    if (e && e.code === "confirmation_required") {
      return fn(key);
    }
    throw e;
  }
}

/** 颜色 → #RRGGBB（v3 弹幕只接受该格式；rgba/十六进制可转换，无法解析返回 undefined） */
function toHexColor(color) {
  const value = String(color || "").trim();
  const hex = value.match(/^#([0-9a-fA-F]{6})$/);
  if (hex) return `#${hex[1].toUpperCase()}`;
  const rgba = value.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgba) {
    return `#${[rgba[1], rgba[2], rgba[3]]
      .map((n) =>
        Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, "0")
      )
      .join("")
      .toUpperCase()}`;
  }
  return undefined;
}

// 分页游标缓存：聊天室 key = `chat:${page}`，私信 key = `${peerId}:${page}`
const chatPageCursors = new Map();
const pmPageCursors = new Map();
// userName -> 用户 ID（v3 私信会话以 peerId 定位）
const peerIdCache = new Map();
// 本人资料缓存（私信消息需要合成自己的昵称/头像）
let myProfileCache = null;

async function getMyProfile() {
  if (!myProfileCache) {
    const res = await request.get("/api/v3/me");
    myProfileCache = res.data || {};
  }
  return myProfileCache;
}

// 用户名 -> 用户 ID（v3 专属红包 recipientIds / 私信会话均使用 ID）
async function resolvePeerId(userName) {
  if (peerIdCache.has(userName)) return peerIdCache.get(userName);
  const res = await userApi.getUsernameSuggestions(userName);
  const list = res.data || [];
  const hit = list.find((u) => u.userName === userName) || list[0];
  const id = hit?.id;
  if (id == null) throw new Error(`未找到用户 ${userName}`);
  peerIdCache.set(userName, id);
  return id;
}

// 聊天室消息 v3 -> 旧版形状
// 旧版卡片消息的 content 是 JSON 字符串（msgType: redPacket/music/weather），
// 这里用 v3 的 card 结构合成同形状 JSON，保持 MessageList 既有解析逻辑可用。
export function mapChatMessage(item) {
  const author = item.author || {};
  const reactions = item.reactions || {};
  const base = {
    // 除基础字段外，item 的其余参数（petStatus / tail / appearance / medals / card
    // 等对象参数及后续新增字段）原样带入，同名时以下方映射值为准
    ...item,
    oId: item.id,
    time: item.createdAt,
    userOId: author.id,
    userName: author.userName,
    userNickname: author.userNickname,
    userAvatarURL: author.userAvatarURL,
    userAvatarURL48: author.userAvatarURL,
    client: item.client || "",
    md: item.content || "",
    originalContent: item.content || "",
    reactionSummary: reactions.summary || [],
    currentUserReaction: reactions.currentUserReaction || "",
    type: item.type,
  };

  switch (item.type) {
    case "redPacket": {
      // v3 卡片字段直接平铺在 card 上（doc「card 中直接使用相应类型的字段」），
      // 兼容旧的 card.redPacket 嵌套形状
      const card = item.card?.redPacket || item.card || {};
      return {
        ...base,
        content: JSON.stringify({
          msgType: "redPacket",
          msg: card.message || "",
          money: card.money ?? 0,
          count: card.count ?? 0,
          got: card.got ?? 0,
          type: card.type || "unknown",
          gesture: 0,
          recivers: [],
        }),
      };
    }
    case "weather": {
      const card = item.card?.weather || item.card || {};
      // 旧版 UI 解析日期为 "M/DD"（date.split("/")[1] + "日"），
      // v3 的 date 可能是 "2026-10-18,2026-10-19"，转成旧格式
      const date = String(card.date || "")
        .split(",")
        .map((d) => {
          const m = d.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
          return m ? `${Number(m[2])}/${m[3]}` : d.trim();
        })
        .join(",");
      return {
        ...base,
        content: JSON.stringify({
          msgType: "weather",
          date,
          weatherCode: card.weatherCode ?? "",
          max: card.max ?? "",
          min: card.min ?? "",
          t: card.t ?? "",
          st: card.st ?? "",
        }),
      };
    }
    case "music": {
      const card = item.card?.music || item.card || {};
      return {
        ...base,
        content: JSON.stringify({
          msgType: "music",
          title: card.title || "",
          source: card.source || "",
          coverURL: card.coverURL || "",
          from: card.from || "",
        }),
      };
    }
    case "unavailable":
      // 不可用消息正文为空，消息保留上下文位置
      return { ...base, content: "" };
    default:
      return { ...base, content: item.contentHtml || item.content || "" };
  }
}

// 私信消息 v3 -> 旧版形状（v3 消息不带用户资料，用会话 peer 与本人资料合成）
function mapPrivateMessage(m, peer, me) {
  return {
    oId: m.id,
    time: m.sentAt ? new Date(String(m.sentAt).replace(" ", "T")).getTime() : Date.now(),
    content: m.contentHtml || m.content || "",
    markdown: m.content || "",
    senderUserName: m.fromMe ? me.userName : peer.userName,
    senderAvatar: m.fromMe ? me.userAvatarURL : peer.userAvatarURL,
    isSelf: !!m.fromMe,
    available: m.available,
  };
}

// 表情回应开关：v3 的 PUT 只是设置/替换、同值重复返回 changed:false，
// 而旧版是开关语义（再点一次取消），这里用 changed:false 探测并删除
async function toggleChatReaction(messageId, value) {
  const basePath = `/api/v3/chat/messages/${encodeURIComponent(messageId)}/reactions`;
  const res = await request.put(basePath, { value });
  if (res.data?.changed === false) {
    await request.delete(basePath);
    return request.get(basePath);
  }
  return res;
}

export const chatApi = {
  /**
   * 聊天室实时通道地址
   * v3 实时通道统一为 /api/v3/realtime（票据认证流程见 utils/websocket）
   */
  getChatNode() {
    return Promise.resolve({ code: 0, msg: "", data: "wss://fishpi.cn/api/v3/realtime" });
  },

  /**
   * 获取聊天室历史消息（旧版：page 从 1 开始，返回新→旧数组，消费者会反转展示）
   * v3 为升序游标分页，这里用 nextBefore 串联页码游标后反转为新→旧
   */
  async getChatMessages(page = 1) {
    const params = { size: 20 };
    if (page <= 1) {
      chatPageCursors.clear();
    } else {
      const cursor = chatPageCursors.get(page);
      if (!cursor) return { code: 0, msg: "", data: [] };
      params.before = cursor;
    }
    const res = await request.get("/api/v3/chat/messages", params);
    const list = res.data?.list ?? [];
    if (res.data?.nextBefore) chatPageCursors.set(page + 1, res.data.nextBefore);
    return { ...res, data: list.map(mapChatMessage).reverse() };
  },

  /** 聊天室玩家游园状态（v3: GET /api/v3/chat/game-status?userIds=...） */
  async getGameStatus(userIds) {
    const ids = Array.isArray(userIds) ? userIds : [userIds];
    const userIdsParam = ids
      .map((id) => String(id || "").trim())
      .filter(Boolean)
      .join(",");
    if (!userIdsParam) {
      throw new Error("缺少用户编号");
    }
    return request.get("/api/v3/chat/game-status", {
      userIds: userIdsParam,
    });
  },

  /** 发送聊天室消息（拦截旧版业务包装：[redpacket]/[barrager]/[setdiscuss] → v3 专用接口） */
  async sendMessage(content) {
    const match = typeof content === "string" && content.match(/^\[(redpacket|barrager|setdiscuss)\]([\s\S]*?)\[\/\1\]$/);
    if (match) {
      const kind = match[1];
      const raw = match[2];
      let payload = {};
      try {
        payload = JSON.parse(raw) || {};
      } catch (e) {
        payload = {};
      }
      if (kind === "barrager") {
        return this.sendBarrager(Object.keys(payload).length ? payload : { content: raw });
      }
      if (kind === "setdiscuss") {
        return this.setTopic(raw);
      }
      return this.sendRedPacket(payload);
    }
    return withConfirm((key) =>
      request.post(
        "/api/v3/chat/messages",
        {
          content,
          client: import.meta.env.VITE_CLIENT,
        },
        { headers: { "Idempotency-Key": key } }
      )
    );
  },

  /** 发送红包：{msg,money,count,type,gesture,recivers} -> v3 POST /chat/red-packets */
  async sendRedPacket({ msg, money, count, type, gesture, recivers }) {
    const rpType = type || "random";
    const body = {
      type: rpType,
      money: Math.trunc(Number(money) || 0),
    };
    // 金额规则：猜拳 256-10240，其余 32-10240
    const moneyMin = rpType === "rockPaperScissors" ? 256 : 32;
    if (body.money < moneyMin || body.money > 10240) {
      throw new Error(`红包积分须在 ${moneyMin} - 10240 之间`);
    }
    if (msg) body.message = String(msg);

    if (rpType === "specify") {
      // 专属红包：recivers 为用户名列表 -> 用户 ID；不传 count
      // 自己发的专属红包自己不能抢：接收者必须剔除发送者本人
      const rawNames = Array.isArray(recivers) ? recivers : [];
      const myName = userApi.getCurrentUserName();
      const names = rawNames.filter((n) => n && n !== myName);
      if (!names.length) {
        throw new Error(
          rawNames.length
            ? "专属红包不能发给自己，请选择其他接收者"
            : "专属红包请选择接收者"
        );
      }
      const ids = [];
      for (const name of names) {
        const id = await resolvePeerId(name);
        if (id != null) ids.push(String(id));
      }
      if (!ids.length || ids.length > 100) {
        throw new Error("专属红包接收者须为 1 - 100 人");
      }
      body.recipientIds = ids;
    } else if (rpType === "rockPaperScissors") {
      // 猜拳红包固定 1 份（count 可不传或传 1），不可修改
      body.count = 1;
    } else {
      // random/average 1-100，heartbeat 5-100
      const n = Math.trunc(Number(count) || 0);
      const countMin = rpType === "heartbeat" ? 5 : 1;
      if (n < countMin || n > 100) {
        throw new Error(`红包个数须在 ${countMin} - 100 之间`);
      }
      body.count = n;
    }

    if (rpType === "heartbeat" || rpType === "rockPaperScissors") {
      // 心跳/猜拳可能扣除积分，v3 强制 riskAccepted（界面弹窗明确告知风险后提交）
      body.riskAccepted = true;
    }
    if (rpType === "rockPaperScissors") {
      const g = Number(gesture);
      if (g !== 0 && g !== 1 && g !== 2) throw new Error("请选择猜拳出拳");
      body.gesture = g;
    }
    return withConfirm((key) =>
      request.post("/api/v3/chat/red-packets", body, {
        headers: { "Idempotency-Key": key },
      })
    );
  },

  /**
   * 发送即时弹幕（旧版 [barrager] 包装：{color, content}）。
   * content 为 1-32 字纯文本（自动去 HTML）；color 转 #RRGGBB（可省略）。
   * 扣积分可能返回 confirmation_required（自动同键重试）或 insufficient_points。
   */
  async sendBarrager({ color, content }) {
    const body = {
      content: String(content || "")
        .replace(/<[^>]*>/g, "")
        .trim()
        .slice(0, 32),
    };
    const hex = toHexColor(color);
    if (hex) body.color = hex;
    return withConfirm((key) =>
      request.post("/api/v3/chat/barrager", body, {
        headers: { "Idempotency-Key": key },
      })
    );
  },

  /** 修改聊天室话题（旧版 [setdiscuss] 包装；消耗 16 积分，text ≤ 64 字） */
  async setTopic(text) {
    return request.put("/api/v3/chat/topic", { text: String(text || "").trim() });
  },

  /** 查询聊天室话题 */
  async getTopic() {
    const res = await request.get("/api/v3/chat/topic");
    return { ...res, data: res.data || { text: "" } };
  },

  /** 读取单条聊天消息（实时事件缺快照时补读） */
  async getMessageDetail(messageId) {
    const res = await request.get(
      `/api/v3/chat/messages/${encodeURIComponent(String(messageId))}`
    );
    return res.data ? mapChatMessage(res.data) : null;
  },

  /** 会话列表原始摘要（含 lastMessage，实时层增量比对用） */
  async getConversationSummaries() {
    const res = await request.get("/api/v3/me/conversations", {
      p: 1,
      size: 50,
    });
    return res.data?.list || [];
  },

  /** 用户名 → 用户 ID */
  resolvePeerId(userName) {
    return resolvePeerId(userName);
  },

  /** 撤回消息（红包不可撤回，v3 返回 message_not_removable） */
  revokeMessage(oId) {
    return request.delete(`/api/v3/chat/messages/${encodeURIComponent(oId)}`);
  },

  /** 消息表情回应（旧版为开关语义） */
  async reactToChatMessage(oId, value) {
    return toggleChatReaction(oId, value);
  },

  /**
   * 打开/领取红包
   * 旧版 /chat-room/red-packet/open 一次完成查看+领取，v3 拆为
   * GET 红包详情 + POST 领取，这里合成旧版返回 {who, info, money, type}
   *
   * @param {string} oId 红包 ID
   * @param {object|number} opts 兼容旧签名 openRedPacket(oId, gesture)；
   *   opts.claim=false 仅查看不领取（猜拳选卡点击仅查看，需显式出拳领取）；
   *   opts.gesture 猜拳出拳 0石头/1剪刀/2布
   * 领取失败不阻断详情展示，经 claimError 返回由界面提示。
   * 自己发出的猜拳/专属红包自己不能领取：一律降级为仅查看，
   * 返回 selfUnclaimable 标记供界面提示。
   */
  async openRedPacket(oId, opts = {}) {
    const optsObj = typeof opts === "number" ? { gesture: opts } : opts || {};
    const gesture = optsObj.gesture;
    let claim = optsObj.claim === undefined ? true : optsObj.claim;
    const id = encodeURIComponent(oId);
    let detailRes = await request.get(`/api/v3/chat/red-packets/${id}`);
    let detail = detailRes.data || {};

    // 自己发的猜拳/专属红包自己不能抢（猜拳服务端亦拒绝发送者领取）
    const myName = userApi.getCurrentUserName();
    const selfUnclaimable =
      !!myName &&
      detail.sender?.userName === myName &&
      (detail.type === "rockPaperScissors" || detail.type === "specify");
    if (selfUnclaimable) claim = false;

    const toLegacy = () => ({
      code: 0,
      msg: "",
      who: (detail.claims || []).map((c) => ({
        userId: c.user?.id,
        avatar: c.user?.userAvatarURL,
        userName: c.user?.userName,
        time: c.claimedAt,
        userMoney: c.amount,
        gesture: c.gesture,
        outcome: c.outcome,
        senderRefundPoints: c.senderRefundPoints,
      })),
      info: {
        msg: detail.message || "",
        userName: detail.sender?.userName || "",
        userAvatarURL: detail.sender?.userAvatarURL || "",
        userAvatarURL48: detail.sender?.userAvatarURL || "",
        // 发送者出拳仅本人或结算后可见，不可见时保持 null 由界面显示“未公开”
        gesture: detail.senderGesture ?? null,
        count: detail.count ?? 0,
        got: detail.got ?? 0,
      },
      money: detail.money ?? 0,
      type: detail.type || "unknown",
    });

    let claimError = null;
    let claimed = false;
    if (claim && !detail.legacy && !detail.currentUserClaim) {
      const body = {};
      if (detail.type === "heartbeat") {
        body.riskAccepted = true;
      } else if (detail.type === "rockPaperScissors") {
        body.riskAccepted = true;
        body.gesture = gesture != null ? Number(gesture) : 0;
      }
      try {
        await request.post(`/api/v3/chat/red-packets/${id}/claims`, body);
        claimed = true;
        const refreshed = await request.get(`/api/v3/chat/red-packets/${id}`);
        if (refreshed.data) detail = refreshed.data;
      } catch (e) {
        // 领完/已领取/发送者自领等 409、非专属接收人 403、余额不足：
        // 仅记录错误，详情照常展示（重复领取返回原结果时 currentUserClaim 已存在）
        claimError = {
          code: e?.code,
          msg:
            e?.msg ||
            e?.message ||
            (e?.code === "insufficient_points"
              ? "积分不足，无法领取"
              : "领取失败"),
        };
      }
    }
    return { ...toLegacy(), claimError, claimed, selfUnclaimable };
  },

  /** 默认表情 */
  getDefaultEmotions() {
    return userApi.getDefaultEmotions();
  },

  /** 聊天室在线用户（v3 为分页列表，合成旧版头像字段） */
  async getOnlineUsers(params = {}) {
    const res = await request.get("/api/v3/chat/online-users", {
      p: params.p || 1,
      size: params.size || 50,
    });
    const list = res.data?.list ?? [];
    return {
      ...res,
      data: {
        users: list.map((u) => ({
          id: u.id,
          userName: u.userName,
          userNickname: u.userName,
          userAvatarURL: u.userAvatarURL,
          userAvatarURL20: u.userAvatarURL,
          userAvatarURL48: u.userAvatarURL,
          userAvatarURL210: u.userAvatarURL,
        })),
      },
    };
  },

  // ==================== 私信 ====================

  /** 私信会话列表（旧版：sender/receiver 为会话双方，user_session 为会话键） */
  async getPrivateMessages() {
    const res = await request.get("/api/v3/me/conversations", { p: 1, size: 50 });
    const me = await getMyProfile();
    const list = (res.data?.list ?? []).map((c) => {
      const peer = c.peer || {};
      if (peer.userName) peerIdCache.set(peer.userName, c.peerId);
      const last = c.lastMessage || {};
      return {
        user_session: String(c.peerId),
        peerId: String(c.peerId),
        senderUserName: last.fromMe ? me.userName : peer.userName,
        receiverUserName: last.fromMe ? peer.userName : me.userName,
        // 旧版 UI 取“对方”的头像：sender/receiver 头像都填对方
        senderAvatar: peer.userAvatarURL || "",
        receiverAvatar: peer.userAvatarURL || "",
        receiverOnlineFlag: false,
        preview: last.preview || "",
        time: last.sentAt || "",
        unreadCount: c.unreadCount || 0,
        hasUnread: (c.unreadCount || 0) > 0,
      };
    });
    return { ...res, data: list };
  },

  /** 未读私信（v3 只有按会话的 unreadCount，这里展开为旧版消息条目数组） */
  async getUnreadMessages() {
    const res = await request.get("/api/v3/me/conversations", { p: 1, size: 50 });
    const data = [];
    for (const c of res.data?.list ?? []) {
      if (c.peer?.userName) peerIdCache.set(c.peer.userName, c.peerId);
      for (let i = 0; i < (c.unreadCount || 0); i++) {
        data.push({ user_session: String(c.peerId) });
      }
    }
    return { code: 0, msg: "", data };
  },

  /** 私信未读数（v3: GET /api/v3/me/messages/unread-count → {count}） */
  async getUnreadMessageCount() {
    return request.get("/api/v3/me/messages/unread-count");
  },

  /** 标记会话已读（旧版传用户名，v3 用 peerId 定位） */
  async markAsRead(fromUser) {
    const peerId = await resolvePeerId(fromUser);
    return request.post(`/api/v3/me/conversations/${encodeURIComponent(peerId)}/read`, {});
  },

  /** 私信消息明细（旧版：page 从 1 开始，返回新→旧数组） */
  async getPrivateMessageDetail(toUser, page = 1, pageSize = 20) {
    const peerId = await resolvePeerId(toUser);
    const size = pageSize || 20;
    const key = `${peerId}:${page}`;
    const params = { size };
    if (page <= 1) {
      for (const k of [...pmPageCursors.keys()]) {
        if (k.startsWith(`${peerId}:`)) pmPageCursors.delete(k);
      }
    } else {
      const cursor = pmPageCursors.get(key);
      if (!cursor) return { code: 0, msg: "", data: [] };
      params.before = cursor;
    }
    const res = await request.get(
      `/api/v3/me/conversations/${encodeURIComponent(peerId)}/messages`,
      params
    );
    const list = res.data?.list ?? [];
    if (res.data?.nextBefore) pmPageCursors.set(`${peerId}:${page + 1}`, res.data.nextBefore);
    const me = await getMyProfile();
    const peer = res.data?.peer || {};
    return { ...res, data: list.map((m) => mapPrivateMessage(m, peer, me)).reverse() };
  },

  /** 发送私信（旧版按用户名，v3 以 peerId 定位会话） */
  async sendPrivateMessage(userName, content) {
    const peerId = await resolvePeerId(userName);
    return request.post(`/api/v3/me/conversations/${encodeURIComponent(peerId)}/messages`, {
      content,
    });
  },
};