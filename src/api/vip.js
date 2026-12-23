import { request } from './request'

/** 将 v3 会员等级映射为旧版 vipLevelVO 形状 */
function mapLevel(l) {
  const duration = String(l.durationType || '').toLowerCase()
  return {
    id: l.id,
    oId: String(l.id),
    lvCode: l.code,
    lvName: l.name,
    price: l.price,
    durationType: l.durationType,
    durationValue: l.durationValue,
    // Vip.vue 会对 benefits 做 JSON.parse，需序列化为字符串
    benefits: JSON.stringify(l.benefits || {})
  }
}

/**
 * 获取会员等级列表
 * v3: GET /api/v3/membership/levels
 */
export async function getVipList() {
  const res = await request.get('/api/v3/membership/levels')
  return {
    ...res,
    message: res.msg,
    data: (res.data?.list || []).map(mapLevel)
  }
}

/**
 * 购买会员
 * v3: POST /api/v3/me/membership  body { levelId }
 */
export async function buyVip({ oId }) {
  return request.post('/api/v3/me/membership', { levelId: String(oId) })
}

/**
 * 获取用户会员信息（v3 仅支持查询当前登录用户）
 * 返回旧版 userMemberVO 形状：state !== 0 表示拥有会员
 */
export async function getVipUserInfo() {
  const res = await request.get('/api/v3/me/membership')
  return {
    ...res,
    data: {
      state: res.data?.active ? 1 : 0,
      lvCode: res.data?.levelCode || '',
      expiresAt: res.data?.expiresAt,
      configJson: JSON.stringify(res.data?.config || {})
    }
  }
}

/**
 * 获取vip用户昵称样式列表（已过滤过期用户）
 * 旧版: GET /api/memberships/configs -> [{ userId, configJson }]
 * v3: GET /api/v3/membership/styles -> { list: [{ userId, configJson }] }
 * MessageList 以数组形式查找 userId 对应的 configJson（JSON 字符串或 null）
 */
export async function getVipUser() {
  const res = await request.get('/api/v3/membership/styles')
  return {
    ...res,
    message: res.msg,
    data: res.data?.list || []
  }
}

/**
 * 更新会员配置
 * v3: PUT /api/v3/me/membership/config  body { bold?, underline?, color? }
 * 仅接受这三个字段（未知字段会被 v3 拒绝），调用方可能传 JSON 字符串，需解析并过滤
 */
export async function upVipUserConfig(params) {
  let cfg = params
  if (typeof params === 'string') {
    try {
      cfg = JSON.parse(params)
    } catch (e) {
      cfg = {}
    }
  }
  const source = cfg?.configJson && typeof cfg.configJson === 'object' ? cfg.configJson : (cfg || {})
  const body = {}
  if (source.bold !== undefined) body.bold = !!source.bold
  if (source.underline !== undefined) body.underline = !!source.underline
  if (source.color !== undefined && source.color !== null) body.color = String(source.color)
  return request.put('/api/v3/me/membership/config', body)
}

export const vipApi = {
  getVipList,
  buyVip,
  getVipUserInfo,
  getVipUser,
  upVipUserConfig
}