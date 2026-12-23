export function paintsById  (id) {
    return window.ParkingConstant.paints.filter(el => el.id === id)[0] ?? null
}

/**
 * 按「车型 + 车漆 id(+名称)」定位常量里的车漆条目。
 * 注意：paint id 会跨车型重复（如 berry、glacier），仅按 id 查找会拿错配色，
 * 因此优先用 paintShop 目录里的 name 精确匹配；paint 为空表示原厂车漆，
 * 按车型 id + 无样式识别。
 * @param {{car?: string, paint?: string, name?: string}} info
 */
export function paintInfo({ car, paint, name } = {}) {
    const paints = window.ParkingConstant?.paints ?? []
    if (!paint) {
        return paints.find(el => el.id === car && !el.style) ?? null
    }
    if (name) {
        const hit = paints.find(el => el.id === paint && el.name === name)
        if (hit) return hit
    }
    return paints.find(el => el.id === paint) ?? null
}

export function noteById (id) {
    return window.ParkingConstant.notes.filter(el => el.id === id)[0] ?? null
}
