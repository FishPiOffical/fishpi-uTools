<template>
  <div class="post-detail-container" ref="containerRef">
    <div v-if="loading" class="loading">
      <div class="loading-spinner"></div>
      <span>加载中...</span>
    </div>
    <div v-else-if="error" class="error-tip">
      <i class="fas fa-exclamation-circle"></i>
      <span>加载失败：{{ error.message }}</span>
    </div>
    <div v-else-if="!article" class="empty-tip">
      <i class="fas fa-box-open"></i>
      <span>帖子不存在或已删除</span>
    </div>
    <!-- 内容区域 -->
    <div v-else class="post-content-area">
      <h1 class="post-detail-title">{{ article.articleTitle }}</h1>

      <div class="post-detail-meta">
        <img :src="article.articleAuthorThumbnailURL48" :alt="article.articleAuthorName" class="author-avatar" />
        <div class="meta-info">
          <span class="author-name">{{ article.articleAuthorName }}</span>
          <span class="publish-time">{{ article.timeAgo }} 发布</span>
          <span class="view-count"><i class="fas fa-eye"></i>
            {{
              article.articleViewCntDisplayFormat || article.articleViewCount
            }}
            阅读</span>
          <span class="comment-count"><i class="fas fa-comments"></i>
            {{ article.articleCommentCount }} 评论</span>
        </div>
      </div>

      <div class="post-detail-content" v-html="article.articleContent || article.articlePreviewContent"
        @click="handleContentClick"></div>

      <div class="article-reactions">
        <EmojiReactionBar
          :summary="article.reactionSummary"
          @react="handleReactArticle"
        />
      </div>
      <!-- 打赏区 articleRewardContent -->
      <div class="post-reward-content" v-if="article.rewarded" v-html="article.articleRewardContent"
        @click="handleRewardContentClick">
      </div>
      <div class="post-reward-content"
        v-else-if="article.articleRewardContent !== '\n' && article.articleRewardContent !== '' && article.articleRewardPoint > 0">
        <span><a href="javascript:;" @click="handleRewad"> 打赏 </a>{{ article.articleRewardPoint }} 积分后可见</span>
      </div>
      <!-- 文章操作栏 -->
      <div class="article-actions-bar">
        <div class="action-group">
          <button class="action-btn" :class="{ active: article.articleVote == 0 }" @click="handleUpvote">
            <i class="fas fa-thumbs-up"></i>
            <span>{{ article.articleGoodCnt || 0 }} 点赞</span>
          </button>
          <button class="action-btn" :class="{ active: article.thanked }" @click="handleThank">
            <i class="fas fa-heart"></i>
            <span>{{ article.articleThankCnt || 0 }} 感谢</span>
          </button>
          <button class="action-btn"
            v-if="article.articleRewardContent !== '/n' && article.articleRewardContent !== '' && article.articleRewardPoint > 0"
            :class="{ active: article.rewarded }" @click="handleRewad">
            <i class="fas fa-yen"></i>
            <span>{{ article.rewardedCnt || 0 }} 打赏</span>
          </button>
        </div>
      </div>

      <!-- TODO: 评论区域 -->
      <div class="comments-area">
        <div class="comments-header">
          <h3>评论</h3>
        </div>

        <!-- 评论列表 -->
        <div v-if="commentLoading" class="comment-loading">
          <div class="loading-spinner"></div>
          <span>加载评论中...</span>
        </div>

        <div v-else-if="commentError" class="comment-error">
          <i class="fas fa-exclamation-circle"></i>
          <span>加载评论失败：{{ commentError.message }}</span>
        </div>

        <div v-else-if="!comments || comments.length === 0" class="empty-comments">
          暂无评论
        </div>

        <template v-else>
          <div class="comment-list">

            <CommentItem v-for="comment in comments" :key="comment.oId" :comment="comment" :depth="0" />
          </div>
        </template>
      </div>

      <!-- 评论弹窗 -->
      <el-dialog v-model="showCommentDialog" :title="replyTo
        ? `回复 @${replyTo.commentAuthorNickName ?
          replyTo.commentAuthorNickName + ' (' + replyTo.commentAuthorName + ')' :
          replyTo.commentAuthorName
        }`
        : '发表评论'
        " width="500px" :close-on-click-modal="false" @open="handleDialogOpen" @close="handleDialogClose">
        <div class="comment-dialog-content">
          <div ref="commentInput" class="comment-input" contenteditable="true" @input="handleCommentInput"
            @keydown="handleCommentKeydown" :placeholder="replyTo ? `` : '友善地留下一条评论吧 :)'" autofocus></div>
          <div class="comment-options">
            <label class="comment-option">
              <input type="checkbox" v-model="commentAnonymous" />
              <span>匿名评论</span>
            </label>
            <label class="comment-option">
              <input type="checkbox" v-model="commentVisible" />
              <span>仅楼主可见</span>
            </label>
          </div>
        </div>

        <template #footer>
          <div class="dialog-footer">
            <div class="left-actions">
              <div class="emoji-icon-wrapper">
                <i class="fas fa-smile icon" @click="openEmojiPicker"></i>
                <EmojiPicker :visible="showEmojiPicker" @select="handleEmojiSelect" @close="showEmojiPicker = false" />
              </div>
              <i class="fas fa-image icon" @click="openImagePicker"></i>
            </div>
            <div class="right-actions">
              <button v-if="replyTo" class="cancel-reply-btn" @click="cancelReply">
                取消回复
              </button>
              <button class="submit-comment-btn" :disabled="!commentContent.trim() || isSubmitting"
                @click="submitComment">
                {{ isSubmitting ? "提交中..." : "发表评论" }}
              </button>
            </div>
          </div>
        </template>
      </el-dialog>
    </div>
  </div>
  <!-- 添加返回按钮 -->
  <div class="back-to-list" @click="goBack">
    <i class="fas fa-arrow-left"></i>
    <span>返回列表</span>
  </div>
  <!-- 添加写评论悬浮按钮 -->
  <div class="write-comment" @click="showCommentDialog = true">
    <i class="fas fa-edit"></i>
    <span>写评论</span>
  </div>
  <!-- 图片预览组件（旧方案：站内 Lightbox） -->
  <vue-easy-lightbox
    :visible="previewVisible"
    :imgs="previewImages"
    :index="previewIndex"
    @hide="previewVisible = false"
  />
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch, nextTick, reactive, computed, provide } from "vue";
import { useRoute, useRouter } from "vue-router";
import { articleApi } from "../api";
import { ElMessage, ElMessageBox } from "element-plus";
import { onBeforeRouteLeave } from "vue-router";
import VueEasyLightbox from "vue-easy-lightbox";
import { userApi } from "../api";
import EmojiPicker from "../components/EmojiPicker.vue";
import EmojiReactionBar from "../components/EmojiReactionBar.vue";
import CommentItem from "../components/CommentItem.vue";
import { useUserStore } from "../stores/user";
import wsManager from "../utils/websocket";

