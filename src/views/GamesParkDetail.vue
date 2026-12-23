<template>
  <div class="games-container">
    <div class="games-header">
      <div>
        <h2>{{ gamePark?.name }}</h2>
        <p class="subtitle">{{ gamePark?.description }}</p>
      </div>
      <div>
        <div class="wallet" v-if="gamePark?.ename !== 'cultivation'">
          <strong> {{ gameParkInfo?.coins || gameParkInfo?.wallet?.coins }}</strong>
          游园币
        </div>
      </div>
    </div>
    <div class="games-content">
      <ParkingConten v-if="gamePark?.ename =='parking'" :gameInfo="gameParkInfo" @actionSubmit="actionSubmit"
        @scopeChange="handleScopeChange" />
    </div>
    <div class="back-to-list" @click="goBack">
      <i class="fas fa-arrow-left"></i>
      <span>返回列表</span>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from "vue";
import { useRouter, useRoute } from "vue-router";
import { ElMessage } from "element-plus";
import { gamesApi } from "../api/games";
import ParkingConten from "../components/ParkingConten.vue";



const router = useRouter();
const route = useRoute();
const gamePark = ref(null)
const gameParkInfo = ref(null)
// 邻居空车位筛选：all=全部，following=我关注的
const parkingScope = ref('all')

// 切换筛选后重新获取游园信息
const handleScopeChange = (scope) => {
  parkingScope.value = scope;
  fetchGameParkInfo(route.query.ename);
};

// 获取游园信息
const fetchGameParkInfo = async (gameName) => {
  try {
    let query = gameName;
    if (gameName == 'cultivation') {
      query += '?facePalette=2';
    } else if (gameName == 'partners') {
      query += '?sort=following';
    } else if (gameName == 'parking' && parkingScope.value === 'following') {
      query += '?scope=following';
    }else if (gameName == 'parking' && parkingScope.value === 'next') {
      query += '?after='+gameParkInfo.value.next;
    }

    const response = await gamesApi.getGamesInfo(query);
    if (response.code === 0) {
      gameParkInfo.value = response.data;
    } else {
      console.error("获取游园信息失败:", response.message);
    }
  } catch (error) {
    console.error("请求游园信息时发生错误:", error);
  }
};

// 提交游戏行为
const actionSubmit = async ({ action, body }) => {
  try {
    const response = await gamesApi.getParkingAction(action, { ...body });
    if (response.code === 0) {
      // 成功处理逻辑
      console.log("操作成功:", response.data);
      // 刷新游戏信息
      fetchGameParkInfo(route.query.ename);
    } else {
      console.error("操作失败:", response.message);
      ElMessage.error(response.msg || response.message || "操作失败");
    }
  } catch (error) {
    console.error("请求操作时发生错误:", error);
    ElMessage.error("请求操作时发生错误");
  }
};

// 添加返回列表方法
const goBack = () => {
  router.back();
};

onMounted(() => {
  gamePark.value = route.query;
  fetchGameParkInfo(route.query.ename);
});

</script>

<style scoped>
.games-container {
  padding: 10px;
  height: 100%;
  background-color: var(--background-color);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  display: flex;
  flex-direction: column;
}

.games-header {
  padding: 16px;
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.04);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.games-header h2 {
  font-size: 24px;
  color: var(--text-color);
  margin: 0;
}

.subtitle {
  color: var(--sub-text-color);
  margin: 8px 0 0;
  font-size: 14px;
}

.games-content {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
}

.game-card {
  background: var(--card-bg);
  border-radius: 12px;
  padding: 1.25rem;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.04);
  margin-bottom: 20px;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  border: 1px solid var(--border-color);
  position: relative;
  overflow: hidden;
  max-width: 100%;
}

.game-card:hover {
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  border-color: var(--border-color);
}

.game-card-content {
  display: flex;
  align-items: center;
  gap: 16px;
  height: auto;
  max-width: 100%;
}

.game-logo {
  width: 56px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: var(--hover-bg);
  border-radius: 10px;
  padding: 8px;
  transition: all 0.3s ease;
}

.game-card:hover .game-logo {
  transform: scale(1.05);
  background: var(--border-color);
}

.game-logo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  border-radius: 6px;
}

.emoji-logo {
  font-size: 32px;
}

.game-info {
  flex: 1;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  min-width: 0;
  gap: 16px;
  max-width: 100%;
}

.game-info-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.game-title {
  font-size: 1.18rem;
  font-weight: 600;
  color: var(--text-color);
  margin: 0 0 4px 0;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.game-description {
  font-size: 0.98rem;
  color: var(--sub-text-color);
  margin: 0;
  line-height: 1.5;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  max-width: 100%;
}

.game-action {
  display: flex;
  align-items: center;
  margin: 0;
}

.game-action .el-button {
  font-size: 0.95rem;
  padding: 6px 14px;
  border-radius: 6px;
  transition: all 0.3s ease;
}

.game-action .el-button:hover {
  background: var(--hover-bg);
}

.game-action .el-icon {
  margin-left: 4px;
  transition: transform 0.3s ease;
}

.game-card:hover .game-action .el-icon {
  transform: translateX(4px);
}

@media (max-width: 768px) {
  .game-card {
    padding: 1rem;
    height: 160px;
  }

  .game-card-content {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }

  .game-info {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }

  .game-description {
    max-width: 100%;
    white-space: normal;
  }

  .emoji-logo {
    font-size: 28px;
  }

  .game-action .el-button {
    font-size: 0.85rem;
    padding: 4px 10px;
  }

}

.back-to-list {
  position: fixed;
  right: 32px;
  bottom: 32px;
  background: var(--primary-color);
  color: #fff;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(255, 152, 0, 0.2);
  transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  z-index: 1000;
  overflow: hidden;
  will-change: width, border-radius, transform;
}

.back-to-list:hover {
  width: 120px;
  border-radius: 24px;
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(255, 152, 0, 0.3);
}

.back-to-list i {
  font-size: 20px;
  transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  transform-origin: center;
}

.back-to-list span {
  font-size: 14px;
  font-weight: 500;
  opacity: 0;
  width: 0;
  white-space: nowrap;
  transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  transform: translateX(-10px);
}

.back-to-list:hover span {
  opacity: 1;
  width: auto;
  margin-left: 6px;
  transform: translateX(0);
}

.back-to-list:hover i {
  font-size: 16px;
  transform: scale(0.9);
}

.back-to-list:active {
  transform: translateY(0);
  box-shadow: 0 2px 8px rgba(255, 152, 0, 0.2);
}

.wallet {
  background: #cee5f5;
  color: #a2a3a3;
  border-radius: 24px;
  padding: 8px 14px;
  font-size: 13px;
}

.coin-icon {
  height: 16px;
  width: 16px;
  font-size: 14px;
  cursor: pointer;
  transition: color 0.2s ease;
}
</style>
