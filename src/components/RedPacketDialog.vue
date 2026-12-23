<template>
  <div
    v-if="dialogVisible"
    class="red-packet-overlay"
    @click.self="handleClose"
  >
    <div class="red-packet-container">
      <div class="red-packet-header">
        <div class="header-content">
          <i class="el-icon-gift header-icon"></i>
          <span class="header-title">发红包</span>
        </div>
        <div class="close-btn" @click="handleClose">
          <i class="fas fa-close"></i>
        </div>
      </div>

      <div class="red-packet-body">
        <div class="type-selector">
          <div
            v-for="type in redPacketTypes"
            :key="type.value"
            class="type-card"
            :class="{ active: form.type === type.value }"
            @click="form.type = type.value"
          >
            <i :class="type.icon"></i>
            <span class="type-name">{{ type.name }}</span>
            <span class="type-desc">{{ type.desc }}</span>
          </div>
        </div>

        <div class="form-content">
          <div class="form-item">
            <span class="item-label">祝福语</span>
            <el-input
              v-model="form.msg"
              placeholder="摸鱼者，事竟成！"
              maxlength="20"
              show-word-limit
            />
          </div>

          <div class="form-item">
            <span class="item-label">积分</span>
            <el-input-number
              v-model="form.money"
              :min="moneyMin"
              :max="10240"
              controls-position="right"
            />
          </div>
          <div
            class="tax-info"
            style="
              margin-left: 62px;
              color: var(--sub-text-color);
              font-size: 12px;
            "
          >
            {{ moneyHint }}
          </div>

          <div class="form-item">
            <span class="item-label">个数</span>
            <el-input-number
              v-model="form.count"
              :min="countMin"
              :max="100"
              controls-position="right"
              :disabled="countDisabled"
            />
          </div>
          <div
            v-if="countHint"
            class="tax-info"
            style="
              margin-left: 62px;
              color: var(--sub-text-color);
              font-size: 12px;
            "
          >
            {{ countHint }}
          </div>

          <div v-if="form.type === 'specify'" class="form-item">
            <span class="item-label">接收者</span>
            <el-select
              v-model="form.recivers"
              multiple
              filterable
              placeholder="请选择接收者"
              @change="handleReceiversChange"
            >
              <el-option
                v-for="user in selectableUsers"
                :key="user.userName"
                :label="user.userName"
                :value="user.userName"
              />
            </el-select>
          </div>

          <div v-if="form.type === 'rockPaperScissors'" class="form-item">
            <span class="item-label">猜拳</span>
            <div class="gesture-selector">
              <div
                v-for="option in gestureOptions"
                :key="option.value"
                class="gesture-item"
                :class="{ active: form.gesture === option.value }"
                @click="form.gesture = option.value"
              >
                <span class="gesture-icon">{{ option.icon }}</span>
                <span class="gesture-name">{{ option.name }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="red-packet-footer">
        <el-button class="cancel-btn" @click="handleClose">取消</el-button>
        <el-button class="send-btn" :loading="isSending" @click="handleSend"
          >发送红包</el-button
        >
      </div>
    </div>
  </div>
</template>

<script setup>
import {
  ref,
  defineProps,
  defineEmits,
  watch,
  reactive,
  onMounted,
  onUnmounted,
  computed,
} from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { useUserStore } from "../stores/user";

const props = defineProps({
  visible: {
    type: Boolean,
    default: false,
  },
  onlineUsers: {
    type: Array,
    default: () => [],
  },
});

const emit = defineEmits(["close", "send"]);

const userStore = useUserStore();

// 自己发的专属红包自己不能抢：接收者不能选择发送者本人
const selectableUsers = computed(() => {
  const myName = userStore.userInfo?.userName;
  return (props.onlineUsers || []).filter((u) => u.userName !== myName);
});

const dialogVisible = ref(false);
const isSending = ref(false);

const redPacketTypes = [
  {
    name: "拼手气红包",
    value: "random",
    icon: "el-icon-gift",
    desc: "摸鱼者，事竟成！",
    defaultMsg: "摸鱼者，事竟成！",
  },
  {
    name: "平分红包",
    value: "average",
    icon: "el-icon-share",
    desc: "平分红包，人人有份！",
    defaultMsg: "平分红包，人人有份！",
  },
  {
    name: "专属红包",
    value: "specify",
    icon: "el-icon-user",
    desc: "试试看，这是给你的红包吗？",
    defaultMsg: "试试看，这是给你的红包吗？",
  },
  {
    name: "心跳红包",
    value: "heartbeat",
    icon: "el-icon-heart",
    desc: "玩的就是心跳！",
    defaultMsg: "玩的就是心跳！",
  },
  {
    name: "猜拳红包",
    value: "rockPaperScissors",
    icon: "el-icon-scissors",
    desc: "石头剪刀布！",
    defaultMsg: "石头剪刀布！",
  },
];

const gestureOptions = [
  { name: "石头", value: 0, icon: "✊" },
  { name: "剪刀", value: 1, icon: "✌️" },
  { name: "布", value: 2, icon: "✋" },
];

watch(
  () => props.visible,
  (val) => {
    dialogVisible.value = val;
  }
);

watch(
  () => dialogVisible.value,
  (val) => {
    if (!val) {
      emit("close");
    }
  }
);

const form = reactive({
  type: "random",
  msg: redPacketTypes[0].defaultMsg,
  money: 32,
  count: 2,
  recivers: [],
  gesture: 0,
});

// 监听红包类型变化，自动更新祝福语，并按类型规则收敛个数/金额
watch(
  () => form.type,
  (newType) => {
    const selectedType = redPacketTypes.find((type) => type.value === newType);
    if (selectedType) {
      form.msg = selectedType.defaultMsg;
    }
    if (newType === "rockPaperScissors") {
      // 猜拳红包固定 1 份，不可修改
      form.count = 1;
    } else if (newType === "heartbeat") {
      // 心跳红包 5-100 份
      form.count = Math.min(100, Math.max(5, form.count));
      form.money = 32
    } else if (newType === "specify") {
      form.count = form.recivers.length || 1;
      form.money = 32;
    } else {
      // 拼手气/平分 1-100 份
      form.count = Math.min(100, Math.max(1, form.count));
      form.money = 32
    }
    // 金额下限：猜拳 256，其余 32
    const min = newType === "rockPaperScissors" ? 256 : 32;
    form.money = Math.min(10240, Math.max(min, form.money));
  }
);

// 处理接收者变化
const handleReceiversChange = (value) => {
  if (form.type === "specify") {
    form.count = value.length;
  }
};

// 金额下限：猜拳红包 256，其余 32（上限 10240）
const moneyMin = computed(() =>
  form.type === "rockPaperScissors" ? 256 : 32
);
// 份数下限：心跳 5，其余 1；猜拳/专属不可改
const countMin = computed(() => (form.type === "heartbeat" ? 5 : 1));
const countDisabled = computed(
  () => form.type === "rockPaperScissors" || form.type === "specify"
);

// 税率：普通/拼手气/心跳 3%，专属 1%，猜拳 15%
const taxRate = computed(() =>
  form.type === "specify" ? 0.01 : form.type === "rockPaperScissors" ? 0.15 : 0.03
);
const taxedMoney = computed(() => Math.floor(form.money * (1 - taxRate.value)));
const moneyHint = computed(() => {
  const ratePercent = Math.round(taxRate.value * 100);
  const perShare = form.type === "average" || form.type === "specify";
  return `${perShare ? "每份" : "税后总额"}约 ${taxedMoney.value} 积分（含${ratePercent}%红包税）`;
});
const countHint = computed(() => {
  if (form.type === "rockPaperScissors") return "猜拳红包固定 1 个，不可修改";
  if (form.type === "specify")
    return `专属红包个数等于接收者人数（${form.recivers.length}）`;
  if (form.type === "heartbeat") return "心跳红包个数 5 - 100";
  return "";
});

const handleClose = () => {
  dialogVisible.value = false;
  Object.assign(form, {
    type: "random",
    msg: redPacketTypes[0].defaultMsg,
    money: 32,
    count: 2,
    recivers: [],
    gesture: 0,
  });
};

const handleSend = async () => {
  if (isSending.value) return;
  // 发送前校验（与 API 规则一致，先提示再提交）
  if (form.money < moneyMin.value || form.money > 10240) {
    ElMessage.warning(`红包积分须在 ${moneyMin.value} - 10240 之间`);
    return;
  }
  if (form.type === "specify" && !form.recivers.length) {
    ElMessage.warning("请选择专属红包接收者");
    return;
  }
  if (!countDisabled.value && (form.count < countMin.value || form.count > 100)) {
    ElMessage.warning(`红包个数须在 ${countMin.value} - 100 之间`);
    return;
  }
  // 心跳/猜拳红包可能扣除积分，必须明确告知风险并由用户确认后才提交 riskAccepted
  // if (form.type === "heartbeat" || form.type === "rockPaperScissors") {
  //   try {
  //     await ElMessageBox.confirm(
  //       form.type === "heartbeat"
  //         ? "心跳红包包含大额与负数份额，领取者可能被扣除积分。确认发送？"
  //         : "猜拳红包有胜负风险：领取者赢走金额，输则被扣除相同金额。确认发送？",
  //       "风险确认",
  //       {
  //         confirmButtonText: "确认发送",
  //         cancelButtonText: "取消",
  //         type: "warning",
  //       }
  //     );
  //   } catch {
  //     return;
  //   }
  // }
  isSending.value = true;
  try {
    emit("send", {
      ...form,
      // 猜拳红包固定 1 份，二次兜底
      count: form.type === "rockPaperScissors" ? 1 : form.count,
    });
    handleClose();
  } finally {
    isSending.value = false;
  }
};
</script>

<style scoped>
.red-packet-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.6);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 2000;
  backdrop-filter: blur(4px);
}

