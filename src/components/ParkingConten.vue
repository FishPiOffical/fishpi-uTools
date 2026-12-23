<template>
    <div>
        <div v-if="gameInfo?.owned?.length > 0">
            <section class="game-info-parking">
                <article v-if="currentCar">
                    <header class="bay-heading">
                        <h2>我的车辆</h2>
                        <div class="bay-controls">
                            <button type="button" @click="handleChgCarStyle(currentCarId)">换车漆</button>
                            <span class="bay-status">{{ !currentCar.otherName ? "已回库" : "已出发" }}</span>
                        </div>
                    </header>
                    <div class="bay-body">
                        <div class="bay-art">
                            <picture class="parking-car-image">
                                <img :src="currentCar.url" alt="" width="136" height="112">
                            </picture>
                        </div>
                        <div class="bay-info">
                            <h3>{{ currentCar.name }}</h3>
                            <div v-if="currentCar.otherName">
                                <p>停在 {{ currentCar.otherName }} 的车位</p>
                                <p>预计收入 <strong>{{ currentCar.earned }}</strong> 游园币</p>
                                <div class="trip-details" v-if="currentCar.passengerSpecies !== null">
                                    <span class="passenger trip-mount">
                                        <img :src="petInfoById(currentCar.passengerSpecies).url" width="32" height="32"
                                            alt="">
                                        副驾 · {{ petInfoById(currentCar.passengerSpecies).name }}
                                    </span>
                                </div>
                                <p v-if="currentCar.note !== ''">便签 · {{ parkingConstant.notes[currentCar.note] }}</p>
                                <div class="trip-actions">
                                    <button @click="submit('collect', { sessionId: currentCar.id })">收车结算</button>
                                </div>
                            </div>
                            <div v-else>
                                <p>选个车位，就能出发。</p>
                            </div>
                        </div>
                    </div>
                </article>
                <article>
                    <header class="bay-heading">
                        <h2>我的车位</h2>
                        <div class="bay-controls">
                            <span class="bay-status"> {{ curentOccupant ? "有车停放" : "空闲" }}</span>
                        </div>
                    </header>
                    <div class="bay-body">
                        <div class="bay-art" :class="curentOccupant ? '' : 'vacant'">
                            <picture class="parking-car-image" v-if="curentOccupant !== null">
                                <img :src="curentOccupant.url" alt="" width="136" height="112">
                            </picture>
                            <span v-else>P</span>
                        </div>
                        <div class="bay-info">
                            <div v-if="curentOccupant !== null">
                                <h3>{{ curentOccupant.carname }}</h3>
                                <p>车主 · {{ curentOccupant.otherName }}</p>
                                <p>预计车主收入 <strong>{{ curentOccupant.earned }}</strong> 游园币</p>
                                <div class="trip-details" v-if="curentOccupant.passengerSpecies !== null">
                                    <span class="passenger trip-mount">
                                        <img :src="petInfoById(curentOccupant.passengerSpecies).url" width="32"
                                            height="32" alt="">
                                        副驾 · {{ petInfoById(curentOccupant.passengerSpecies).name }}
                                    </span>
                                </div>
                                <p v-if="curentOccupant.note !== 'null'">便签 · {{
                                    parkingConstant.notes[curentOccupant.note] }}</p>
                                <p v-if="curentOccupant.pardoned">已放行，计费期满后可清位。</p>
                                <div class="trip-actions" v-if="!curentOccupant.pardoned">
                                    <button @click="submit('pardon', { sessionId: curentOccupant.id })">放你一马</button>
                                    <button @click="submit('ticket', { sessionId: curentOccupant.id })">贴条清位</button>
                                </div>
                                <div class="trip-actions" v-else>
                                    <button @click="submit('ticket', { sessionId: curentOccupant.id })">贴条清位</button>
                                </div>
                            </div>
                            <div v-else>
                                <h3>车位空闲</h3>
                                <p>鱼友停车后，可以贴条或放行。</p>
                            </div>
                        </div>
                    </div>
                </article>
            </section>
        </div>
        <div style="padding: 20px">
            <el-tabs v-model="activeName" class="demo-tabs">
                <el-tab-pane label="最近结算" name="recent">
                    <section class="spaces history" v-if="props.gameInfo?.recent?.length > 0">
                        <h2>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
                                stroke-linecap="round" stroke-linejoin="round">
                                <path d="M3 11a9 9 0 1 1 2.6 7.3M3 5v6h6m3-4v5l3 2"></path>
                            </svg>最近结算
                        </h2>
                        <ol class="settlements">
                            <li v-for="item in props.gameInfo?.recent">
                                <span>
                                    <b>{{ carInfoById(item.car).name }}</b>
                                    <small>{{ item.ending == 'collect' ? '主动收车' : '你有一张贴条' }}</small>
                                </span>
                                <strong>+{{ item.paid }} 游园币</strong>
                            </li>
                        </ol>
                    </section>
                    <section class="spaces " v-else>暂无结算记录</section>
                </el-tab-pane>
                <el-tab-pane label="邻居的空车位" name="spaces">
                    <section class="spaces" v-if="props.gameInfo?.recent?.length > 0">
                        <div class="space-head">
                            <h2><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
                                    stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-6-3-2 4-4 2 2-4 4-2Z"></path>
                                </svg>邻居的空车位</h2>
                            <div class="filters">
                                <button :aria-pressed="spaceScope === 'all'"
                                    @click="changeSpaceScope('all')">全部</button>
                                <button :aria-pressed="spaceScope === 'following'"
                                    @click="changeSpaceScope('following')">我关注的</button>
                            </div>
                        </div>
                        <div class="trip-options">
                            <label>选择车辆
                                <select v-model="selectedCar">
                                    <option v-for="item in props.gameInfo.owned" :value="item">{{ carInfoById(item).name
                                        }}</option>
                                </select>
                            </label>
                            <label>随车便签
                                <select v-model="selectedNote">
                                    <option value="">不留便签</option>
                                    <option value="hello">来串个门</option>
                                    <option value="thanks">谢谢你的车位</option>
                                    <option value="coffee">请你喝杯咖啡</option>
                                </select>
                            </label>
                            <label class="passenger-choice">
                                <input type="checkbox" v-model="checked">
                                <img :src="petInfoById(gameInfo?.availablePet?.speciesId).url" width="28" height="28"
                                    alt=""> 带{{ petInfoById(gameInfo?.availablePet?.speciesId).name }}坐副驾
                            </label>
                        </div>
                        <ul class="neighbors" v-if="props.gameInfo?.spaces?.length > 0">
                            <li v-for="item in props.gameInfo?.spaces">
                                <span class="neighbor-name">
                                    <i>P</i>{{ item.name }}
                                </span>
                                <button
                                    @click="submit('park', { car: selectedCar, hostId: item.id, note: selectedNote, petId })">停在这里</button>
                            </li>
                        </ul>
                        <div v-else>关注的鱼友暂时没有空车位。</div>
                        <button v-if="gameInfo?.next !== ''" @click="changeSpaceScope('next')">下一批车位</button>
                    </section>
                    <section class="spaces" v-else>暂无记录</section>
                </el-tab-pane>
                <el-tab-pane label="车行" name="matalog">
                    <section class="showroom">
                        <h2>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
                                stroke-linecap="round" stroke-linejoin="round">
                                <path
                                    d="M4 9v12h16V9M3 9l2-6h14l2 6M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9 21v-7h6v7">
                                </path>
                            </svg>
                            {{ gameInfo?.owned?.length > 0 ? '游园车行' : '免费选一辆初始车' }}
                        </h2>
                        <p class="muted">按实际停放时间计费，每次最多 8 小时。收车或被贴条时，收益进入车主钱包。</p>
                        <div class="cars">
                            <article v-for="car in featuredCars" :key="car.id">
                                <picture class="parking-car-image">
                                    <img :src="car.url" :alt="car.name" width="320" height="188" loading="lazy" />
                                </picture>
                                <div class="details">
                                    <h3>{{ car.name }}</h3>
                                    <dl class="rates">
                                        <div>
                                            <dt>每小时</dt>
                                            <dd>{{ car.rate }} 币</dd>
                                        </div>
                                        <div>
                                            <dt>单次最多</dt>
                                            <dd>{{ car.rate * 8 }} 币</dd>
                                        </div>
                                    </dl>
                                    <div class="car-actions">
                                        <button v-if="gameInfo?.owned?.length === 0"
                                            @click="submit('starter', { car: car.id })">{{ actionBtnText }}</button>
                                        <button v-else-if="gameInfo?.owned?.indexOf(car.id) !== -1"
                                            style="background: #999;box-shadow: none;">已拥有</button>
                                        <button
                                            v-else-if="gameInfo?.owned?.indexOf(car.id) == -1 && gameInfo?.coins < car.price"
                                            style="background: #e9e9e9;box-shadow: none;"
                                            @click="submit('buy', { car: car.id, expectedPrice: car.price })">{{
                                                car.price }}币
                                            {{
                                                actionBtnText }}</button>
                                        <button v-else
                                            @click="submit('buy', { car: car.id, expectedPrice: car.price })">{{
                                                car.price }}币 {{ actionBtnText }}</button>
                                        <button type="button" @click="handleChgCarStyle(car.id)">{{
                                            gameInfo?.owned?.indexOf(car.id) !== -1 ? '车库喷漆' : '免费试色'
                                        }}</button>
                                    </div>
                                </div>
                            </article>
                        </div>
                    </section>
                </el-tab-pane>
            </el-tabs>
        </div>
        <CarStyleDialog :visible="showCarStyleDialog" :carId="editingCar" :carStyles="carStyles"
            :currentPaint="editingCarPaint" :ownedPaints="editingCarOwnedPaints" :balance="balance"
            :trialMode="editingCarTrial" @close="showCarStyleDialog = false" @save="handleCarStyleSave" />
    </div>
