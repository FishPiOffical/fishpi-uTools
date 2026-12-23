<template>
  <div :class="`${prefix}-item`" :data-comment-id="comment.oId">
    <div :class="`${prefix}-header`">
      <img :src="comment.commentAuthorThumbnailURL?comment.commentAuthorThumbnailURL:'https://fishpi.cn/images/user-thumbnail.png'" :alt="comment.commentAuthorName" :class="`${prefix}-avatar`" />
      <div :class="`${prefix}-info`">
        <div :class="`${prefix}-author-info`">
          <span :class="`${prefix}-author`">{{
            comment.commentAuthorNickName ?
              comment.commentAuthorNickName + ' (' + comment.commentAuthorName + ')' :
              comment.commentAuthorName
          }}</span>
          <span v-if="comment.commentAuthorId === articleAuthorId" class="author-tag">作者</span>
          <div class="user-metals" v-if="comment.sysMetal && comment.sysMetal.length > 0">
            <img v-for="metal in comment.sysMetal" :key="metal.name"
              :src="metal.attr.split('url=')[1].split('&')[0]" :title="metal.description"
              class="user-metal" />
          </div>
        </div>
        <span :class="`${prefix}-time`">{{ comment.timeAgo }}</span>
      </div>
    </div>

    <div v-if="comment.contentVisible === false" :class="`${prefix}-content`">该评论仅楼主可见</div>
    <div v-else :class="`${prefix}-content`" v-html="comment.commentContent"></div>

    <div
      :class="`${prefix}-reactions`"
      v-if="Array.isArray(comment.reactionSummary) && comment.reactionSummary.length > 0"
    >
      <EmojiReactionBar
        :summary="comment.reactionSummary"
        picker-trigger="none"
        @react="(value) => onReact(comment, value)"
      />
    </div>

    <div :class="`${prefix}-actions`">
      <button class="action-btn" :class="{ active: comment.commentVote === 1 }" @click="onUpvote(comment)">
        <i class="far fa-thumbs-up"></i>
        <span class="count">{{ comment.commentGoodCnt || 0 }}</span>
      </button>
      <button class="action-btn" :class="{ active: comment.commentThankStatus === 1 }" @click="onThank(comment)">
        <i class="far fa-heart"></i>
        <span class="count">{{ comment.commentThankCnt || 0 }}</span>
      </button>
      <button class="action-btn" @click="onReply(comment)">
        <i class="far fa-comment"></i>
      </button>
      <el-popover
        v-if="comment.oId"
        placement="bottom-end"
        trigger="manual"
        :visible="openPickerId === comment.oId"
        @update:visible="(v) => setPicker(v ? comment.oId : null)"
        :width="340"
        popper-class="emoji-reaction-popper"
      >
        <template #reference>
          <button type="button" class="reaction-fab" title="贴表情" @click.stop="togglePicker(comment.oId)">
            🙂
          </button>
        </template>
        <EmojiReactionPicker @select="(value) => selectReaction(comment, value)" />
      </el-popover>
    </div>

    <!-- 子回复：按 parentId 逐级嵌套 -->
    <div v-if="comment.replies && comment.replies.length > 0" class="reply-list">
      <CommentItem v-for="reply in comment.replies" :key="reply.oId" :comment="reply" :depth="depth + 1" />
    </div>
  </div>
</template>

<script setup>
import { computed, inject } from "vue";
import EmojiReactionBar from "./EmojiReactionBar.vue";
import EmojiReactionPicker from "./EmojiReactionPicker.vue";

const props = defineProps({
  comment: { type: Object, required: true },
  depth: { type: Number, default: 0 },
});

// 顶层评论用 comment-* 样式，楼中楼及更深回复用 reply-* 样式
const prefix = computed(() => (props.depth === 0 ? "comment" : "reply"));

// 共享上下文由 PostDetail provide，递归子级直接注入，无需逐层透传
const {
  articleAuthorId,
  openPickerId,
  togglePicker,
  setPicker,
  onReply,
  onUpvote,
  onThank,
  onReact,
} = inject("commentContext");