const userStore = useUserStore();
// 防抖函数
const debounce = (func, wait) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};

const route = useRoute();
const router = useRouter();
const article = ref(null);
const loading = ref(true);
const error = ref(null);
const containerRef = ref(null);

// 评论相关状态
const comments = ref([]);
const commentLoading = ref(false);
const commentError = ref(null);
const commentContent = ref("");
const replyTo = ref(null);
const isSubmitting = ref(false);
const commentAnonymous = ref(false);
const commentVisible = ref(false);

// 添加评论弹窗控制变量
const showCommentDialog = ref(false);

const commentInput = ref(null);

// 图片预览（旧方案）
const previewVisible = ref(false);
const previewImages = ref([]);
const previewIndex = ref(0);

// 文章页频道（/article-channel）连接 ID
const articleChannelConnectionId = ref("");

// 添加缺失的变量
const showEmojiPicker = ref(false);
const emojiMap = reactive({});

// 评论区：当前打开的“贴表情”面板（同一时间只开一个）
const openCommentReactionPickerId = ref(null);
const toggleCommentReactionPicker = (commentId) => {
  openCommentReactionPickerId.value =
    openCommentReactionPickerId.value === commentId ? null : commentId;
};
// 滚动定位到评论/回复（通知深链 ?commentId=）
const scrollToComment = (cId) => {
  nextTick(() => {
    const el = Array.from(
      document.querySelectorAll("[data-comment-id]")
    ).find((n) => n.getAttribute("data-comment-id") === String(cId));
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });
};

const fetchArticleDetail = async () => {
  const articleId = route.params.id;
  const commentId = route.query.commentId ?? undefined;
  console.log('帖子详情中查看oid:', commentId)
  if (!articleId) {
    error.value = new Error("未提供帖子ID");
    loading.value = false;
    return;
  }

  try {
    loading.value = true;
    error.value = null;
    const response = await articleApi.getArticleDetail(articleId);
    if (response.code === 0 && response.data && response.data.article) {
      article.value = response.data.article;
      // 连接文章页频道，接收 emoji reaction 增量
      connectArticleChannel(article.value.oId);
      // 文章加载完成后立即获取评论
      await fetchComments();
      // 通知深链：定位到指定评论/回复
      if (commentId) scrollToComment(commentId);
    } else {
      error.value = new Error(response.msg || "获取帖子详情失败");
      article.value = null;
    }
  } catch (err) {
    console.error("获取帖子详情失败:", err);
    error.value = new Error("网络请求失败");
    article.value = null;
  } finally {
    loading.value = false;
  }
};

// article.changed 信号（v3 只发变更信号不带内容）：重读文章与评论状态
const refreshArticleState = async () => {
  try {
    const response = await articleApi.getArticleDetail(route.params.id);
    if (response.code === 0 && response.data && response.data.article) {
      article.value = response.data.article;
    }
    await fetchComments();
  } catch (e) {
    console.warn("刷新文章状态失败:", e);
  }
};

const connectArticleChannel = async (articleId) => {
  if (!articleId) return;
  const connectionId = `article-${articleId}`;
  articleChannelConnectionId.value = connectionId;
  try {
    await wsManager.connect("wss://fishpi.cn/api/v3/realtime", {
      connectionId,
      channel: "article",
      params: { articleId },
    });
    wsManager.on("message", handleArticleChannelMessage, connectionId);
  } catch (e) {
    // 静默失败：不影响页面正常使用
    console.warn("article-channel 连接失败：", e);
  }
};

