<template>
  <div v-if="visible" class="signature-dialog" role="dialog" aria-modal="true" aria-labelledby="paint-dialog-title"
    @click.self="handleClose">
    <div class="signature-content">
      <div class="dialog-header">
        <h3 id="paint-dialog-title">{{ trialMode ? '免费试色' : '车库喷漆' }}</h3>
        <button type="button" class="close-icon" aria-label="关闭" @click="handleClose">
          <i class="fas fa-times" aria-hidden="true"></i>
        </button>
      </div>

      <div class="dialog-body">
        <div class="workbench">
          <div class="preview">
            <picture class="parking-car-image car-portrait">
              <img :src="previewImg" :alt="selectedStyle.name || '车漆预览'" width="420" height="292">
            </picture>
            <div class="bay-preview">
              <span class="bay-sample">
                <picture class="parking-car-image">
                  <img :src="previewImg" alt="" width="96" height="68">
                </picture>
              </span>
              <span>车位效果</span>
            </div>
          </div>

          <fieldset class="paints">
            <legend>试选车漆</legend>
            <label v-for="style in carStyles" :key="style.paint || 'factory'"
              :class="{ chosen: style.paint === selectedPaint }">
              <input v-model="selectedPaint" :value="style.paint" name="parking-paint" type="radio">
              <img v-if="!swatchOf(style).style" class="swatch factory"
                :src="swatchOf(style).url" alt="" width="32" height="21">
              <i v-else class="swatch" aria-hidden="true" :style="swatchOf(style).style"></i>
              <b>{{ style.name }}</b>
              <small>{{ statusOf(style) }}</small>
            </label>
            <p v-if="carStyles.length === 0" class="empty-paints">暂无可选车漆</p>
          </fieldset>
        </div>
      </div>

      <div class="dialog-footer">
        <span class="wallet">钱包剩余 <strong>{{ balance }}</strong> 游园币</span>
        <button type="button" class="primary" :disabled="!canSave" @click="handleSave">
          {{ actionText }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { paintInfo } from '../utils/parkingConInfo'


const props = defineProps({
  visible: { type: Boolean, default: false },
  /** 正在试色/喷漆的车型 id，用于定位原厂车漆与预览图 */
  carId: { type: String, default: '' },
  /** [{ paint, name, price }]，paint 为空串表示原厂车漆 */
  carStyles: { type: Array, default: () => [] },
  /** 该车当前装备的车漆 id（空串为原厂），用于"已装备"与初始化选中 */
  currentPaint: { type: String, default: '' },
  /** 该车已解锁的车漆 id 列表，已解锁的装备时不再扣费 */
  ownedPaints: { type: Array, default: () => [] },
  /** 未拥有该车时为试色模式：只预览，不可喷漆 */
  trialMode: { type: Boolean, default: false },
  /** 钱包余额 */
  balance: { type: Number, default: 0 },
  /** 兜底预览图 */
  fallbackImage: {
    type: String,
    default: 'https://file.fishpi.cn/yui/files/2026/12/01/275455.webp',
  },
})

const emit = defineEmits(['close', 'save'])

const selectedPaint = ref('')

const selectedStyle = computed(
  () => props.carStyles.find((style) => style.paint === selectedPaint.value) || props.carStyles[0] || {}
)

// 车漆条目（色板 / 预览图），paint id 跨车型可能重复，须带上车漆名称定位
const swatchOf = (style) =>
  paintInfo({ car: props.carId, paint: style.paint, name: style.name }) ?? {}

const previewImg = computed(
  () => swatchOf(selectedStyle.value).url || paintInfo({ car: props.carId })?.url || props.fallbackImage
)

const isOwned = (style) => !style.paint || props.ownedPaints.includes(style.paint)

const statusOf = (style) => {
  if (style.paint === props.currentPaint) return '装备中'
  if (isOwned(style)) return '已拥有'
  return (style.price || 0) > 0 ? `${style.price} 币` : '免费'
}

const canSave = computed(() => {
  if (props.trialMode || props.carStyles.length === 0) return false
  if (selectedPaint.value === props.currentPaint) return false
  if (!isOwned(selectedStyle.value) && (selectedStyle.value.price || 0) > props.balance) return false
  return true
})

const actionText = computed(() => {
  if (props.trialMode) return '试色模式 · 购车后可喷漆'
  if (props.carStyles.length === 0) return '暂无可选车漆'
  if (selectedPaint.value === props.currentPaint) return '已装备'
  if (!isOwned(selectedStyle.value) && (selectedStyle.value.price || 0) > props.balance) return '余额不足'
  return isOwned(selectedStyle.value) ? '装备这色' : '解锁并喷漆'
})

const handleClose = () => emit('close')

const handleSave = () => {
  if (!canSave.value) return
  const style = selectedStyle.value
  emit('save', {
    car: props.carId,
    paint: style.paint || '',
    name: style.name || '',
    // 已解锁的车漆装备免费，未解锁的按目录售价解锁
    price: isOwned(style) ? 0 : (style.price || 0),
    owned: isOwned(style),
  })
}

const onKeydown = (e) => {
  if (e.key === 'Escape' && props.visible) handleClose()
}

watch(
  () => props.visible,
  (v) => {
    if (v) {
      // 优先选中当前装备的车漆，不在列表中则回退第一项（原厂）
      selectedPaint.value = props.carStyles.some((style) => style.paint === props.currentPaint)
        ? props.currentPaint
        : (props.carStyles[0]?.paint ?? '')
      document.addEventListener('keydown', onKeydown)
      document.body.style.overflow = 'hidden'
    } else {
      document.removeEventListener('keydown', onKeydown)
      document.body.style.overflow = ''
    }
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
})

</script>

<style scoped>
/* ===== 对话框外壳 ===== */
.signature-dialog {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.5);
  animation: fadeIn 0.25s ease;
}