const selectReaction = async (comment, value) => {
  await onReact(comment, value);
  setPicker(null);
};
</script>

<style scoped>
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

.comment-item {
  background: var(--card-bg);
  padding: 16px 0;
  position: relative;
}

.comment-item:not(:last-child)::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: -12px;
  height: 1px;
  background: var(--border-color);
}

.comment-header {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}

.comment-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  margin-right: 12px;
}

.comment-info {
  flex: 1;
}

.comment-author-info {
  display: flex;
  align-items: center;
  gap: 6px;
}

.comment-author {
  font-weight: 600;
  color: var(--text-color);
  font-size: 15px;
}

.comment-time {
  font-size: 13px;
  color: var(--sub-text-color);
}

.comment-content {
  font-size: 15px;
  line-height: 1.6;
  color: var(--text-color);
  margin: 0 0 12px 48px;
}

.comment-content :deep(img) {
  max-width: 100%;
  height: auto;
  border-radius: 8px;
  margin: 8px 0;
}

.comment-actions {
  display: flex;
  gap: 12px;
  margin-left: 48px;
  align-items: center;
}

.comment-reactions {
  margin: 0 0 12px 48px;
}

.reply-reactions {
  margin: 0 0 8px 36px;
}

.comment-actions .action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 0 8px;
  height: 32px;
  font-size: 16px;
  color: var(--sub-text-color);
  background: transparent;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.comment-actions .action-btn:hover {
  color: var(--primary-color);
  background: var(--hover-bg);
}

.comment-actions .action-btn.active {
  color: var(--primary-color);
  background: transparent;
}

.comment-actions .action-btn .count {
  font-size: 13px;
  color: var(--sub-text-color);
}

.reply-list {
  margin: 12px 0 0 48px;
  padding-left: 12px;
  border-left: 1px solid var(--border-color);
}

.reply-item {
  padding: 12px 0;
  position: relative;
}

.reply-item:not(:last-child)::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: -6px;
  height: 1px;
  background: var(--hover-bg);
}

.reply-header {
  display: flex;
  align-items: center;
  margin-bottom: 4px;
}

.reply-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  margin-right: 8px;
}

.reply-info {
  flex: 1;
}

.reply-author-info {
  display: flex;
  align-items: center;
  gap: 6px;
}

.reply-author {
  font-weight: 600;
  color: var(--text-color);
  font-size: 14px;
}

.reply-time {
  font-size: 13px;
  color: var(--sub-text-color);
}

.reply-content {
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-color);
  margin: 0 0 8px 36px;
}

.reply-content :deep(img) {
  max-width: 100%;
  height: auto;
  border-radius: 8px;
  margin: 8px 0;
}

.reply-actions {
  display: flex;
  gap: 12px;
  margin-left: 36px;
  align-items: center;
}

.reaction-fab {
  width: 26px;
  height: 26px;
  border-radius: 999px;
  border: 1px solid transparent;
  background: transparent;
  cursor: pointer;
  color: var(--sub-text-color);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  margin-left: 6px;
  transition: opacity 0.2s ease, background-color 0.2s ease, color 0.2s ease;
}

.comment-item:hover .reaction-fab,
.reply-item:hover .reaction-fab {
  opacity: 1;
}

.reaction-fab:hover {
  background: var(--hover-bg);
  color: var(--primary-color);
}

.reply-actions .action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 0 6px;
  height: 28px;
  font-size: 14px;
  color: var(--sub-text-color);
  background: transparent;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.reply-actions .action-btn:hover {
  color: var(--primary-color);
  background: var(--hover-bg);
}

.reply-actions .action-btn.active {
  color: var(--primary-color);
  background: transparent;
}

.reply-actions .action-btn .count {
  font-size: 12px;
  color: var(--sub-text-color);
}

.author-tag {
  background-color: var(--primary-color);
  color: #fff;
  font-size: 12px;
  padding: 2px 6px;
  border-radius: 4px;
  margin-left: 8px;
  font-weight: normal;
}

.user-metals {
  display: flex;
  gap: 4px;
}

.user-metal {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  object-fit: cover;
}
</style>