</template>

<script setup>
import { defineProps, computed, defineEmits, ref, watch } from "vue";
import { ElMessage, ElMessageBox } from 'element-plus'
import CarStyleDialog from "./CarStyleDialog.vue";
import { paintInfo } from "../utils/parkingConInfo";


// 触发事件给父组件
const emit = defineEmits(['actionSubmit', 'scopeChange']);

// 邻居空车位筛选：all=全部，following=我关注的
const spaceScope = ref('all')

const changeSpaceScope = (scope) => {
    if (scope !== 'next') {
        spaceScope.value = scope;
        emit('scopeChange', scope);
    } else {
        emit('scopeChange', scope);
    }
}

const showCarStyleDialog = ref(false);


const carStyles = ref([])

const selectedCar = ref('')

const selectedNote = ref('')

const activeName = ref('recent')

const petId = ref('')

const checked = ref(false)

// 正在试色/喷漆的车型 id
const editingCar = ref('')

// 某车型当前装备的车漆 id（空串为原厂）
const equippedPaintOf = (carid) => {
    return props.gameInfo?.paintShop?.equipped?.find(el => el.car === carid)?.paint ?? ''
}

// 该车当前装备的车漆 id（空串为原厂）
const editingCarPaint = computed(() => equippedPaintOf(editingCar.value))

