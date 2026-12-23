import { request } from "./request";
import { userApi } from "./user";

// 时间戳（Unix 毫秒）→ 旧版 timeAgo 展示文本
function formatTimeAgo(ts) {
  if (!ts) return "";
  const diff = Date.now() - Number(ts);
  if (diff < 0) return "刚刚";
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前`;
  return new Date(Number(ts)).toLocaleDateString();
}

// v3 文章摘要 → 旧版文章列表项字段
function mapArticleSummary(item) {
  return {
    oId: item.id,
    articleId: item.id,
    articleTitle: item.title,
    articlePreviewContent: item.preview || "",
    articleTags: item.tags || "",
    articleType: item.type,
    anonymous: item.anonymous,
    articleAuthorId: item.author?.id,
    articleAuthorName: item.author?.userName,
    articleAuthor: item.author || {},
    articleAuthorThumbnailURL48: item.author?.userAvatarURL || "",
    timeAgo: formatTimeAgo(item.createdAt),
    createdAt: item.createdAt,
    articleViewCount: item.viewCount || 0,
    articleCommentCount: item.commentCount || 0,
    articleGoodCnt: 0,
    articleThankCnt: 0,
    stick: item.stick,
    permalink: item.permalink,
  };
}

// v3 文章详情（含 interactions）→ 旧版文章对象
function mapArticleDetail(item) {
  const vote = item.interactions?.vote || {};
  const thanks = item.interactions?.thanks || {};
  const reactions = item.interactions?.reactions || {};
  return {
    ...mapArticleSummary(item),
    articleContent: item.contentHtml || item.content || "",
    articleRewardContent: item.rewardContentHtml || item.rewardContent || "",
    articleRewardPoint: item.rewardPoint || 0,
    rewarded: !!item.rewarded,
    rewardedCnt: 0,
    thanked: !!thanks.thanked,
    thankedCnt: thanks.thankCount || 0,
    articleThankCnt: thanks.thankCount || 0,
    articleGoodCnt: vote.upCount || 0,
    // 旧版 articleVote：0 已点赞、-1 未点赞
    articleVote: vote.vote === "up" ? 0 : -1,
    reactionSummary: reactions.summary || [],
    currentUserReaction: reactions.currentUserReaction || "",
  };
}

// v3 评论（含 interactions）→ 旧版评论对象
function mapComment(item) {
  const vote = item.interactions?.vote || {};
  const thanks = item.interactions?.thanks || {};
  const reactions = item.interactions?.reactions || {};
  return {
    oId: item.id,
    commentId: item.id,
    articleId: item.articleId,
    commentOriginalCommentId: item.parentId || undefined,
    commentContent: item.contentHtml || item.content || "",
    commentAuthorId: item.author?.id,
    commentAuthorName: item.author?.userName,
    commentAuthorNickName: item.author?.userNickname,
    commentAuthorThumbnailURL: item.author?.userAvatarURL || "",
    commentAnonymous: item.anonymous,
    commentCreateTime: item.createdAt,
    timeAgo: formatTimeAgo(item.createdAt),
    commentVote: vote.vote === "up" ? 1 : 0,
    commentGoodCnt: vote.upCount || 0,
    commentThankStatus: thanks.thanked ? 1 : 0,
    commentThankCnt: thanks.thankCount || 0,
    reactionSummary: reactions.summary || [],
    currentUserReaction: reactions.currentUserReaction || "",
    contentVisible: item.contentVisible,
  };
}

// 旧版一次性返回全部评论：v3 分页拉取所有页（平铺视图）
async function fetchAllComments(articleId) {
  const list = [];
  let p = 1;
  for (;;) {
    const res = await request.get(
      `/api/v3/articles/${encodeURIComponent(articleId)}/comments`,
      { p, size: 50, sort: "oldest", includeInteractions: true }
    );
    const page = res.data?.list ?? [];
    list.push(...page);
    const pageCount = res.data?.pagination?.pageCount ?? 1;
    if (page.length === 0 || p >= pageCount) break;
    p += 1;
  }
  return list;
}

// 旧版点赞为切换语义：未赞→赞（type:-1），已赞→取消（type:0）
async function toggleVote(basePath) {
  const state = await request.get(basePath);
  if (state.data?.vote === "up") {
    await request.delete(basePath);
    return { code: 0, msg: "", type: 0 };
  }
  await request.put(basePath, { vote: "up" });
  return { code: 0, msg: "", type: -1 };
}

// 旧版表情表态为切换语义：重复选中同一表情表示取消
async function toggleReaction(basePath, value) {
  const res = await request.put(basePath, { value });
  if (res.data && res.data.changed === false) {
    return request.delete(basePath);
  }
  return res;
}

export const articleApi = {
  // 发布文章（v3 无旧版分类 categoryId 概念，保留签名）
  publishArticle(content, title, categoryId) {
    return request.post("/api/v3/articles", { title, content });
  },

  // 获取最近文章
  getRecentArticles(p = 1, size = 20) {
    return request
      .get("/api/v3/articles", { p, size, sort: "latest", type: "recent" })
      .then(mapListResponse);
  },

  // 获取点赞文章（v3 无按赞数排序，以热度排序近似）
  getGoodArticles(p = 1, size = 20) {
    return request
      .get("/api/v3/articles", { p, size, sort: "hot", type: "recent" })
      .then(mapListResponse);
  },

  // 获取热门文章
  getHotArticles(p = 1, size = 20) {
    return request
      .get("/api/v3/articles", { p, size, sort: "hot", type: "recent" })
      .then(mapListResponse);
  },

  // 获取最近回复
  getRecentReplies(p = 1, size = 20) {
    return request
      .get("/api/v3/articles", { p, size, sort: "active", type: "recent" })
      .then(mapListResponse);
  },

  // 获取最新长篇帖子
  getRecentLongArticles(p = 1, size = 20) {
    return request
      .get("/api/v3/articles", { p, size, sort: "latest", type: "long" })
      .then(mapListResponse);
  },

  // 获取用户文章
  getUserArticles(username, p = 1, size = 20) {
    return request
      .get(`/api/v3/users/${encodeURIComponent(username)}/articles`, {
        p,
        size,
        sort: "latest",
        type: "recent",
      })
      .then(mapListResponse);
  },

  // 文章打赏
  rewardArticle(articleId) {
    return request.post(
      `/api/v3/articles/${encodeURIComponent(articleId)}/reward`,
      {}
    );
  },

  // 获取文章详情（含互动状态）
  async getArticleDetail(articleId) {
    const res = await request.get(
      `/api/v3/articles/${encodeURIComponent(articleId)}`,
      { includeInteractions: true }
    );
    return {
      ...res,
      data: { article: mapArticleDetail(res.data || {}) },
    };
  },

  // 感谢文章
  thankArticle(articleId) {
    return request.post(
      `/api/v3/articles/${encodeURIComponent(articleId)}/thanks`,
      {}
    );
  },

  // 获取文章评论（旧版 data.articleComments 为全量平铺数组）
  async getArticleComments(articleId) {
    const list = await fetchAllComments(articleId);
    return {
      code: 0,
      msg: "",
      data: { articleComments: list.map(mapComment) },
    };
  },

  // 用户常用表情（旧版 [{ <alias>: <emoji> }] 形状）
  emotions(apiKey) {
    return userApi.getDefaultEmotions();
  },

  // 用户名联想
  users(name) {
    const prefix = typeof name === "string" ? name : name?.name ?? "";
    return userApi.getUsernameSuggestions(prefix);
  },

  // 发表评论
  postComment(params) {
    const body = { content: params.commentContent };
    if (params.commentAnonymous) body.anonymous = true;
    if (params.commentVisible) body.visible = true;
    if (params.commentOriginalCommentId) {
      body.parentId = params.commentOriginalCommentId;
    }
    return request.post(
      `/api/v3/articles/${encodeURIComponent(params.articleId)}/comments`,
      body
    );
  },

  // 感谢评论
  thankComment(commentId) {
    return request.post(
      `/api/v3/comments/${encodeURIComponent(commentId)}/thanks`,
      {}
    );
  },

  // 点赞评论（切换语义）
  upvoteComment(commentId) {
    return toggleVote(`/api/v3/comments/${encodeURIComponent(commentId)}/vote`);
  },

  // 点赞文章（切换语义）
  upvoteArticle(articleId) {
    return toggleVote(`/api/v3/articles/${encodeURIComponent(articleId)}/vote`);
  },

  // 帖子：添加/切换/取消 emoji reaction
  reactToArticle(articleId, value) {
    return toggleReaction(
      `/api/v3/articles/${encodeURIComponent(articleId)}/reactions`,
      value
    );
  },

  // 评论：添加/切换/取消 emoji reaction
  reactToComment(commentId, value) {
    return toggleReaction(
      `/api/v3/comments/${encodeURIComponent(commentId)}/reactions`,
      value
    );
  },
};

// v3 列表 { list, pagination } → 旧版 data 为文章数组
function mapListResponse(res) {
  return {
    ...res,
    data: (res.data?.list ?? []).map(mapArticleSummary),
  };
}