const handleArticleChannelMessage = (data) => {
  if (!data || !data.type) return;

  if (data.type === "articleChanged") {
    refreshArticleState();
    return;
  }

  if (data.type === "articleReaction") {
    if (article.value && data.articleId === article.value.oId) {
      article.value.reactionSummary =
        data.summary || article.value.reactionSummary || [];
      if (data.actorUserId === userStore.userInfo?.userId) {
        article.value.currentUserReaction = data.actorReaction || "";
      }
    }
    return;
  }

  if (data.type === "commentReaction") {
    const commentId = data.commentId;
    if (!commentId) return;

    // 递归查找任意深度的评论/回复（多级回复树）
    const findCommentInTree = (list, id) => {
      for (const c of list || []) {
        if (c.oId === id) return c;
        const hit = findCommentInTree(c.replies, id);
        if (hit) return hit;
      }
      return null;
    };
    const target = findCommentInTree(comments.value, commentId);
    if (target) {
      target.reactionSummary = data.summary || target.reactionSummary || [];
      if (data.actorUserId === userStore.userInfo?.userId) {
        target.currentUserReaction = data.actorReaction || "";
      }
    }
  }
};

onUnmounted(() => {
  if (articleChannelConnectionId.value) {
    wsManager.close(articleChannelConnectionId.value);
  }
});

const handleReactArticle = async (value) => {
  if (!article.value?.oId || !value) return;
  try {
    const res = await articleApi.reactToArticle(article.value.oId, value);
    if (res.code === 0 && res.data) {
      article.value.reactionSummary = res.data.summary || [];
      article.value.currentUserReaction = res.data.currentUserReaction || "";
    }
  } catch (e) {
    ElMessage.error(e?.message || "贴 emoji 失败");
  }
};

const handleReactComment = async (comment, value) => {
  if (!comment?.oId || !value) return;
  try {
    const res = await articleApi.reactToComment(comment.oId, value);
    if (res.code === 0 && res.data) {
      comment.reactionSummary = res.data.summary || [];
      comment.currentUserReaction = res.data.currentUserReaction || "";
    }
  } catch (e) {
    ElMessage.error(e?.message || "贴 emoji 失败");
  }
};

// 获取评论列表
const fetchComments = async () => {
  if (!article.value) return;

  try {
    commentLoading.value = true;
    commentError.value = null;
    const response = await articleApi.getArticleComments(article.value.oId);
    if (response.code === 0) {
      // 处理评论数据，按 parentId 挂到直接父评论下形成多级回复树
      const commentsMap = new Map(); // 顶层评论
      const byId = new Map(); // 全量索引：归类时查找父评论用
      const commentsData = response.data.articleComments || [];

      // 先处理所有评论
      commentsData.forEach((comment) => {
        const entry = {
          ...comment,
          replies: [],
        };
        commentsMap.set(comment.oId, entry);
        byId.set(comment.oId, entry);
      });

      // 再按 parentId 挂到直接父评论下（多级嵌套）
      commentsData.forEach((comment) => {
        const parentId = comment.commentOriginalCommentId;
        if (!parentId) return;
        const parent = byId.get(parentId);
        // 父评论缺失（已删除）或自引用时保持顶层展示
        if (!parent || parent.oId === comment.oId) return;
        // 防御脏数据成环：沿父链上溯若遇到自己则不挂载（保持顶层）
        let p = parent;
        let guard = 0;
        while (p && guard++ < commentsData.length) {
          if (p.oId === comment.oId) return;
          p = byId.get(p.commentOriginalCommentId);
        }
        parent.replies.push(byId.get(comment.oId));
        commentsMap.delete(comment.oId); // 从主评论列表中移除
      });

      // 顶层按时间倒序，每级回复按时间正序（递归到任意深度）
      const sortReplies = (list) => {
        list.sort(
          (a, b) => new Date(a.commentCreateTime) - new Date(b.commentCreateTime)
        );
        list.forEach((c) => sortReplies(c.replies));
      };
      const sortedComments = Array.from(commentsMap.values()).sort((a, b) => {
        return new Date(b.commentCreateTime) - new Date(a.commentCreateTime);
      });
      sortedComments.forEach((comment) => sortReplies(comment.replies));

      // 更新响应式数据
      comments.value = sortedComments;
      console.log("评论数据:", comments.value);
    } else {
      commentError.value = new Error(response.msg || "获取评论失败");
    }
  } catch (err) {
    console.error("获取评论失败:", err);
    commentError.value = new Error("网络请求失败");
  } finally {
    commentLoading.value = false;
  }
};

// 处理点赞
const handleUpvote = async () => {
  if (!article.value) return;
  if (userStore.userInfo.userRole == '新手') {
    openHtmlMessageBox({
      title: "提示",
      message: `新人没有点赞权限，请先提升用户等级` +
        `,详情点击：<a href="https://fishpi.cn/article/1630569106133"  target="_blank">新人手册</a>`,
      showConfirmButton: true,
      confirmButtonText: '知道了',
    })
    return;
  }
  try {
    const response = await articleApi.upvoteArticle(article.value.oId);
    if (response.code === 0) {
      if (response.type === -1) {
        // 点赞成功
        article.value.articleVote = 0;
        article.value.articleGoodCnt = (article.value.articleGoodCnt || 0) + 1;
        ElMessage.success("点赞成功");
      } else if (response.type === 0) {
        // 取消点赞
        article.value.articleVote = -1;
        article.value.articleGoodCnt = Math.max(
          0,
          (article.value.articleGoodCnt || 0) - 1
        );
        ElMessage.success("已取消点赞");
      }
    } else {
      ElMessage.error(response.msg || "操作失败");
    }
  } catch (err) {
    if (err.status && err.status === 403) {
      ElMessage.error("您没有权限进行此操作");
    } else {
      console.error("点赞操作失败:", err);
    }
  }
};