// 该车已解锁的车漆 id 列表
const editingCarOwnedPaints = computed(() => {
    return (props.gameInfo?.paintShop?.owned ?? [])
        .filter(el => el.car === editingCar.value)
        .map(el => el.paint)
})

// 未拥有该车 → 仅免费试色，不可喷漆
const editingCarTrial = computed(() => {
    return !(props.gameInfo?.owned ?? []).includes(editingCar.value)
})

const balance = computed(() => {
    return props.gameInfo?.coins
})

const parkingConstant = window.ParkingConstant;


watch(checked, (val) => {
    if (val) {
        petId.value = props.gameInfo?.availablePet?.id
    } else {
        petId.value = ''
    }
})

// 父组件传入的游戏信息
const props = defineProps({
    gameInfo: {
        type: Object,
        default() {
            return {
                availablePet: {},
                catalog: [],
                coins: 0,
                driving: {},
                next: null,
                occupant: {},
                owned: [],
                paintShop: {},
                recent: [],
                serverNow: 0,
                spaces: [],
            }
        }
    }
});

// 车漆预览图：paint id 跨车型可能重复，先用 paintShop 目录反查车漆名称再定位
const paintUrlFor = (car, paint) => {
    if (!paint) {
        return window.ParkingConstant.carsUrl.find(el => el.id === car)?.url ?? '';
    }
    const name = props.gameInfo?.paintShop?.catalog?.find(el => el.car === car && el.paint === paint)?.name ?? '';
    return paintInfo({ car, paint, name })?.url ?? '';
}

// 当前展示的车辆 id：出车中为出车车辆，否则与「选择车辆」selectedCar 联动（默认拥有的第一辆）
const currentCarId = computed(() => {
    const driving = props.gameInfo?.driving;
    if (driving && driving.car) {
        return driving.car;
    }
    const owned = props.gameInfo?.owned ?? [];
    if (selectedCar.value && owned.includes(selectedCar.value)) {
        return selectedCar.value;
    }
    return owned[0] ?? '';
})

// 当前车辆
const currentCar = computed(() => {
    const driving = props.gameInfo?.driving;
    // 如果有正在出发的车辆（driving 为空串/null 均视为未出车），则显示该车辆
    if (driving && driving.car) {
        return {
            ...driving,
            url: paintUrlFor(driving.car, driving.paint),
            name: props.gameInfo?.catalog?.filter(el => el.id === driving.car)[0]?.name ?? '',
        };
    }
    // 如果没有正在出发的车辆，则显示「选择车辆」选中的车（默认第一辆）及其当前装备的车漆
    const carid = currentCarId.value;
    if (carid) {
        const carInfo = props.gameInfo?.catalog?.find(el => el.id === carid) ?? null;
        if (carInfo) {
            const paint = equippedPaintOf(carid);
            return {
                ...carInfo,
                car: carid,
                paint,
                url: paintUrlFor(carid, paint),
            };
        }
    }
    return null;
});

// 当前占有者
const curentOccupant = computed(() => {
    let occupant = null;
    if (props.gameInfo?.occupant !== null) {
        occupant = props.gameInfo?.occupant;
        occupant.url = paintUrlFor(props.gameInfo?.occupant?.car, props.gameInfo?.occupant?.paint);
        occupant.carname = props.gameInfo?.catalog?.filter(el => el.id === props.gameInfo?.occupant?.car)[0]?.name ?? '';
        return occupant;
    } else {
        return null;
    }
});

// 「选择车辆」默认选中拥有的第一辆，并与拥有的车辆保持联动
watch(() => props.gameInfo?.owned, (owned) => {
    if (!owned?.length) {
        selectedCar.value = '';
        return;
    }
    if (!owned.includes(selectedCar.value)) {
        selectedCar.value = owned[0];
    }
}, { immediate: true })

// 展厅车辆，并补上图片地址
const featuredCars = computed(() => {
    const urlMap = Object.fromEntries(window.ParkingConstant.carsUrl.map(c => [c.id, c.url]));
    if (props.gameInfo?.owned?.length > 0) {
        return (props.gameInfo?.catalog ?? [])
            .map(car => ({ ...car, url: urlMap[car.id] ?? '' }));
    } else {
        return (props.gameInfo?.catalog ?? [])
            .filter(car => car.starter === true)
            .map(car => ({ ...car, url: urlMap[car.id] ?? '' }));
    }
});

// 动作按钮文案
const actionBtnText = computed(() => {
    if (props.gameInfo?.owned?.length === 0) {
        return '免费领取';
    } else {
        return '购买';
    }
});

