import { request } from './request'

/**
 * 将 v3 breezeMoon 条目映射为旧版 breezeMoonVO 形状
 */
function mapBreezemoon(b) {
  return {
    oId: b.id,
    breezemoonContent: b.contentHtml || b.content,
    breezemoonAuthorName: b.author?.userName,
    breezemoonAuthorThumbnailURL48: b.author?.userAvatarURL,
    breezemoonCity: ''
  }
}

/**
 * 获取清风明月（首页分页）
 * v3: GET /api/v3/breezemoons
 * 旧版返回顶层 breezemoons 数组，保留该形状供 Moon.vue 使用
 */
export async function getBreezemoons(page = 1, size = 20) {
  const res = await request.get('/api/v3/breezemoons', { p: page, size })
  return {
    ...res,
    breezemoons: (res.data?.list || []).map(mapBreezemoon)
  }
}

/**
 * 发布清风明月
 * v3: POST /api/v3/breezemoons  body { content }（1-512 字）
 */
export async function publishBreezemoon(content) {
  return request.post('/api/v3/breezemoons', { content })
}

/**
 * 获取某用户的清风明月
 * v3: GET /api/v3/users/{username}/breezemoons
 */
export async function getUserBreezemoons(username, page = 1, size = 20) {
  const res = await request.get(`/api/v3/users/${encodeURIComponent(username)}/breezemoons`, { p: page, size })
  return {
    ...res,
    breezemoons: (res.data?.list || []).map(mapBreezemoon)
  }
}

export const breezemoonApi = {
  getBreezemoons,
  publishBreezemoon,
  getUserBreezemoons
}