// 处理感谢
const handleThank = async () => {
  if (article.value.thanked) {
    ElMessage.info("您已经感谢过该帖子");
    return;
  }

  ElMessageBox.confirm(
    '感谢帖子将消耗您20积分，是否继续？',
    '确认感谢',
    {
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      type: 'warning',
    }
  ).then(async () => {
    // 用户确认感谢
    try {
      const response = await articleApi.thankArticle(article.value.oId);
      if (response.code === 0) {
        // 感谢成功
        article.value.thanked = true;
        article.value.thankedCnt = (article.value.thankedCnt || 0) + 1;
        ElMessage.success("感谢成功");
      } else {
        ElMessage.error(response.msg || "操作失败");
      }
    } catch (err) {
      console.error("感谢操作失败:", err);
    }
  }).catch(() => {
    // 用户取消感谢
  });
};

// 处理打赏
const handleRewad = async () => {
  if (!article.value) return;
  // 如果已经感谢过,则不做任何操作
  if (article.value.rewarded) {
    return;
  }
  // 用户确认打赏
  ElMessageBox.confirm(
    `打赏将消耗您${article.value.articleRewardPoint}积分，是否继续？`,
    '确认打赏',
    {
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      type: 'warning',
    }
  ).then(async () => {
    try {
      const response = await articleApi.rewardArticle(article.value.oId);
      if (response.code === 0) {
        // 打赏成功
        article.value.rewarded = true;
        article.value.rewardedCnt = (article.value.rewardedCnt || 0) + 1;
        ElMessage.success("打赏成功");
      } else {
        ElMessage.error(response.msg || "操作失败");
      }
    } catch (err) {
      console.error("打赏操作失败:", err);
    }
  }).catch(() => {
    // 用户取消打赏
  });
};


// 异步加载表情数据
const fetchEmotions = async () => {
  try {
    const apiKey = request.getApiKey()
    const res = await articleApi.emotions(apiKey)
    if (res.code === 0) {
      // 清空现有 emojiMap
      Object.keys(emojiMap).forEach(key => delete emojiMap[key])
      // 更新 emojiMap
      res.data.forEach(item => {
        const key = Object.keys(item)[0]
        emojiMap[key] = item[key]
      })
      console.log('表情数据加载成功:', emojiMap)
    } else {
      console.error('加载表情失败:', res.msg)
    }
  } catch (error) {
    console.error('加载表情失败:', error)
  }
}

// 处理 emojiTail 点击事件
const handleEmojiTailClick = () => {
  if (typeof utools !== 'undefined' && utools.shellOpenExternal) {
    utools.shellOpenExternal('https://fishpi.cn/settings/function')
  } else {
    console.warn('uTools 不可用，使用默认浏览器打开')
    window.open('https://fishpi.cn/settings/function', '_blank')
  }
}

// 打开带 HTML 内容的 MessageBox，并拦截其中的 <a> 点击（使用 utools 或 window.open）
const openHtmlMessageBox = (options) => {
  // 确保启用 HTML 渲染
  const opts = Object.assign({}, options, { dangerouslyUseHTMLString: true });
  const promise = ElMessageBox(opts);

  // 等待 DOM 渲染后，绑定点击处理器到最新的 message box
  setTimeout(() => {
    const boxes = document.querySelectorAll('.el-message-box');
    const box = boxes[boxes.length - 1];
    if (!box) return;
    // 防止多次绑定
    if (box._linkHandlerAdded) return;
    box._linkHandlerAdded = true;

    box.addEventListener('click', (e) => {
      const target = e.target;
      if (!target) return;
      // 向上寻找最近的 a 标签
      const a = (target instanceof Element) ? target.closest('a') : null;
      if (a) {
        e.preventDefault();
        const href = a.getAttribute('href') || a.href;
        if (href && !href.startsWith('javascript:')) {
          if (typeof utools !== 'undefined' && utools.shellOpenExternal) {
            try {
              utools.shellOpenExternal(href);
            } catch (err) {
              window.open(href, '_blank');
            }
          } else {
            window.open(href, '_blank');
          }
        }
      }
    });
  }, 50);

  return promise;
};

// 创建一个返回 Promise 的防抖函数
const debounceFn = debounce((callback) => {
  return new Promise((resolve, reject) => {
    try {
      // 执行回调并解析结果
      const result = callback();
      resolve(result);
    } catch (error) {
      reject(error);
    }
  });
}, 50);

// 异步获取用户列表
const fetchUsers = async (key) => {
  try {
    const res = await articleApi.users({ name: key });
    if (res.code === 0) {
      const atUsers = res.data.map(user => ({
        value: `@${user.userName} `,
        html: `<img src="${user.userAvatarURL48}" style="width: 24px; height: 24px; vertical-align: middle; margin-right: 8px;" />${user.userName}`
      }));
      if (key === '') {
        atUsers.push({
          value: '@participants ',
          html: `<img src="https://fishpi.cn/images/user-thumbnail.png" style="width: 24px; height: 24px; vertical-align: middle; margin-right: 8px;" />参与者`
        });
      }
      return atUsers;
    } else {
      ElMessage.error(res.msg || '获取用户列表失败');
      return [];
    }
  } catch (error) {
    console.error('获取用户列表失败:', error);
    ElMessage.error('获取用户列表失败');
    return [];
  }
};


// 初始化markdown编辑器
const initVditor = async () => {
  // 不再需要初始化 Vditor
  return;
};