// 提交
const submit = async (action, body) => {
    if (action === 'buy' && props.gameInfo?.coins < body.expectedPrice) {
        ElMessage.error('游园币不足');
        return;
    } else if (action === 'buy' && props.gameInfo?.coins >= body.expectedPrice) {
        try {
            await ElMessageBox.confirm(
                `是否确定要花费「${body.expectedPrice}」游园币购买 「${props.gameInfo?.catalog?.filter(e => e.id == body.car)[0]?.name}」车辆？`,
                '购买确认',
                {
                    confirmButtonText: '确定购买',
                    cancelButtonText: '取消',
                    type: 'warning'
                }
            )
            emit('actionSubmit', { action, body });
        } catch (error) {
            // 用户点击“取消”或关闭 → 不执行任何操作
            ElMessage.info('已取消删除')
        }
        return;
    } else {
        for (const key in body) {
            if (body[key] === '' || body[key] === null) {
                delete body[key];
            }
        }
        console.log('提交：', action, body);
        if (action === 'park' && props.gameInfo?.driving !== null) {

            ElMessage.info('有车辆正在出发中，请结算后再试')
            return
        }
        // 触发事件，父组件处理
        emit('actionSubmit', { action, body });
    }

};

const handleChgCarStyle = (carid) => {
    editingCar.value = carid
    // 原厂车漆置顶，其余为该车型的喷漆目录
    carStyles.value = [
        { paint: '', name: '原厂车漆', price: 0 },
        ...(props.gameInfo?.paintShop?.catalog ?? [])
            .filter(el => el.car === carid)
            .map(el => ({ paint: el.paint, name: el.name, price: el.price })),
    ]
    showCarStyleDialog.value = true
}

const handleCarStyleSave = async (style) => {
    console.log('喷漆：', style)
    if (style.price > 0) {
        try {
            await ElMessageBox.confirm(
                `是否确定要花费「${style.price}」游园币解锁「${style.name}」并喷漆？`,
                '喷漆确认',
                {
                    confirmButtonText: '确定喷漆',
                    cancelButtonText: '取消',
                    type: 'warning'
                }
            )
        } catch (error) {
            ElMessage.info('已取消喷漆')
            return
        }
    }
    // 触发事件，父组件调用 POST /api/v3/me/parking/paint
    emit('actionSubmit', {
        action: style.price == 0 ? 'paint-equip' : 'paint-buy',
        body: style.price !== 0 ? { car: style.car, paint: style.paint, expectedPrice: style.price } : { car: style.car, paint: style.paint },
    });
    showCarStyleDialog.value = false
    ElMessage({
        message: style.paint === '' ? '已换回原厂车漆' : `已喷上「${style.name}」`,
        type: "success",
        duration: 2000,
        showClose: true,
    });
};

const carInfoById = (carid) => {
    return props.gameInfo?.catalog?.filter(el => el.id === carid)[0] ?? null
}

const petInfoById = (petid) => {
    return parkingConstant.pets.filter(el => el.id === petid)[0] ?? null
}

const nextParking = () => {
    emit('actionSubmit', { action: 'after', body: {} });
}



</script>

<style scoped>
/* ===== bay-body 内信息区扩展（停放中状态） ===== */

/* 信息区改为纵向 flex，统一控制行距 */
.game-info-parking .bay-info {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
}

/* 多行内容时图片与文字顶部对齐，避免图片被垂直居中拉到奇怪位置 */
.game-info-parking .bay-body:has(.trip-actions) {
    align-items: flex-start;
}

/* 段落通用 */
.game-info-parking .bay-info p {
    margin: 0;
    font-size: 13px;
    line-height: 1.6;
    color: var(--sr-muted);
}

/* 第一行：车主 · Cloud —— 字号最小，作为归属信息 */
.game-info-parking .bay-info>p:nth-of-type(1) {
    font-size: 12px;
    letter-spacing: 0.02em;
    color: #98a0ae;
}

/* 第二行：预计车主收入 */
.game-info-parking .bay-info>p:nth-of-type(2) {
    color: var(--sr-text);
}

/* 游园币数字：品牌色 + 等宽数字 */
.game-info-parking .bay-info strong {
    font-size: 15px;
    font-weight: 700;
    color: var(--sr-brand);
    font-variant-numeric: tabular-nums;
}

/* ---------- 座驾外观标签 ---------- */
.game-info-parking .trip-details {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 2px;
}

.game-info-parking .trip-mount {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 100%;
    padding: 4px 10px 4px 4px;
    font-size: 12px;
    font-weight: 500;
    line-height: 1;
    color: var(--sr-muted);
    background: var(--sr-soft);
    border: 1px solid var(--sr-line);
    border-radius: 999px;
    white-space: nowrap;
}

.game-info-parking .trip-mount img {
    display: block;
    flex: none;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    object-fit: contain;
    background: var(--sr-surface);
}

/* ---------- 操作按钮 ---------- */
.game-info-parking .trip-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin-top: 10px;
}

.game-info-parking .trip-actions button {
    padding: 10px 12px;
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    color: var(--sr-text);
    background: var(--sr-surface);
    border: 1px solid var(--sr-line);
    border-radius: 10px;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.2s ease, border-color 0.2s ease,
        color 0.2s ease, box-shadow 0.2s ease, transform 0.1s ease;
}

/* 次操作：放你一马 —— 描边样式，柔和处理 */
.game-info-parking .trip-actions button:first-child:hover {
    color: var(--sr-ok);
    background: var(--sr-ok-soft);
    border-color: rgba(23, 166, 115, 0.35);
}

/* 主操作：贴条清位 —— 品牌色填充 */
.game-info-parking .trip-actions button:last-child {
    color: #fff;
    background: var(--sr-brand);
    border-color: transparent;
    box-shadow: 0 8px 18px -10px rgba(255, 107, 53, 0.9);
}

.game-info-parking .trip-actions button:last-child:hover {
    background: #f25a20;
}

.game-info-parking .trip-actions button:active {
    transform: translateY(1px);
}