.signature-content {
  display: flex;
  flex-direction: column;
  width: min(560px, 100%);
  max-height: calc(100vh - 32px);
  padding: 16px;
  overflow: hidden;
  background: var(--card-bg, #fff);
  border: 1px solid var(--border-color, #e6e9f0);
  border-radius: 12px;
  box-shadow: 0 12px 32px -12px rgba(0, 0, 0, 0.35);
  animation: slideUp 0.25s ease;
}

.dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.dialog-header h3 {
  margin: 0;
  font-size: 16px;
  color: var(--text-color, #161a22);
}

.close-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  color: var(--sub-text-color, #6a7280);
  background: transparent;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.close-icon:hover {
  color: var(--text-color, #161a22);
  background: var(--hover-bg, #f6f8fc);
}

.close-icon:focus-visible {
  outline: 2px solid var(--primary-color, #ff6b35);
  outline-offset: 2px;
}

/* 弹窗内容区可滚动，footer 固定底部 */
.dialog-body {
  flex: 1;
  min-height: 0;
  margin-bottom: 12px;
  padding-right: 4px;
  margin-right: -4px;
  overflow-y: auto;
}

/* ===== 对话框底栏 ===== */
.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--border-color, #e6e9f0);
}

.wallet {
  font-size: 12px;
  color: var(--sub-text-color, #6a7280);
}

.wallet strong {
  color: var(--text-color, #161a22);
  font-variant-numeric: tabular-nums;
}

.dialog-footer button.primary {
  padding: 8px 18px;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  background: var(--primary-color, #ff6b35);
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.2s ease, opacity 0.2s ease;
}

.dialog-footer button.primary:hover:not(:disabled) {
  background: #f25a20;
}

.dialog-footer button.primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.dialog-footer button.primary:focus-visible {
  outline: 2px solid var(--primary-color, #ff6b35);
  outline-offset: 2px;
}

/* ===== 车漆工作台 ===== */
.workbench {
  --sr-text: #161a22;
  --sr-muted: #6a7280;
  --sr-line: #e6e9f0;
  --sr-surface: #ffffff;
  --sr-soft: #f6f8fc;
  --sr-brand: #ff6b35;
  --sr-brand-soft: rgba(255, 107, 53, 0.12);
  --sr-ok: #17a673;
  --sr-ok-soft: rgba(23, 166, 115, 0.12);

  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 16px;
  color: var(--sr-text);
  font-family: system-ui, -apple-system, "PingFang SC", "Hiragino Sans GB",
    "Microsoft YaHei", sans-serif;
  -webkit-font-smoothing: antialiased;
}

.workbench *,
.workbench *::before,
.workbench *::after {
  box-sizing: inherit;
}

/* ===== 预览区 ===== */
.workbench .preview {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--sr-surface);
  border: 1px solid var(--sr-line);
  border-radius: 12px;
}

.workbench .car-portrait {
  display: block;
  overflow: hidden;
  background: linear-gradient(135deg, #f2f5fb, #e7ecf6);
}

.workbench .car-portrait img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 420 / 292;
  object-fit: cover;
  transition: transform 0.45s ease;
}

.workbench .preview:hover .car-portrait img {
  transform: scale(1.03);
}

.workbench .bay-preview {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  font-size: 13px;
  font-weight: 500;
  color: var(--sr-muted);
  background: var(--sr-soft);
  border-top: 1px solid var(--sr-line);
}

.workbench .bay-sample {
  display: block;
  flex: none;
  padding: 3px;
  overflow: hidden;
  background: var(--sr-surface);
  border: 1px solid var(--sr-line);
  border-radius: 9px;
  box-shadow: 0 2px 6px -3px rgba(22, 26, 34, 0.25);
}

.workbench .bay-sample .parking-car-image {
  display: block;
  border-radius: 6px;
  width: 100%;
  height: 100%;
  object-fit: cantain;
  background: linear-gradient(135deg, #f2f5fb, #e7ecf6);
}

.workbench .bay-sample img {
  display: block;
  width: 96px;
  height: 68px;
  object-fit: cover;
}

/* ===== 车漆选择 ===== */
.workbench .paints {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 10px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.workbench .paints legend {
  grid-column: 1 / -1;
  padding: 0;
  margin-bottom: 2px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--sr-muted);
}

.workbench .paints label {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  grid-template-rows: auto auto;
  align-items: center;
  column-gap: 10px;
  min-width: 0;
  padding: 10px;
  background: var(--sr-surface);
  border: 1px solid var(--sr-line);
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.2s ease, border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.workbench .paints label:hover {
  border-color: #cfd6e4;
  background: #fbfcfe;
}

/* 原生 radio 视觉隐藏但保留可聚焦 */
.workbench .paints input {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  opacity: 0;
  pointer-events: none;
}

.workbench .paints label:has(input:focus-visible) {
  outline: 2px solid var(--sr-brand);
  outline-offset: 2px;
}

.workbench .paints label:has(input:checked) {
  border-color: var(--sr-brand);
  background: var(--sr-brand-soft);
  box-shadow: 0 0 0 3px rgba(255, 107, 53, 0.1);
}

.workbench .paints label:has(input:checked)::after {
  content: "";
  position: absolute;
  top: 8px;
  right: 8px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--sr-brand);
}

.workbench .paints .swatch {
  display: block;
  grid-row: 1 / 3;
  align-self: center;
  flex: none;
  width: 44px;
  height: 32px;
  object-fit: cover;
  background: var(--sr-soft);
  border: 1px solid rgba(22, 26, 34, 0.08);
  border-radius: 8px;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.4);
}

.workbench .paints b {
  display: block;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.workbench .paints small {
  display: block;
  min-width: 0;
  margin-top: 2px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.3;
  color: var(--sr-muted);
  font-variant-numeric: tabular-nums;
}

.workbench .paints label.chosen small {
  display: inline-block;
  justify-self: start;
  margin-top: 3px;
  padding: 1px 7px;
  font-size: 11px;
  font-weight: 600;
  color: var(--sr-ok);
  background: var(--sr-ok-soft);
  border-radius: 999px;
  white-space: nowrap;
}

/* ===== 动画 ===== */
@keyframes fadeIn {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* ===== 小屏适配 ===== */
@media (max-width: 480px) {
  .signature-content {
    width: 100%;
    padding: 14px;
  }

  .workbench .paints {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .workbench .paints label {
    padding: 8px;
    column-gap: 8px;
  }

  .workbench .paints .swatch {
    width: 34px;
    height: 26px;
    border-radius: 7px;
  }

  .workbench .paints b {
    font-size: 12px;
  }
}

@media (max-width: 340px) {
  .workbench .paints {
    grid-template-columns: 1fr;
  }
}

/* ===== 减少动效 ===== */
@media (prefers-reduced-motion: reduce) {

  .signature-dialog,
  .signature-content,
  .workbench .car-portrait img,
  .workbench .paints label {
    animation: none !important;
    transition: none !important;
  }

  .workbench .preview:hover .car-portrait img {
    transform: none;
  }
}

.empty-paints {
  grid-column: 1 / -1;
  margin: 0;
  padding: 16px;
  color: var(--sr-muted);
  text-align: center;
}
</style>