// 新增：打开图片选择器
const openImagePicker = () => {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.onchange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      try {
        ElMessage.info("正在上传图片...");
        const response = await userApi.uploadImage(file);
        if (response.code === 0 && response.data) {
          const imageUrl = Object.values(response.data.succMap)[0];
          if (imageUrl) {
            // 参考 RoomChatInput 的做法，直接插入图片元素
            insertImageToComment(imageUrl);
            ElMessage.success("图片上传成功");
          }
        } else {
          ElMessage.error('图片上传失败');
        }
      } catch (error) {
        console.error('图片上传失败:', error);
        ElMessage.error('图片上传失败，请稍后重试');
      }
    }
  };
  input.click();
};

// 新增：插入图片到评论输入框
const insertImageToComment = (imageUrl) => {
  const inputContent = commentInput.value;
  if (inputContent) {
    // 创建图片元素
    const img = document.createElement('img');
    img.src = imageUrl;
    img.style.maxWidth = '120px';
    img.style.verticalAlign = 'middle';
    img.style.margin = '0 4px';
    img.style.objectFit = 'contain';
    img.style.cursor = 'pointer';

    // 在光标位置插入图片
    const currentContent = inputContent.innerHTML;
    inputContent.innerHTML = currentContent + img.outerHTML;

    // 更新输入框内容
    commentContent.value = inputContent.innerHTML;

    // 保持焦点并将光标移到末尾
    inputContent.focus();
    const range = document.createRange();
    const sel = window.getSelection();
    range.selectNodeContents(inputContent);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  }
};

// 新增：处理表情选择并插入到输入框
const handleEmojiSelect = (emoji) => {
  if (typeof emoji === 'string') {
    const trimmed = emoji.trim()
    const isUrl = /^https?:\/\//i.test(trimmed)
    if (isUrl) {
      // 插入图片元素
      insertImageToComment(trimmed);
    } else {
      // 插入普通表情文本
      const inputContent = commentInput.value;
      if (inputContent) {
        const currentContent = inputContent.innerHTML;
        inputContent.innerHTML = currentContent + trimmed;
        commentContent.value = inputContent.innerHTML;

        // 保持焦点并将光标移到末尾
        inputContent.focus();
        const range = document.createRange();
        const sel = window.getSelection();
        range.selectNodeContents(inputContent);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }
    showEmojiPicker.value = false
  } else if (emoji && typeof emoji === 'object') {
    // 选择了表情包：插入封面图
    const cover = emoji.cover || ''
    if (cover) {
      insertImageToComment(cover);
    }
    showEmojiPicker.value = false
  } else {
    showEmojiPicker.value = false
  }
}

// 新增：打开/关闭表情选择
const openEmojiPicker = () => {
  showEmojiPicker.value = !showEmojiPicker.value
}

// 新增：处理评论输入
const handleCommentInput = (e) => {
  commentContent.value = e.target.innerHTML;
}

// 新增：处理评论按键
const handleCommentKeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    submitComment();
  }
}

// 处理评论点赞
const handleCommentUpvote = async (comment) => {
  if (userStore.userInfo.userRole == '新手') {
    openHtmlMessageBox({
      title: "提示",
      message: `新人没有点赞权限，请先提升用户等级` +
        `，详情点击：<a href="https://fishpi.cn/article/1630569106133"  target="_blank">新人手册</a>`,
      showConfirmButton: true,
      confirmButtonText: '知道了',
    })
    return;
  }
  try {
    const response = await articleApi.upvoteComment(comment.oId);
    if (response.code === 0) {
      if (response.type === -1) {
        // 点赞成功
        comment.commentVote = 1;
        comment.commentGoodCnt = (comment.commentGoodCnt || 0) + 1;
        ElMessage.success("点赞成功");
      } else if (response.type === 0) {
        // 取消点赞
        comment.commentVote = 0;
        comment.commentGoodCnt = Math.max(0, (comment.commentGoodCnt || 0) - 1);
        ElMessage.success("已取消点赞");
      }
    } else {
      ElMessage.error(response.msg || "操作失败");
    }
  } catch (err) {
    console.error("点赞操作失败:", err);
  }
};

// 处理评论感谢
const handleCommentThank = async (comment) => {
  // 已感谢过直接返回：防重复必须在扣费请求之前拦截
  if (comment.commentThankStatus === 1) {
    ElMessage.info("你已经感谢过这条评论了");
    return;
  }
  ElMessageBox.confirm(
    '感谢评论将消耗您15积分，是否继续？',
    '确认感谢',
    {
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      type: 'warning',
    }
  ).then(async () => {
    // 用户确认感谢
    try {
      const response = await articleApi.thankComment(comment.oId);
      if (response.code === 0) {
        // 感谢成功
        comment.commentThankStatus = 1;
        comment.commentThankCnt = (comment.commentThankCnt || 0) + 1;
        ElMessage.success("感谢成功");
      } else {
        ElMessage.error(response.msg || "操作失败");
      }
    } catch (err) {
      console.error("感谢操作失败:", err);
    }
  }).catch(() => {
    // 用户取消感谢
  });

};

// 提交评论
const submitComment = async () => {
  if (!article.value || !commentContent.value.trim()) return;

  try {
    isSubmitting.value = true;
    const params = {
      articleId: article.value.oId,
      commentContent: commentContent.value.trim(),
      commentAnonymous: commentAnonymous.value,
      commentVisible: commentVisible.value,
    };

    if (replyTo.value) {
      params.commentOriginalCommentId = replyTo.value.oId;
    }

    const response = await articleApi.postComment(params);
    if (response.code === 0) {
      ElMessage.success(replyTo.value ? "回复成功" : "评论成功");
      commentContent.value = "";
      if (commentInput.value) {
        commentInput.value.innerHTML = "";
      }
      replyTo.value = null;
      commentAnonymous.value = false;
      commentVisible.value = false;
      showCommentDialog.value = false; // 关闭弹窗
      // 重新获取评论列表
      await fetchComments();
      // 更新文章评论数
      article.value.articleCommentCount =
        (article.value.articleCommentCount || 0) + 1;
    } else {
      ElMessage.error(response.msg || "评论失败");
    }
  } catch (err) {
    console.error("评论失败:", err);
    ElMessage.error("评论失败，请稍后重试");
  } finally {
    isSubmitting.value = false;
  }
}

