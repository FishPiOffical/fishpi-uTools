// Vue Router 4 会把当前导航位置（back/current/forward/position/scroll）保存在
// history.state 中。一旦 history.state 被置空，router.push 就会告警：
// "history.state seems to have been manually replaced without preserving the
// necessary values"，且可能丢失回退位置。
// 置空来源不在项目代码里，而是外部环境：uTools 外壳/第三方脚本调用
// history.pushState(null, ...) / history.replaceState(null, ...)，或页面里
// <a href="#..."> 原生锚点跳转新建了无 state 的历史项。
// 这里按 Vue Router 官方建议做两层防护，保证 state 不丢失：
//   1. 包裹 history.pushState/replaceState：调用方传入 null/undefined 时
//      改为保留当前 state（即 history.replaceState(history.state, '', url)）；
//   2. 监听 popstate/hashchange：发现当前历史项 state 缺失时立即补写完整
//      结构（与 Vue Router 内部 buildState 形状一致），避免后续 router.push
//      读到空 state 后把回退位置写坏。

// 构造与 Vue Router buildState() 同形状的修复 state；current 取 hash 路由内容
function buildRepairState() {
  const hash = window.location.hash || "#/";
  const path = hash.slice(1);
  return {
    back: null,
    current: path.startsWith("/") ? path : "/" + path,
    forward: null,
    position: window.history.length - 1,
    replaced: true,
    scroll: null,
  };
}

const originalPushState = window.history.pushState.bind(window.history);
const originalReplaceState = window.history.replaceState.bind(window.history);

window.history.pushState = (state, title, url) =>
  originalPushState(
    state == null ? window.history.state || buildRepairState() : state,
    title,
    url
  );

window.history.replaceState = (state, title, url) =>
  originalReplaceState(
    state == null ? window.history.state || buildRepairState() : state,
    title,
    url
  );

function repairMissingState() {
  if (!window.history.state) originalReplaceState(buildRepairState(), "");
}

window.addEventListener("popstate", repairMissingState);
window.addEventListener("hashchange", repairMissingState);
