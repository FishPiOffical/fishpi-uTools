import { request } from './request'

export async function getGamesInfo(gameName) {
  const res = await request.get('/api/v3/me/'+gameName)
  return {
    ...res,
    message: res.msg,
    data: res.data
  }
}

export async function getParkingAction(action,body) {
  return request.post(`/api/v3/me/parking/${action}`,body)
}


export const gamesApi = {
  getGamesInfo,
  getParkingAction
}