// 添加返回列表方法
const goBack = () => {
  console.log("点击返回按钮");
  router.back();
};

// 添加路由离开守卫
onBeforeRouteLeave((to, from, next) => {
  console.log("离开帖子详情页", to.path);
  next();
});

// 修改 showCommentDialog 的监听
// 修改 showCommentDialog 的监听
watch(showCommentDialog, (newVal) => {
  if (newVal) {
    // 确保在下一个 tick 后聚焦
    nextTick(() => {
      setTimeout(() => {
        commentInput.value?.focus();
      }, 100);
    });
  }
});

// 处理回复
const handleReply = (comment) => {
  replyTo.value = comment;
  showCommentDialog.value = true;
  // 确保在下一个 tick 后聚焦
  nextTick(() => {
    setTimeout(() => {
      commentInput.value?.focus();
    }, 100);
  });
};

// 递归评论组件 CommentItem 的共享上下文（provide/inject，递归子级直接注入）
provide("commentContext", {
  articleAuthorId: computed(() => article.value?.articleAuthorId),
  openPickerId: openCommentReactionPickerId,
  togglePicker: toggleCommentReactionPicker,
  setPicker: (id) => {
    openCommentReactionPickerId.value = id;
  },
  onReply: handleReply,
  onUpvote: handleCommentUpvote,
  onThank: handleCommentThank,
  onReact: handleReactComment,
});

// 取消回复
const cancelReply = () => {
  replyTo.value = null;
  commentContent.value = "";
  showCommentDialog.value = false; // 关闭弹窗
};

// 处理弹窗打开
const handleDialogOpen = async () => {
  // 不再需要初始化 Vditor
}

// 处理弹窗关闭
const handleDialogClose = () => {
  replyTo.value = null;
  commentContent.value = "";
  if (commentInput.value) {
    commentInput.value.innerHTML = "";
  }
  commentAnonymous.value = false;
  commentVisible.value = false;
  showEmojiPicker.value = false;
};

// 添加路由离开守卫
onBeforeRouteLeave((to, from, next) => {
  console.log("离开帖子详情页", to.path);
  next();
});

// 修改 showCommentDialog 的监听
watch(showCommentDialog, (newVal) => {
  if (newVal) {
    // 确保在下一个 tick 后聚焦
    nextTick(() => {
      setTimeout(() => {
        commentInput.value?.focus();
      }, 100);
    });
  }
});

// 处理图片点击
const handleImageClick = (e) => {
  if (e.target.tagName === "IMG") {
    const imgSrc = e.target.src;
    const allImages = Array.from(
      document.querySelectorAll(".post-detail-content img")
    ).map((img) => ({
      src: img.src,
    }));
    previewIndex.value = allImages.findIndex((img) => img.src === imgSrc);
    previewImages.value = allImages;
    previewVisible.value = true;
  }
};

// 处理链接点击
const handleLinkClick = (e) => {
  if (e.target.tagName === "A") {
    e.preventDefault();
    const url = e.target.href;
    // 使用系统默认浏览器打开链接
    utools.shellOpenExternal(url);
  }
};

// 处理打赏区内容点击（包括链接跳转）
const handleRewardContentClick = (e) => {
  // 如果是链接，则处理跳转
  if (e.target.tagName === "A") {
    e.preventDefault();
    const url = e.target.href;
    // 排除 javascript: 链接
    if (url && !url.startsWith('javascript:')) {
      // 使用系统默认浏览器打开链接
      if (typeof utools !== 'undefined' && utools.shellOpenExternal) {
        utools.shellOpenExternal(url);
      } else {
        window.open(url, '_blank');
      }
    }
  }
};

// 修改文章内容的点击事件处理
const handleContentClick = (e) => {
  handleImageClick(e);
  handleLinkClick(e);
};

onMounted(() => {
  fetchArticleDetail();
});

// 监听路由变化
watch(
  () => route.params.id,
  (newId, oldId) => {
    if (newId !== oldId && newId) {
      // 重置状态和数据
      article.value = null;
      loading.value = true;
      error.value = null;

      fetchArticleDetail();
    }
  }
);
</script>

<style scoped>
.post-reward-content {
  padding: 15px 15px 41px 15px;
  background-image: -webkit-gradient(linear, 0 0, 100% 100%, color-stop(0.25, rgba(255, 255, 255, 0.9)), color-stop(0.25, transparent), color-stop(0.5, transparent), color-stop(0.5, rgba(255, 255, 255, 0.9)), color-stop(0.75, rgba(255, 255, 255, 0.9)), color-stop(0.75, transparent), to(transparent));
  background-image: -o-linear-gradient(-45deg, rgba(255, 255, 255, 0.9) 25%, transparent 25%, transparent 50%, rgba(255, 255, 255, 0.9) 50%, rgba(255, 255, 255, 0.9) 75%, transparent 75%, transparent);
  background-image: linear-gradient(-45deg, rgba(255, 255, 255, 0.9) 25%, transparent 25%, transparent 50%, rgba(255, 255, 255, 0.9) 50%, rgba(255, 255, 255, 0.9) 75%, transparent 75%, transparent);
  background-color: #f7f7f7;
  background-size: 45px 45px;
}

