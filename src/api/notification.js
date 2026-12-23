import { request } from './request'

/** 从通知描述文本提取积分变化（"积分 +5" → 5，" -3" → -3），无匹配返回 0 */
function parsePointDelta(description) {
  const text = String(description || '').replace(/<[^>]+>/g, '')
  const m = text.match(/([+-])\s*(\d+(?:\.\d+)?)/)
  return m ? (m[1] === '-' ? -1 : 1) * parseFloat(m[2]) : 0
}

/** v3 文章摘要 tags 为逗号分隔字符串，也兼容数组；映射为 [{oId, title, tagTitle, tagIconPath}]（组件读 tagTitle/tagIconPath） */
function mapTags(tags) {
  const list = Array.isArray(tags) ? tags : String(tags || '').split(',')
  return list
    .map((t) => {
      const title = (typeof t === 'string' ? t.trim() : (t?.title ?? t?.tagTitle ?? '')).trim()
      return {
        oId: (typeof t === 'string' ? title : t?.tagId ?? t?.oId) || title,
        title,
        tagTitle: title,
        tagIconPath: (typeof t === 'string' ? '' : t?.tagIconPath) || ''
      }
    })
    .filter((t) => t.tagTitle)
}

/**
 * 将 v3 通知条目映射为旧版通知形状。
 * v3: { id, type(数字), category, title, hasRead, createdAt(ms), description,
 *       descriptionHtml, url, contentAvailable, article?, comment?, actor? }
 */
function mapNotification(n) {
  const base = {
    id: n.id,
    dataId: n.id,
    oId: n.id,
    dataType: n.type ?? 0,
    hasRead: n.hasRead,
    isRead: n.hasRead,
    createTime: n.createdAt,
    description: n.descriptionHtml || n.description,
    title: n.title,
    url: n.url,
    article: n.article,
    deleted: n.contentAvailable === false
  }
  const actor = n.actor || {}
  const article = n.article || {}
  const comment = n.comment || {}
  switch (n.category) {
    case 'point':
      return { ...base, point: parsePointDelta(n.description) }
    case 'commented':
    case 'reply':
      return {
        ...base,
        commentAuthorName: comment.author?.userName || actor.userName,
        commentAuthorThumbnailURL: comment.author?.userAvatarURL || actor.userAvatarURL,
        commentCreateTime: comment.createdAt || n.createdAt,
        commentSharpURL: n.url || comment.permalink,
        commentContent: comment.contentHtml || comment.content,
        commentArticleType: article.type ?? 0,
        commentArticleTitle: article.title,
        commentArticlePerfect: article.perfect ? 1 : 0
      }
    case 'at':
      return {
        ...base,
        // 聊天室 @（type 38）可能省略 actor / comment，正文保留在 descriptionHtml
        userName: actor.userName || comment.author?.userName || '某人',
        userAvatarURL: actor.userAvatarURL || comment.author?.userAvatarURL,
        thumbnailURL: actor.userAvatarURL || comment.author?.userAvatarURL,
        content: comment.contentHtml || comment.content || n.descriptionHtml || n.description
      }
    case 'following':
      return {
        ...base,
        authorName: actor.userName,
        thumbnailURL: actor.userAvatarURL,
        articleTitle: article.title,
        articleTagObjs: mapTags(article.tags),
        articleCommentCount: article.commentCount ?? 0,
        articlePerfect: article.perfect ? 1 : 0
      }
    default:
      return base
  }
}

/**
 * 获取通知列表（兼容两种调用形式）：
 *  - getNotifications({ p, size, type })   ← Notifications.vue
 *  - getNotifications(page, pageSize)      ← stores/notification.js
 * v3: GET /api/v3/me/notifications（status 默认只看未读，须传 "all"）
 */
export async function getNotifications(paramsOrPage = 1, pageSize = 20) {
  const params = typeof paramsOrPage === 'object' && paramsOrPage !== null
    ? paramsOrPage
    : { p: paramsOrPage, size: pageSize }
  const res = await request.get('/api/v3/me/notifications', {
    type: params.type || 'all',
    status: 'all',
    p: params.p || params.page || 1,
    size: params.size || params.pageSize || 20
  })
  return {
    ...res,
    data: (res.data?.list || []).map(mapNotification)
  }
}

/**
 * 获取未读通知数
 * v3: GET /api/v3/me/notifications/unread-count
 * 返回顶层 unread* 字段供 stores/notification.js 与 Notifications.vue 使用
 */
export async function getUnreadCount() {
  const res = await request.get('/api/v3/me/notifications/unread-count')
  const c = res.data?.categories || {}
  return {
    ...res,
    unreadNotificationCnt: res.data?.total || 0,
    unreadCommentedNotificationCnt: c.commented || 0,
    unreadReplyNotificationCnt: c.reply || 0,
    unreadAtNotificationCnt: c.at || 0,
    unreadFollowingNotificationCnt: c.following || 0,
    unreadNewFollowerNotificationCnt: 0,
    unreadPointNotificationCnt: c.point || 0,
    unreadBroadcastNotificationCnt: c.broadcast || 0,
    unreadSysAnnounceNotificationCnt: c['sys-announce'] || 0
  }
}

/**
 * 将全部通知标记为已读
 * v3: POST /api/v3/me/notifications/read  body { type? }（缺省全部类型）
 */
export async function markAllAsRead() {
  return request.post('/api/v3/me/notifications/read', {})
}

/**
 * 将指定类型通知标记为已读
 * v3: POST /api/v3/me/notifications/read  body { type }
 */
export async function markTypeAsRead(type) {
  return request.post('/api/v3/me/notifications/read', { type })
}

/**
 * 将单条通知标记为已读
 * v3: POST /api/v3/me/notifications/{id}/read
 */
export async function markAsRead(notificationId) {
  return request.post(`/api/v3/me/notifications/${encodeURIComponent(String(notificationId))}/read`, {})
}

export const notificationApi = {
  getNotifications,
  getUnreadCount,
  markAllAsRead,
  markTypeAsRead,
  markAsRead
}