import { request } from './request'

/**
 * 表情管理 v3 适配。
 * v3 模型：分组 { id, name, sort, type(0 自定义, 1 全部) }
 *         成员 { id(成员ID), emojiId(全局图片ID), name, sort, url }
 * 删除接口按"成员ID"寻址，因此 getGroupEmojis 的条目只暴露 id（成员ID），
 * 使 EmojiPicker 的 `it.emojiId || it.id` 解析到成员ID，removeEmoji 得以正确寻址。
 */

let allGroupIdCache = null

/**
 * 获取表情分组列表（分页）
 * v3: GET /api/v3/me/settings/emoji-groups?p=&size=
 * 响应 data.pagination 含 p/size/total/pageCount；
 * data 保持数组（兼容旧调用方），分页信息经 pagination 字段返回。
 */
export async function getGroups(p = 1, size = 50) {
  const res = await request.get(
    `/api/v3/me/settings/emoji-groups?p=${p}&size=${size}`
  )
  return {
    ...res,
    data: (res.data?.list || []).map((g) => ({
      id: g.id,
      oId: g.id,
      groupId: g.id,
      name: g.name,
      sort: g.sort,
      type: g.type
    })),
    pagination: res.data?.pagination || { p, size, total: 0, pageCount: 0 }
  }
}

/**
 * 获取分组内表情列表（分页）
 * v3: GET /api/v3/me/settings/emoji-groups/{groupId}/emojis?p=&size=&order=
 * p 当前页、size 每页数量（最大50）、order=newest 倒序（最新上传/收藏在前）。
 * 响应 data.pagination 含 p/size/total/pageCount，经 pagination 字段返回。
 * 条目仅暴露 { id(成员ID), url, name, sort }。
 */
export async function getGroupEmojis(
  groupId,
  { p = 1, size = 50, order = 'newest' } = {}
) {
  const res = await request.get(
    `/api/v3/me/settings/emoji-groups/${encodeURIComponent(String(groupId))}/emojis` +
      `?p=${p}&size=${size}&order=${encodeURIComponent(order)}`
  )
  const list = res.data?.list || []
  return {
    ...res,
    data: list.map((e) => ({
      id: e.id,
      url: e.url,
      name: e.name,
      sort: e.sort
    })),
    pagination: res.data?.pagination || {
      p,
      size,
      total: list.length,
      pageCount: list.length < size ? p : p + 1
    }
  }
}

/**
 * 通过图片 URL 上传表情（自动登记到"全部"分组）
 * v3: POST /api/v3/me/settings/emojis  body { url }
 */
export async function uploadUrl(url) {
  return request.post('/api/v3/me/settings/emojis', { url })
}

/**
 * 添加网络表情到指定分组（自定义分组会自动同步到"全部"）
 * v3: POST /api/v3/me/settings/emoji-groups/{groupId}/emojis  body { url, sort, name? }
 * 重复添加同一 URL 会返回原成员而不报错
 */
export async function addUrlEmoji(groupId, url, options = {}) {
  const body = {
    url,
    sort: options.sort ?? 0
  }
  if (options.name) body.name = options.name
  return request.post(
    `/api/v3/me/settings/emoji-groups/${encodeURIComponent(String(groupId))}/emojis`,
    body
  )
}

/**
 * 从分组中删除表情（emojiId 为成员ID）
 * v3: DELETE /api/v3/me/settings/emoji-groups/{groupId}/emojis/{itemId}
 */
export async function removeEmoji(groupId, emojiId) {
  return request.delete(
    `/api/v3/me/settings/emoji-groups/${encodeURIComponent(String(groupId))}/emojis/${encodeURIComponent(String(emojiId))}`
  )
}

/**
 * 获取"全部"分组 ID（用于上传/收藏表情）。
 * 优先按 type===1 识别，回退到名称"全部"；结果缓存。
 */
export async function getAllGroupId(force = false) {
  if (allGroupIdCache !== null && !force) return allGroupIdCache
  const res = await getGroups()
  const groups = res.data || []
  const all = groups.find((g) => g.type === 1) || groups.find((g) => g.name === '全部') || groups[0]
  allGroupIdCache = all ? all.id : null
  return allGroupIdCache
}

export const emojiApi = {
  getGroups,
  getGroupEmojis,
  uploadUrl,
  addUrlEmoji,
  removeEmoji,
  getAllGroupId
}