.post-detail-container {
  height: 100%;
  overflow-y: auto;
  padding: 24px;
  background-color: var(--background-color);
  position: relative;
  box-sizing: border-box;
  width: 100%;
  overflow-x: hidden;
}

.loading,
.empty-tip,
.error-tip {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  color: var(--sub-text-color);
  text-align: center;
}

.loading-spinner {
  width: 36px;
  height: 36px;
  border: 3px solid var(--hover-bg);
  border-top: 3px solid var(--primary-color);
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 16px;
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }

  100% {
    transform: rotate(360deg);
  }
}

.empty-tip i,
.error-tip i {
  font-size: 48px;
  margin-bottom: 16px;
  color: var(--border-color);
}

.error-tip {
  color: var(--point-color);
}

.post-content-area {
  max-width: 800px;
  margin: 0 auto;
  padding: 0 20px;
  width: 100%;
  box-sizing: border-box;
  overflow-x: hidden;
}

.post-detail-title {
  font-size: 24px;
  font-weight: 700;
  color: var(--text-color);
  margin-bottom: 24px;
  line-height: 1.4;
  word-break: break-word;
  letter-spacing: -0.5px;
}

.post-detail-meta {
  display: flex;
  align-items: center;
  margin-bottom: 32px;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--border-color);
}

.author-avatar {
  width: 35px;
  height: 35px;
  border-radius: 50%;
  margin-right: 16px;
  border: 2px solid var(--avatar-border);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  flex-shrink: 0;
  transition: transform 0.2s;
}

.author-avatar:hover {
  transform: scale(1.05);
}

.meta-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  font-size: 14px;
  color: var(--sub-text-color);
  gap: 20px;
}

.author-name {
  font-weight: 600;
  color: var(--text-color);
  font-size: 16px;
}

.publish-time,
.view-count,
.comment-count {
  display: flex;
  align-items: center;
  color: var(--sub-text-color);
}

.meta-info i {
  margin-right: 6px;
  color: var(--primary-color);
  font-size: 16px;
}

.post-detail-content {
  line-height: 1.8;
  font-size: 16px;
  color: var(--text-color);
  word-break: break-word;
  width: 100%;
  box-sizing: border-box;
  overflow-x: hidden;
}

.post-detail-content :deep(p) {
  margin: 0 0 1.2em 0;
  line-height: 1.8;
  width: 100%;
  box-sizing: border-box;
  word-wrap: break-word;
  white-space: pre-wrap;
  overflow-wrap: break-word;
  word-break: break-word;
}

.post-detail-content :deep(img) {
  max-width: 100%;
  cursor: pointer;
}

.post-detail-content :deep(pre) {
  background-color: var(--hover-bg);
  padding: 16px;
  border-radius: 8px;
  margin: 1.2em 0;
  border: 1px solid var(--border-color);
  width: 100%;
  box-sizing: border-box;
  white-space: pre;
  word-wrap: normal;
  tab-size: 4;
  -moz-tab-size: 4;
  -o-tab-size: 4;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.post-detail-content :deep(pre code) {
  font-family: Consolas, Monaco, "Andale Mono", "Ubuntu Mono", monospace;
  font-size: 0.9em;
  background-color: transparent;
  padding: 0;
  border-radius: 0;
  color: var(--text-color);
  display: block;
  line-height: 1.5;
  white-space: pre;
  word-wrap: normal;
  width: 100%;
  box-sizing: border-box;
}

.post-detail-content :deep(a) {
  color: var(--primary-color);
  text-decoration: none;
  word-break: break-all;
}

.post-detail-content :deep(a:hover) {
  text-decoration: underline;
}

.post-detail-content :deep(blockquote) {
  margin: 1.2em 0;
  padding: 12px 20px;
  border-left: 4px solid var(--primary-color);
  background-color: var(--hover-bg);
  color: var(--sub-text-color);
  font-style: italic;
}

.post-detail-content :deep(ul),
.post-detail-content :deep(ol) {
  margin: 1.2em 0;
  padding-left: 2em;
}

.post-detail-content :deep(li) {
  margin: 0.5em 0;
}

.post-detail-content :deep(table) {
  width: 100%;
  border-collapse: collapse;
  margin: 1.2em 0;
}

.post-detail-content :deep(th),
.post-detail-content :deep(td) {
  padding: 12px;
  border: 1px solid var(--border-color);
}

.post-detail-content :deep(th) {
  background-color: var(--hover-bg);
  font-weight: 600;
}

.comments-area {
  margin-top: 48px;
  border-top: 1px solid var(--border-color);
  padding-top: 24px;
}

.comments-area h3 {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-color);
}

.comments-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.comment-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  background: var(--primary-color);
  color: #fff;
  border: none;
  border-radius: 20px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.3s ease;
}

.comment-btn:hover {
  background: #f57c00;
  transform: translateY(-1px);
}

.comment-btn i {
  font-size: 14px;
}

.comment-dialog-content {
  padding: 12px 0;
}

.comment-dialog-content .comment-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  padding: 0 8px;
}

.comment-dialog-content .toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}



.comment-dialog-content .comment-input {
  width: 100%;
  min-height: 80px;
  padding: 8px;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  resize: none;
  font-family: inherit;
  font-size: 14px;
  line-height: 1.5;
  margin-bottom: 12px;
  transition: all 0.3s ease;
  background: var(--card-bg);
  color: var(--text-color);
  caret-color: var(--primary-color);
  outline: none !important;
  box-shadow: none !important;
  overflow-y: auto;
}