.game-info-parking .trip-actions button:focus-visible {
    outline: 2px solid var(--sr-brand);
    outline-offset: 2px;
}

/* ---------- 小屏适配 ---------- */
@media (max-width: 420px) {
    .game-info-parking .trip-actions {
        grid-template-columns: 1fr;
    }
}

/* ===== 我的车辆 / 我的车位 ===== */
.game-info-parking {
    /* 与展厅共用同一套主题变量，可整体替换 */
    --sr-text: #161a22;
    --sr-muted: #6a7280;
    --sr-line: #e6e9f0;
    --sr-surface: #ffffff;
    --sr-soft: #f6f8fc;
    --sr-brand: #ff6b35;
    --sr-brand-soft: rgba(255, 107, 53, 0.12);
    --sr-ok: #17a673;
    --sr-ok-soft: rgba(23, 166, 115, 0.12);
    --sr-radius: 16px;

    box-sizing: border-box;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
    gap: 20px;
    max-width: 1080px;
    margin-inline: auto;
    padding: 20px 20px 0px;
    color: var(--sr-text);
    font-family: system-ui, -apple-system, "PingFang SC", "Hiragino Sans GB",
        "Microsoft YaHei", sans-serif;
    -webkit-font-smoothing: antialiased;
}

.game-info-parking *,
.game-info-parking *::before,
.game-info-parking *::after {
    box-sizing: inherit;
}

/* ---------- 卡片 ---------- */
.game-info-parking article {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: var(--sr-surface);
    border: 1px solid var(--sr-line);
    border-radius: var(--sr-radius);
    box-shadow: 0 1px 2px rgba(22, 26, 34, 0.04);
    transition: transform 0.25s ease, box-shadow 0.25s ease,
        border-color 0.25s ease;
}

.game-info-parking article:hover,
.game-info-parking article:focus-within {
    transform: translateY(-3px);
    border-color: #d8deea;
    box-shadow: 0 18px 34px -18px rgba(22, 26, 34, 0.35);
}

/* ---------- 卡片头部 ---------- */
.game-info-parking .bay-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 14px 18px;
    border-bottom: 1px solid var(--sr-line);
    background: var(--sr-soft);
}

.game-info-parking .bay-heading h2 {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    letter-spacing: 0.02em;
    color: var(--sr-muted);
}

.game-info-parking .bay-controls {
    display: flex;
    align-items: center;
    gap: 10px;
}

/* 换车漆按钮：描边次按钮 */
.game-info-parking .bay-controls button {
    padding: 6px 12px;
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    color: var(--sr-text);
    background: var(--sr-surface);
    border: 1px solid var(--sr-line);
    border-radius: 8px;
    cursor: pointer;
    transition: background-color 0.2s ease, border-color 0.2s ease,
        color 0.2s ease, transform 0.1s ease;
}

.game-info-parking .bay-controls button:hover {
    color: var(--sr-brand);
    background: var(--sr-brand-soft);
    border-color: rgba(255, 107, 53, 0.35);
}

.game-info-parking .bay-controls button:active {
    transform: translateY(1px);
}

.game-info-parking .bay-controls button:focus-visible {
    outline: 2px solid var(--sr-brand);
    outline-offset: 2px;
}

/* 状态徽章 */
.game-info-parking .bay-status {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--sr-ok);
    background: var(--sr-ok-soft);
    border-radius: 999px;
    white-space: nowrap;
}

.game-info-parking .bay-status::before {
    content: "";
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
}

/* ---------- 卡片主体 ---------- */
.game-info-parking .bay-body {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 18px;
}

