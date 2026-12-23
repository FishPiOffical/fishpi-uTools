<template>
  <div class="games-container">
    <div class="games-header">
      <h2>游园</h2>
      <p class="subtitle">给摸鱼时间，添点乐趣。！</p>
    </div>
    <div class="games-content">
      <el-row :gutter="8">
        <el-col :xs="24" :sm="12" :md="8" :lg="6" v-for="game in games" :key="game.ename">
          <div class="game-card" @click="openGame(game)">
            <div class="game-card-content">
              <div class="game-logo">
                <img v-if="!game.logo.startsWith('emoji:')" :src="game.logo" :alt="game.name" />
                <span v-else class="emoji-logo">{{
                  game.logo.replace("emoji:", "")
                }}</span>
              </div>
              <div class="game-info">
                <div class="game-info-main">
                  <h3 class="game-title">《{{ game.name }}》</h3>
                  <p class="game-description">{{ game.description }}</p>
                </div>
                <div class="game-action">
                  <el-button :type="game.isPlay?'primary':'info'" :displayed="!game.isPlay" text>
                    查看详情
                    <el-icon class="el-icon--right">
                      <ArrowRight />
                    </el-icon>
                  </el-button>
                </div>  
              </div>
            </div>
          </div>
        </el-col>
      </el-row>
    </div>
  </div>
</template>

<script setup>
import { ref } from "vue";
import { ArrowRight } from "@element-plus/icons-vue";
import { useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";

const router = useRouter(); // 获取router实例

const games = ref([
  {
    name: "灵宠修仙",
    ename: "cultivation",
    description:
      "携宠巡猎，炼丹破境，渡劫飞升。",
    logo: "https://file.fishpi.cn/yui/files/2026/11/30/275018.webp",
    isPlay: false,
  },
  {
    name: "宠物家园",
    ename: "pet",
    description:
      "领养、喂养，陪宠物一起长大。",
    logo: "https://file.fishpi.cn/yui/files/2026/11/13/271705.webp",
    isPlay: false,

  },
  {
    name: "抢搭子",
    ename: "partners",
    description:
      "请鱼友搭班，一起赚游园币。",
    logo: "emoji:🤝",
    isPlay: false,

  },
  {
    name: "抢车位",
    ename: "parking",
    description:
      "开车串门，去鱼友家停车赚币。",
    logo: "https://file.fishpi.cn/yui/files/2026/12/01/275453.webp",
    isPlay: true,
  },
]);

const openGame = (game) => {
  if (game.ename == "cultivation" || game.ename == "pet" || game.ename == "partners") {
    ElMessageBox.confirm("功能开发中，请耐心等待", "提示", {
      confirmButtonText: "前往网页端",
      cancelButtonText: "取消",
      type: "warning",
    }).then(() => {
      utools.shellOpenExternal("https://new.fishpi.cn/games");
      // 确定按钮点击事件
    }).catch(() => {
      // 取消按钮点击事件
    });
    return;

  }
  router.push({ path: `/gamespark/detail`, query: { ...game } }); // 注意这里的路径，需要包含/home

};
</script>

<style scoped>
.games-container {
  padding: 20px;
  height: 100%;
  background-color: var(--background-color);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  display: flex;
  flex-direction: column;
}

.games-header {
  margin-bottom: 24px;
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
  padding: 16px 0;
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
  object-fit: cover;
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
</style>