.comment-dialog-content .comment-input:empty:before {
  content: attr(placeholder);
  color: var(--sub-text-color);
  pointer-events: none;
}

.comment-dialog-content .comment-input img {
  max-width: 120px;
  vertical-align: middle;
  margin: 0 4px;
  object-fit: contain;
  cursor: pointer;
}

.comment-dialog-content .comment-input:focus {
  border: none !important;
  outline: none !important;
  box-shadow: none !important;
}

.comment-dialog-content .comment-input::placeholder {
  color: var(--sub-text-color);
  font-size: 14px;
}

:deep(.emoji-picker) {
  position: absolute;
  bottom: -50px;
  left: -5px;
  z-index: 1000;
}

.emoji-icon-wrapper {
  position: relative;
}

.comment-dialog-content .comment-input::selection {
  background: var(--primary-color);
  color: var(--button-text);
}

.comment-dialog-content .comment-input::-moz-selection {
  background: var(--primary-color);
  color: var(--button-text);
}

.comment-dialog-content .comment-options {
  display: flex;
  gap: 12px;
  margin-bottom: 12px;
}

.comment-dialog-content .comment-option {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--sub-text-color);
  cursor: pointer;
}

.comment-dialog-content .comment-option input[type="checkbox"] {
  width: 16px;
  height: 16px;
  cursor: pointer;
}

.comment-dialog-content .comment-option span {
  user-select: none;
}

.dialog-footer {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding-top: 20px;
  margin-bottom: 20px !important;
}

.dialog-footer .left-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.dialog-footer .icon {
  cursor: pointer;
  font-size: 18px;
  color: var(--sub-text-color);
  transition: color 0.3s ease;
}

.dialog-footer .icon:hover {
  color: var(--primary-color);
}

.dialog-footer .submit-comment-btn {
  padding: 8px 24px;
  background: var(--button-bg);
  color: var(--button-text);
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.3s ease;
}

.dialog-footer .submit-comment-btn:hover:not(:disabled) {
  background: var(--primary-color);
  color: var(--button-text);
}

.dialog-footer .submit-comment-btn:disabled {
  background: var(--border-color);
  color: var(--sub-text-color);
  cursor: not-allowed;
}

.dialog-footer .cancel-reply-btn {
  padding: 8px 24px;
  background: var(--hover-bg);
  color: var(--sub-text-color);
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.3s ease;
}

.dialog-footer .cancel-reply-btn:hover {
  background: var(--card-bg);
  color: var(--text-color);
}

:deep(.el-dialog) {
  border-radius: 12px;
  overflow: hidden;
  background: var(--card-bg) !important;
  border: 1px solid var(--border-color) !important;
  color: var(--text-color);
}

:deep(.el-dialog__header) {
  margin: 0;
  padding: 20px;
  border-bottom: 1px solid var(--border-color);
  background: var(--card-bg);
}

:deep(.el-dialog__title) {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-color);
}

:deep(.el-dialog__body) {
  padding: 0 20px;
  background: var(--card-bg);
  color: var(--text-color);
}

:deep(.el-dialog__footer) {
  padding: 0 20px 20px;
  border-top: none;
  background: var(--card-bg);
}

.comment-loading,
.comment-error,
.empty-comments {
  text-align: center;
  padding: 32px 20px;
  color: var(--sub-text-color);
  background: var(--hover-bg);
  border-radius: 8px;
  margin-bottom: 24px;
}

.comment-error {
  color: var(--point-color);
}

.comment-list {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.article-actions-bar {
  margin: 32px 0;
  padding: 24px 0;
}

.action-group {
  display: flex;
  justify-content: center;
  gap: 24px;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 24px;
  border: 1px solid var(--border-color);
  border-radius: 24px;
  background: var(--card-bg);
  color: var(--sub-text-color);
  font-size: 15px;
  cursor: pointer;
  transition: all 0.3s ease;
}

.action-btn:hover {
  background: var(--hover-bg);
  border-color: var(--border-color);
  transform: translateY(-1px);
}

.action-btn.active {
  background: var(--primary-color);
  border-color: var(--primary-color);
  color: #fff;
}

.action-btn i {
  font-size: 16px;
}

.comment-options {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
}

.comment-option {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--sub-text-color);
  cursor: pointer;
}

.comment-option input[type="checkbox"] {
  width: 16px;
  height: 16px;
  cursor: pointer;
}

.comment-option span {
  user-select: none;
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

.write-comment {
  position: fixed;
  right: 32px;
  bottom: 96px;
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

.write-comment:hover {
  width: 120px;
  border-radius: 24px;
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(255, 152, 0, 0.3);
}

.write-comment i {
  font-size: 20px;
  transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  transform-origin: center;
}

.write-comment span {
  font-size: 14px;
  font-weight: 500;
  opacity: 0;
  width: 0;
  white-space: nowrap;
  transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  transform: translateX(-10px);
}

.write-comment:hover span {
  opacity: 1;
  width: auto;
  margin-left: 6px;
  transform: translateX(0);
}

.write-comment:hover i {
  font-size: 16px;
  transform: scale(0.9);
}

.write-comment:active {
  transform: translateY(0);
  box-shadow: 0 2px 8px rgba(255, 152, 0, 0.2);
}

.vditor-container {
  width: 100%;
  height: 260px !important;
}
</style>