/* 车辆图片区 */
.game-info-parking .bay-art {
    flex: none;
    overflow: hidden;
    width: 136px;
    border-radius: 12px;
    background: linear-gradient(135deg, #f2f5fb, #e7ecf6);
}

.game-info-parking .bay-art .parking-car-image {
    display: block;
}

.game-info-parking .bay-art img {
    display: block;
    width: 100%;
    height: 100%;
    aspect-ratio: 136 / 112;
    object-fit: cantain;
    transition: transform 0.4s ease;
}

.game-info-parking article:hover .bay-art img {
    transform: scale(1.05);
}

/* 空闲车位占位图：虚线圈 + P */
.game-info-parking .bay-art.vacant {
    display: grid;
    place-items: center;
    aspect-ratio: 136 / 112;
    height: auto;
    color: #b7c0d1;
    background:
        linear-gradient(135deg, #f7f9fd, #eef2f9);
    border: 2px dashed #d5dce8;
    border-radius: 12px;
}

.game-info-parking .bay-art.vacant span {
    font-size: 34px;
    font-weight: 800;
    line-height: 1;
    letter-spacing: 0.04em;
    opacity: 0.85;
}

/* 文字区 */
.game-info-parking .bay-info {
    min-width: 0;
}

.game-info-parking .bay-info h3 {
    margin: 0 0 6px;
    font-size: 16px;
    font-weight: 600;
    line-height: 1.4;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.game-info-parking .bay-info p {
    margin: 0;
    font-size: 13px;
    line-height: 1.6;
    color: var(--sr-muted);
}

/* ---------- 小屏适配 ---------- */
@media (max-width: 420px) {
    .game-info-parking {
        padding: 8px 14px 32px;
    }

    .game-info-parking .bay-heading {
        padding: 12px 15px;
    }

    .game-info-parking .bay-body {
        gap: 14px;
        padding: 15px;
    }

    .game-info-parking .bay-art {
        width: 104px;
    }
}

/* ---------- 尊重「减少动效」偏好 ---------- */
@media (prefers-reduced-motion: reduce) {

    .game-info-parking article,
    .game-info-parking article * {
        transition: none !important;
    }

    .game-info-parking article:hover {
        transform: none;
    }
}

/* ===== 展厅 / 选车区 ===== */
.showroom {
    /* 主题变量：想换配色只改这里 */
    --sr-text: #161a22;
    --sr-muted: #6a7280;
    --sr-line: #e6e9f0;
    --sr-surface: #ffffff;
    --sr-soft: #f6f8fc;
    --sr-brand: #ff6b35;
    --sr-brand-soft: rgba(255, 107, 53, 0.12);
    --sr-radius: 16px;

    box-sizing: border-box;
    max-width: 1080px;
    margin-inline: auto;
    color: var(--sr-text);
    font-family: system-ui, -apple-system, "PingFang SC", "Hiragino Sans GB",
        "Microsoft YaHei", sans-serif;
    -webkit-font-smoothing: antialiased;
}

.showroom *,
.showroom *::before,
.showroom *::after {
    box-sizing: inherit;
}

/* ---------- 标题 ---------- */



/* ---------- 说明文字 ---------- */
.showroom .muted {
    margin: 0 0 26px;
    max-width: 62ch;
    color: var(--sr-muted);
    font-size: 14px;
    line-height: 1.75;
}

/* ---------- 卡片网格 ---------- */
.showroom .cars {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
    gap: 20px;
}

.showroom article {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: var(--sr-surface);
    border: 1px solid var(--sr-line);
    border-radius: var(--sr-radius);
    box-shadow: 0 1px 2px rgba(22, 26, 34, 0.04);
    transition: transform 0.25s ease, box-shadow 0.25s ease,
        border-color 0.25s ease;
}

.showroom article:hover,
.showroom article:focus-within {
    transform: translateY(-4px);
    border-color: #d8deea;
    box-shadow: 0 18px 34px -18px rgba(22, 26, 34, 0.35);
}

/* ---------- 车辆图片 ---------- */
.showroom .parking-car-image {
    display: block;
    overflow: hidden;
    background: #fcebd7;

}

.showroom .parking-car-image img {
    display: block;
    width: 100%;
    height: 188px;
    object-fit: contain;
}

.showroom article:hover .parking-car-image img {
    transform: scale(1.05);
}

/* ---------- 卡片内容 ---------- */
.showroom .details {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 14px;
    padding: 16px 18px 18px;
}

.showroom .details h3 {
    margin: 0;
    font-size: 17px;
    font-weight: 600;
    line-height: 1.4;
}

/* ---------- 费率表 ---------- */
.showroom .rates {
    display: flex;
    gap: 14px;
    margin: 0;
    padding: 12px 0;
    border-top: 1px dashed var(--sr-line);
    border-bottom: 1px dashed var(--sr-line);
}

.showroom .rates>div {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 4px;
}

.showroom .rates>div+div {
    padding-left: 14px;
    border-left: 1px solid var(--sr-line);
}

.showroom .rates dt {
    font-size: 12px;
    color: var(--sr-muted);
    letter-spacing: 0.02em;
}

.showroom .rates dd {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
    color: var(--sr-text);
    font-variant-numeric: tabular-nums;
}

/* 主价格用品牌色强调 */
.showroom .rates>div:first-child dd {
    color: var(--sr-brand);
}

/* ---------- 操作按钮 ---------- */
.showroom .car-actions {
    display: grid;
    grid-template-columns: 1.1fr 1fr;
    gap: 10px;
    margin-top: auto;
}

.showroom .car-actions button {
    padding: 10px 12px;
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    color: var(--sr-text);
    background: #b1db8ab6;
    border: 1px solid var(--sr-line);
    border-radius: 10px;
    cursor: pointer;
    transition: background-color 0.2s ease, border-color 0.2s ease,
        color 0.2s ease, box-shadow 0.2s ease, transform 0.1s ease;
}

/* 主按钮：免费领取 */
.showroom .car-actions button:first-child {
    color: #fff;
    background: #ff672b;
    border-color: transparent;
}

.showroom .car-actions button:first-child:hover {
    background: #ff0e0edc;
}

/* 次按钮：免费试色 */
.showroom .car-actions button:last-child:hover {
    background: #e8ffc2;
    border-color: #cfd6e4;
    color: #4a4a4a;
}

.showroom .car-actions button:active {
    transform: translateY(1px);
}

.showroom .car-actions button:focus-visible {
    outline: 2px solid var(--sr-brand);
    outline-offset: 2px;
}

/* ---------- 小屏适配 ---------- */
@media (max-width: 480px) {
    .showroom {
        padding: 24px 14px 32px;
    }

    .showroom .details {
        padding: 14px 15px 15px;
    }
}

/* ---------- 尊重「减少动效」偏好 ---------- */
@media (prefers-reduced-motion: reduce) {

    .showroom article,
    .showroom article * {
        transition: none !important;
    }

    .showroom article:hover {
        transform: none;
    }
}

/* ===== 最近结算 ===== */
.spaces.history {
    --sr-text: #161a22;
    --sr-muted: #6a7280;
    --sr-line: #e6e9f0;
    --sr-surface: #ffffff;
    --sr-soft: #f6f8fc;
    --sr-brand: #ff6b35;
    --sr-brand-soft: rgba(255, 107, 53, 0.12);
    --sr-ok: #17a673;
    --sr-ok-soft: rgba(23, 166, 115, 0.12);
    --sr-radius: 16px;

    box-sizing: border-box;
    max-width: 1080px;
    margin-inline: auto;
    color: var(--sr-text);
    font-family: system-ui, -apple-system, "PingFang SC", "Hiragino Sans GB",
        "Microsoft YaHei", sans-serif;
    -webkit-font-smoothing: antialiased;
}

.spaces.history *,
.spaces.history *::before,
.spaces.history *::after {
    box-sizing: inherit;
}

/* ===== 统一区块标题：字号 + 图标尺寸 ===== */
.showroom h2,
.spaces h2,
.spaces.history h2 {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: clamp(20px, 2.4vw, 26px);
    font-weight: 700;
    line-height: 1.3;
    letter-spacing: 0.01em;
}

.showroom h2 svg,
.spaces h2 svg,
.spaces.history h2 svg {
    flex: none;
    width: 26px;
    height: 26px;
    padding: 7px;
    border-radius: 12px;
    color: var(--sr-brand);
    background: var(--sr-brand-soft);
    box-sizing: content-box;
}



/* ---------- 结算列表 ---------- */
.history .settlements {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    margin-top: 24px;
    overflow: hidden;
    list-style: none;
    background: var(--sr-surface);
    border: 1px solid var(--sr-line);
    border-radius: var(--sr-radius);
    box-shadow: 0 1px 2px rgba(22, 26, 34, 0.04);
}

.history .settlements li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 12px;
    padding: 13px 18px;
    transition: background-color 0.2s ease;
}

/* 行间分隔线，最后一行不带 */
.history .settlements li+li {
    border-top: 1px solid var(--sr-line);
}

.history .settlements li:hover {
    background: var(--sr-soft);
}

/* 左侧：车名 + 结算方式 */
.history .settlements li>span {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
}

.history .settlements b {
    overflow: hidden;
    font-size: 14px;
    font-weight: 600;
    line-height: 1.35;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.history .settlements small {
    display: inline-block;
    align-self: flex-start;
    padding: 1px 7px;
    font-size: 11px;
    font-weight: 500;
    line-height: 1.5;
    color: var(--sr-muted);
    background: var(--sr-soft);
    border: 1px solid var(--sr-line);
    border-radius: 999px;
    white-space: nowrap;
}

/* 左侧 hover 时小标签底色跟卡片区分开 */
.history .settlements li:hover small {
    background: var(--sr-surface);
}

/* 右侧：金额 */
.history .settlements strong {
    flex: none;
    font-size: 15px;
    font-weight: 700;
    line-height: 1.3;
    color: var(--sr-ok);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    text-align: right;
}

/* 收入为 0 的弱化处理（模板需加 class="is-zero"） */
.history .settlements strong.is-zero {
    color: var(--sr-muted);
    font-weight: 600;
}

/* ---------- 小屏适配 ---------- */
@media (max-width: 480px) {
    .spaces.history {
        padding: 8px 14px 32px;
    }

    .history .settlements li {
        gap: 10px;
        padding: 12px 14px;
    }

    .history .settlements b {
        font-size: 13px;
    }

    .history .settlements strong {
        font-size: 14px;
    }
}

/* ---------- 尊重「减少动效」偏好 ---------- */
@media (prefers-reduced-motion: reduce) {
    .history .settlements li {
        transition: none !important;
    }
}

/* ===== 邻居的空车位 ===== */
.spaces {
    --sr-text: #161a22;
    --sr-muted: #6a7280;
    --sr-line: #e6e9f0;
    --sr-surface: #ffffff;
    --sr-soft: #f6f8fc;
    --sr-brand: #ff6b35;
    --sr-brand-soft: rgba(255, 107, 53, 0.12);
    --sr-ok: #17a673;
    --sr-ok-soft: rgba(23, 166, 115, 0.12);
    --sr-radius: 16px;

    box-sizing: border-box;
    max-width: 1080px;
    margin-inline: auto;
    color: var(--sr-text);
    font-family: system-ui, -apple-system, "PingFang SC", "Hiragino Sans GB",
        "Microsoft YaHei", sans-serif;
    -webkit-font-smoothing: antialiased;
}

.spaces *,
.spaces *::before,
.spaces *::after {
    box-sizing: inherit;
}

.spaces .space-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 16px;
}



/* ---------- 分段筛选器 ---------- */
.spaces .filters {
    display: inline-flex;
    gap: 2px;
    padding: 3px;
    background: var(--sr-soft);
    border: 1px solid var(--sr-line);
    border-radius: 999px;
}

.spaces .filters button {
    padding: 6px 14px;
    font: inherit;
    font-size: 13px;
    font-weight: 500;
    color: var(--sr-muted);
    background: transparent;
    border: none;
    border-radius: 999px;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.2s ease, color 0.2s ease,
        box-shadow 0.2s ease;
}

.spaces .filters button:hover {
    color: var(--sr-text);
}

/* 激活态由 aria-pressed 驱动，无需额外 class */
.spaces .filters button[aria-pressed="true"] {
    font-weight: 600;
    color: var(--sr-text);
    background: var(--sr-surface);
    box-shadow: 0 1px 3px rgba(22, 26, 34, 0.12);
}

.spaces .filters button:focus-visible {
    outline: 2px solid var(--sr-brand);
    outline-offset: 2px;
}

/* ---------- 出行选项表单 ---------- */
.spaces .trip-options {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    align-items: end;
    gap: 12px;
    margin-bottom: 16px;
    padding: 14px 16px;
    background: var(--sr-surface);
    border: 1px solid var(--sr-line);
    border-radius: 14px;
    box-shadow: 0 1px 2px rgba(22, 26, 34, 0.04);
}

/* 两个 select 的标签 */
.spaces .trip-options>label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
    font-size: 12px;
    font-weight: 500;
    color: var(--sr-muted);
}

.spaces .trip-options select {
    width: 100%;
    padding: 9px 34px 9px 12px;
    font: inherit;
    font-size: 13px;
    font-weight: 500;
    color: var(--sr-text);
    background-color: var(--sr-surface);
    /* 自定义下拉箭头 */
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236a7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: right 11px center;
    background-size: 14px;
    border: 1px solid var(--sr-line);
    border-radius: 10px;
    cursor: pointer;
    appearance: none;
    -webkit-appearance: none;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.spaces .trip-options select:hover {
    border-color: #cfd6e4;
}

.spaces .trip-options select:focus-visible {
    outline: none;
    border-color: var(--sr-brand);
    box-shadow: 0 0 0 3px rgba(255, 107, 53, 0.15);
}

/* ---------- 带鱼饼喵坐副驾（checkbox 胶囊） ---------- */
.spaces .trip-options .passenger-choice {
    position: relative;
    flex-direction: row;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    font-size: 13px;
    font-weight: 500;
    color: var(--sr-text);
    background: var(--sr-surface);
    border: 1px solid var(--sr-line);
    border-radius: 10px;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.2s ease, border-color 0.2s ease,
        box-shadow 0.2s ease;
}

.spaces .trip-options .passenger-choice:hover {
    border-color: #cfd6e4;
}

/* 隐藏原生 checkbox，保留可聚焦 */
.spaces .trip-options .passenger-choice input {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    opacity: 0;
    pointer-events: none;
}

.spaces .trip-options .passenger-choice img {
    flex: none;
    width: 28px;
    height: 28px;
    object-fit: contain;
    border-radius: 50%;
    background: var(--sr-soft);
}

/* 选中态 */
.spaces .trip-options .passenger-choice:has(input:checked) {
    color: var(--sr-brand);
    background: var(--sr-brand-soft);
    border-color: rgba(255, 107, 53, 0.45);
}

.spaces .trip-options .passenger-choice:has(input:focus-visible) {
    outline: 2px solid var(--sr-brand);
    outline-offset: 2px;
}

/* ---------- 邻居车位列表 ---------- */
.spaces .neighbors {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
}

.spaces .neighbors li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-width: 0;
    padding: 10px 12px;
    background: var(--sr-surface);
    border: 1px solid var(--sr-line);
    border-radius: 12px;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.spaces .neighbors li:hover {
    border-color: #d8deea;
    box-shadow: 0 10px 22px -16px rgba(22, 26, 34, 0.4);
}

/* 车位名：块级 + 单行省略，图标行内对齐 */
.spaces .neighbors .neighbor-name {
    display: block;
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-size: 13.5px;
    font-weight: 500;
    line-height: 26px;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.spaces .neighbors .neighbor-name i {
    display: inline-grid;
    place-items: center;
    width: 26px;
    height: 26px;
    margin-right: 8px;
    font-size: 13px;
    font-style: normal;
    font-weight: 800;
    line-height: 1;
    color: var(--sr-muted);
    background: var(--sr-soft);
    border: 1px solid var(--sr-line);
    border-radius: 8px;
    vertical-align: middle;
}

/* 停在这里 */
.spaces .neighbors li>button {
    flex: none;
    padding: 7px 12px;
    font: inherit;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--sr-brand);
    background: var(--sr-brand-soft);
    border: 1px solid transparent;
    border-radius: 8px;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.2s ease, color 0.2s ease,
        transform 0.1s ease;
}

.spaces .neighbors li>button:hover {
    color: #fff;
    background: var(--sr-brand);
}

.spaces .neighbors li>button:active {
    transform: translateY(1px);
}

.spaces .neighbors li>button:focus-visible {
    outline: 2px solid var(--sr-brand);
    outline-offset: 2px;
}

/* ---------- 下一批车位 ---------- */
.spaces>button:last-child {
    display: block;
    width: 100%;
    margin-top: 14px;
    padding: 11px 16px;
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    color: var(--sr-text);
    background: var(--sr-surface);
    border: 1px solid var(--sr-line);
    border-radius: 12px;
    cursor: pointer;
    transition: background-color 0.2s ease, border-color 0.2s ease,
        color 0.2s ease;
}

.spaces>button:last-child:hover {
    color: var(--sr-brand);
    background: var(--sr-brand-soft);
    border-color: rgba(255, 107, 53, 0.35);
}

.spaces>button:last-child:focus-visible {
    outline: 2px solid var(--sr-brand);
    outline-offset: 2px;
}

/* ---------- 小屏适配 ---------- */
@media (max-width: 480px) {
    .spaces {
        padding: 8px 14px 32px;
    }

    .spaces .trip-options {
        padding: 12px;
    }

    .spaces .neighbors {
        grid-template-columns: 1fr;
    }
}

/* ---------- 尊重「减少动效」偏好 ---------- */
@media (prefers-reduced-motion: reduce) {

    .spaces .filters button,
    .spaces .neighbors li,
    .spaces .neighbors li>button,
    .spaces .trip-options .passenger-choice {
        transition: none !important;
    }
}
</style>