.red-packet-container {
  width: 380px;
  background: var(--card-bg);
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  overflow: hidden;
  animation: slide-up 0.3s ease-out;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
}

@keyframes slide-up {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.red-packet-header {
  background: linear-gradient(135deg, #ff4d4f 0%, #ff7875 100%);
  padding: 12px 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-icon {
  font-size: 20px;
  color: #fff;
}

.header-title {
  color: #fff;
  font-size: 16px;
  font-weight: 600;
}

.close-btn {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.3s;
}

.close-btn:hover {
  background: rgba(255, 255, 255, 0.3);
}

.close-btn i {
  color: #fff;
  font-size: 16px;
}

.red-packet-body {
  padding: 16px;
  overflow-y: auto;
}

.type-selector {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  margin-bottom: 16px;
}

.type-card {
  background: var(--hover-bg);
  border-radius: 8px;
  padding: 12px;
  cursor: pointer;
  transition: all 0.3s;
  border: 2px solid transparent;
}

.type-card:hover {
  background: var(--background-color);
}

.type-card.active {
  background: var(--background-color);
  border-color: #ff4d4f;
}

.type-card i {
  font-size: 20px;
  color: #ff4d4f;
  margin-bottom: 6px;
}

.type-name {
  display: block;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-color);
  margin-bottom: 2px;
}

.type-desc {
  display: block;
  font-size: 11px;
  color: var(--sub-text-color);
}

.form-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.form-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.item-label {
  width: 50px;
  font-size: 13px;
  color: var(--sub-text-color);
  flex-shrink: 0;
}

.gesture-selector {
  display: flex;
  gap: 8px;
}

.gesture-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px;
  background: var(--hover-bg);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.3s;
  border: 2px solid transparent;
}

.gesture-item:hover {
  background: var(--background-color);
}

.gesture-item.active {
  background: var(--background-color);
  border-color: #ff4d4f;
}

.gesture-icon {
  font-size: 24px;
}

.gesture-name {
  font-size: 12px;
  color: var(--sub-text-color);
}

.red-packet-footer {
  padding: 12px 16px;
  background: var(--hover-bg);
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  border-top: 1px solid var(--border-color);
}

.cancel-btn {
  padding: 8px 16px;
  font-weight: 500;
  border: none;
  background: var(--hover-bg);
  color: var(--sub-text-color);
  font-size: 13px;
}

.cancel-btn:hover {
  background: var(--background-color);
  color: var(--text-color);
}

.send-btn {
  padding: 8px 16px;
  font-weight: 500;
  background: linear-gradient(135deg, #ff4d4f 0%, #ff7875 100%);
  border: none;
  color: #fff;
  font-size: 13px;
}

.send-btn:hover {
  background: linear-gradient(135deg, #ff7875 0%, #ff9c9e 100%);
}

:deep(.el-input__wrapper) {
  padding: 0 8px;
}

:deep(.el-input-number) {
  width: 100%;
}

:deep(.el-input-number .el-input__wrapper) {
  padding: 0 8px;
}

:deep(.el-select) {
  width: 100%;
}

:deep(.el-input__inner) {
  height: 32px;
  line-height: 32px;
}

:deep(.el-input-number__decrease),
:deep(.el-input-number__increase) {
  width: 28px;
  height: 28px;
  line-height: 28px;
}
</style>
