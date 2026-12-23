import { request } from "./request";

// v3 表情接口只返回别名，本地映射为 emoji 字符；未知别名回退 :alias: 短代码
const EMOJI_ALIAS_MAP = {
  "+1": "👍", thumbsup: "👍", plus1: "👍", "-1": "👎", thumbsdown: "👎",melon:'🍈',peach:'🍑',pineapple:'🍍',tangerine:'🍊',banana:'🍌',watermelon:'🍉',grapes:'🍇',strawberry:'🍓',kiwi_fruit:'🥝',lemon:'🍋',coconut:'🥥',avocado:'🥑',tomato:'🍅',
  plus: "➕", check: "✅", white_check_mark: "✅", heavy_check_mark: "✔️",
  cross: "❌", x: "❌", star: "⭐", star2: "🌟", sparkles: "✨", dizzy: "💫",eggplant:'🍆',hot_pepper:'🌶️',corn:'🌽',carrot:'🥕',cucumber:'🥒',
  heart: "❤️", hearts: "💕", two_hearts: "💕", sparkling_heart: "💖",sleeping: "😴", tired: "😫", 
  broken_heart: "💔", brokenheart: "💔", heart_on_fire: "❤️‍🔥", heartonfire: "❤️‍🔥",hocho:'🔪',knife:'🔪',syringe:'💉',pill:'💊',thermometer_face:'🤒',mask:'😷',face_with_thermometer:'🤒',face_with_head_bandage:'🤕',head_bandage:'🤕',face_with_medical_mask:'😷',haircut:"💇",massage:'💆',nail_care:'💅',selfie:'🤳',prayer_beads:'📿',crystal_ball:'🔮',telescope:'🔭',microscope:'🔬',hole:'🕳️',placard:'🪧',barber:'💈',alembic:'⚗️',test_tube:'🧪',petri_dish:'🧫',dna:'🧬',safety_pin:'🧷',broom:'🧹',basket:'🧺',toothbrush:'🪥',soap:'🧼',sponge:'🧽',roll_of_paper:'🧻',bucket:'🪣',mirror:'🪞',window:'🪟',
  revolving_hearts: "💞", gift_heart: "💝", heartpulse: "💗",green_apple:'🍏',apple:'🍎',pear:'🍐',peach:'🍑',cherries:'🍒',banana:'🍌',watermelon:'🍉',grapes:'🍇',pineapple:'🍍',kiwi_fruit:'🥝',mango:'🥭',coconut:'🥥',avocado:'🥑',tomato:'🍅',eggplant:'🍆',hot_pepper:'🌶️',corn:'🌽',carrot:'🥕',cucumber:'🥒',
  fire: "🔥", party: "🎉", tada: "🎉", confetti_ball: "🎊", balloon: "🎈",
  laugh: "😂", joy: "😂", rofl: "🤣", smile: "😄", smiley: "😁", grinning: "😀",
  grin: "😁", wink: "😉", blush: "😊", innocent: "😇", heart_eyes: "😍",
  kissing_heart: "😘", thinking: "🤔", wow: "😮", open_mouth: "😮", astonished: "😲",flushed: "😳", sleepy: "😴", tired: "😫", weary: "😩", scream: "😱", fearful: "😨",
  expressionless: "😑", neutral_face: "😐", unamused: "😒", rolling_eyes: "🙄",
  sweat_smile: "😅", cold_sweat: "😰", sweat: "😰", pensive: "😔",
  disappointed: "😞", worried: "😟", confused: "😕", confounded: "😖",
  cry: "😢", sob: "😭", angry: "😠", rage: "😡", triumph: "😤", sleepy: "😪",
  tired_face: "😫", yum: "😋", mask: "😷", sunglasses: "😎", dizzy_face: "😵",trollface: "👹", clown_face: "🤡", cowboy_hat_face: "🤠", party_face: "🥳", nerd_face: "🤓",
  mindblown: "🤯", exploding_head: "🤯", skull: "💀", clown: "🤡",
  poop: "💩", shit: "💩", ghost: "👻", alien: "👽", robot_face: "🤖",
  eyes: "👀", clap: "👏", pray: "🙏", raised_hands: "🙌", raisedhands: "🙌",
  muscle: "💪", ok_hand: "👌", v: "✌️", wave: "👋", handshake: "🤝",
  salute: "🖖", vulcan_salute: "🖖", point_up: "☝️", point_down: "👇",
  point_right: "👉", point_left: "👈", crossed_fingers: "🤞", fist: "✊",
  punch: "👊", writing_hand: "✍️", nail_care: "💅", selfie: "🤳",
  hundred: "💯", "100": "💯", rocket: "🚀", airplane: "✈️", car: "🚗",
  bus: "🚌", train: "🚆", ship: "🚢", bike: "🚲", scooter: "🛴",
  zap: "⚡", boom: "💥", collision: "💥", bulb: "💡", warning: "⚠️",
  no_entry: "⛔", red_circle: "🔴", large_blue_circle: "🔵", green_circle: "🟢",
  yellow_circle: "🟡", purple_circle: "🟣", black_circle: "⚫", white_circle: "⚪",
  question: "❓", grey_question: "❓", exclamation: "❗", bangbang: "‼️",
  interrobang: "⁉️", hourglass: "⏳", hourglass_flowing_sand: "⌛", watch: "⌚",
  alarm_clock: "⏰", stopwatch: "⏱️", calendar: "📅", date: "📅",
  memo: "📝", pencil: "✏️", pen: "🖊️", mag: "🔍", mag_right: "🔎",
  lock: "🔒", unlock: "🔓", key: "🔑", bell: "🔔", no_bell: "🔕",
  loudspeaker: "📢", mega: "📣", speech_balloon: "💬", thought_balloon: "💭",
  book: "📖", books: "📚", notebook: "📓", ledger: "📒", scroll: "📜",
  page_facing_up: "📄", newspaper: "📰", bookmark: "🔖", label: "🏷️",
  moneybag: "💰", dollar: "💵", money_with_wings: "💸", credit_card: "💳",
  chart_with_upwards_trend: "📈", chart_with_downwards_trend: "📉", bar_chart: "📊",
  chart: "📊", clipboard: "📋", file_folder: "📁", open_file_folder: "📂",
  pushpin: "📍", round_pushpin: "📍", paperclip: "📎", scissors: "✂️",
  straight_ruler: "📏", triangular_ruler: "📐", envelope: "✉️", email: "📧",
  e_mail: "📧", inbox_tray: "📥", outbox_tray: "📤", package: "📦",
  phone: "📞", telephone: "☎️", iphone: "📱", computer: "💻",
  desktop_computer: "🖥️", keyboard: "⌨️", printer: "🖨️", floppy_disk: "💾",
  cd: "💿", dvd: "📀", battery: "🔋", electric_plug: "🔌", flashlight: "🔦",
  candle: "🕯️", wastebasket: "🗑️", shield: "🛡️", wrench: "🔧", hammer: "🔨",
  hammer_and_wrench: "🛠️", nut_and_bolt: "🔩", gear: "⚙️", bricks: "🧱",
  magnet: "🧲", test_tube: "🧪", microscope: "🔬", telescope: "🔭",
  satellite: "📡", syringe: "💉", pill: "💊", stethoscope: "🩺", door: "🚪",
  bed: "🛏️", couch_and_lamp: "🛋️", chair: "🪑", toilet: "🚽", shower: "🚿",
  bathtub: "🛁", shopping_cart: "🛒", gift: "🎁", ribbon: "🎀", magic_wand: "🪄",
  trophy: "🏆", medal: "🏅", first_place_medal: "🥇", second_place_medal: "🥈",
  third_place_medal: "🥉", crown: "👑", gem: "💎", dart: "🎯", video_game: "🎮",
  joystick: "🕹️", game_die: "🎲", slot_machine: "🎰", jigsaw: "🧩", art: "🎨",
  clapper: "🎬", film_frames: "🎞️", microphone: "🎤", headphones: "🎧",
  musical_score: "🎼", musical_note: "🎵", notes: "🎶", radio: "📻", tv: "📺",
  camera: "📷", camera_flash: "📸", video_camera: "📹", ticket: "🎫",
  circus_tent: "🎪", ferris_wheel: "🎡", roller_coaster: "🎢", bowling: "🎳",
  baseball: "⚾", basketball: "🏀", football: "⚽", tennis: "🎾", volleyball: "🏐",
  rugby: "🏈", "8ball": "🎱", ping_pong: "🏓", badminton: "🏸", golf: "⛳",
  fishing_pole_and_fish: "🎣", ski: "🎿", skier: "⛷️", snowboarder: "🏂",
  surfer: "🏄", swimmer: "🏊", bicyclist: "🚴", horse_racing: "🏇",
  snowflake: "❄️", snowman: "⛄", cloud: "☁️", partly_sunny: "⛅",
  rain_cloud: "🌧️", thunder_cloud_and_rain: "⛈️", tornado: "🌪️", fog: "🌫️",
  wind_face: "🌬️", cyclone: "🌀", rainbow: "🌈", umbrella: "☂️",
  closed_umbrella: "🌂", beach_umbrella: "⛱️", ocean: "🌊", volcano: "🌋",
  mountain: "⛰️", mount_fuji: "🗻", camping: "🏕️", tent: "⛺",
  desert_island: "🏝️", house: "🏠", house_with_garden: "🏡", office: "🏢",
  hospital: "🏥", bank: "🏦", hotel: "🏨", convenience_store: "🏪", school: "🏫",
  factory: "🏭", japanese_castle: "🏯", castle: "🏰", wedding: "💒",
  tokyo_tower: "🗼", statue_of_liberty: "🗽", church: "⛪", mosque: "🕌",
  fountain: "⛲", foggy: "🌁", night_with_stars: "🌃", cityscape: "🏙️",
  sunrise: "🌅", city_sunset: "🌆", bridge_at_night: "🌉", stars: "🌠",
  sparkler: "🎇", fireworks: "🎆", milky_way: "🌌", earth_africa: "🌍",
  earth_americas: "🌎", earth_asia: "🌏", globe_with_meridians: "🌐",
  new_moon: "🌑", first_quarter_moon: "🌓", full_moon: "🌕", crescent_moon: "🌙",
  full_moon_with_face: "🌝", sun_with_face: "🌞", sun: "☀️", comet: "☄️",
  sweat_drops: "💦", droplet: "💧", seedling: "🌱", herb: "🌿", shamrock: "☘️",
  four_leaf_clover: "🍀", maple_leaf: "🍁", fallen_leaf: "🍂", leaves: "🍃",
  palm_tree: "🌴", evergreen_tree: "🌲", deciduous_tree: "🌳", cactus: "🌵",
  ear_of_rice: "🌾", sunflower: "🌻", rose: "🌹", hibiscus: "🌺",
  cherry_blossom: "🌸", blossom: "🌼", tulip: "🌷", bouquet: "💐", mushroom: "🍄",
  chestnut: "🌰", jack_o_lantern: "🎃", christmas_tree: "🎄", bamboo: "🎍",
  rice_cracker: "🍘", rice_ball: "🍙", rice: "🍚", curry: "🍛", ramen: "🍜",
  spaghetti: "🍝", bread: "🍞", croissant: "🥐", fries: "🍟", sweet_potato: "🍠",
  dango: "🍡", oden: "🍢", sushi: "🍣", fried_shrimp: "🍤", fish_cake: "🍥",
  bento: "🍱", stew: "🍲", shallow_pan_of_food: "🥘", salad: "🥗", popcorn: "🍿",
  salt: "🧂", canned_food: "🥫", crab: "🦀", lobster: "🦞", shrimp: "🦐",
  squid: "🦑", icecream: "🍦", shaved_ice: "🍨", ice_cream: "🍨", doughnut: "🍩",
  cookie: "🍪", birthday: "🎂", cake: "🍰", cupcake: "🧁", pie: "🥧",
  chocolate_bar: "🍫", candy: "🍬", lollipop: "🍭", custard: "🍮", honey_pot: "🍯",
  baby_bottle: "🍼", milk_glass: "🥛", coffee: "☕", tea: "🍵", sake: "🍶",
  champagne: "🍾", wine_glass: "🍷", cocktail: "🍸", tropical_drink: "🍹",
  beer: "🍺", beers: "🍻", clinking_glasses: "🥂", tumbler_glass: "🥃",
  cup_with_straw: "🥤", bubble_tea: "🧋", ice_cube: "🧊",
  dog: "🐶", cat: "🐱", mouse: "🐭", hamster: "🐹", rabbit: "🐰", fox_face: "🦊",
  bear: "🐻", panda_face: "🐼", koala: "🐨", tiger: "🐯", lion_face: "🦁",
  cow: "🐮", pig: "🐷", pig_nose: "🐽", frog: "🐸", monkey_face: "🐵",
  see_no_evil: "🙈", hear_no_evil: "🙉", speak_no_evil: "🙊", monkey: "🐒",
  chicken: "🐔", penguin: "🐧", bird: "🐦", baby_chick: "🐤", hatching_chick: "🐣",
  hatched_chick: "🐥", duck: "🦆", eagle: "🦅", owl: "🦉", bat: "🦇", wolf: "🐺",
  boar: "🐗", horse: "🐴", unicorn_face: "🦄", bee: "🐝", honeybee: "🐝",
  bug: "🐛", butterfly: "🦋", snail: "🐌", beetle: "🐞", ant: "🐜",
  spider: "🕷️", spider_web: "🕸️", scorpion: "🦂", turtle: "🐢", snake: "🐍",
  lizard: "🦎", "t-rex": "🦖", sauropod: "🦕", octopus: "🐙", spiral_shell: "🐚",
  tropical_fish: "🐠", fish: "🐟", blowfish: "🐡", dolphin: "🐬", whale: "🐳",
  whale2: "🐋", shark: "🦈", crocodile: "🐊", elephant: "🐘", camel: "🐫",
  giraffe: "🦒", racehorse: "🐎", sheep: "🐑", goat: "🐐", deer: "🦌",
  dog2: "🐕", poodle: "🐩", cat2: "🐈", rooster: "🐓", turkey: "🦃", dove: "🕊️",
  rabbit2: "🐇", chipmunk: "🐿️", hedgehog: "🦔", paw_prints: "🐾",
  dragon: "🐲", dragon_face: "🐉",
};

// 个人主页/资料卡所需的粉丝、关注数（v3 独立分页接口）；隐藏粉丝时按 0 处理
async function fetchFollowCounts(userName) {
  try {
    const [followers, following] = await Promise.all([
      request.get(`/api/v3/users/${encodeURIComponent(userName)}/followers`, { p: 1, size: 1 }),
      request.get(`/api/v3/users/${encodeURIComponent(userName)}/following/users`, { p: 1, size: 1 }),
    ]);
    return {
      followerCount: followers.data?.pagination?.total ?? 0,
      followingUserCount: following.data?.pagination?.total ?? 0,
    };
  } catch (e) {
    return { followerCount: 0, followingUserCount: 0 };
  }
}

// 登录状态刷新（v3）：刷新凭据为第一方 HttpOnly Cookie，校验轮换后签发新访问令牌。
// 轮换语义（doc 381 行）：重复使用刷新前的 Cookie 会使登录失效，
// 因此并发调用必须合并为单次请求，成功后立即替换本地所有旧令牌副本。
// 单飞 + 冷却按目标令牌维度隔离：多账号（如切换账号前刷新目标账号）各刷各的登录态，
// 互不阻塞；轮换成功后冷却记录随新令牌迁移，避免刚轮换完又被立即刷新。
const refreshLoginPromises = new Map(); // 旧访问令牌 -> 进行中的刷新 Promise
const lastRefreshLoginAtMap = new Map(); // 旧访问令牌 -> 上次刷新时间
const REFRESH_LOGIN_COOLDOWN_MS = 30000;

// 新访问令牌替换到全部存储位置（当前会话 + 账号列表副本，避免切换账号时回退旧令牌）。
// oldToken 为被轮换的旧令牌：切换账号前刷新的是目标（非当前）账号，
// 账号列表须按旧令牌定位归属，不能按当前用户名匹配，否则会把新令牌写进别的账号。
function replaceStoredToken(accessToken, oldToken) {
  const isCurrentToken = !oldToken || request.getApiKey() === oldToken;
  if (isCurrentToken) {
    request.setApiKey(accessToken);
    const userInfo = utools.dbStorage.getItem("fishpi_user_info");
    if (userInfo && userInfo.apiKey) {
      userInfo.apiKey = accessToken;
      utools.dbStorage.setItem("fishpi_user_info", userInfo);
    }
  }
  const accounts = utools.dbStorage.getItem("fishpi_accounts") || [];
  let idx = accounts.findIndex((account) => account.apiKey && account.apiKey === oldToken);
  if (idx === -1 && isCurrentToken) {
    // 会话令牌与账号副本失联时兜底按当前用户名定位
    const currentUserName = utools.dbStorage.getItem("fishpi_user_info")?.userName;
    idx = currentUserName
      ? accounts.findIndex((account) => account.userName === currentUserName)
      : -1;
  }
  if (idx !== -1 && accounts[idx].apiKey !== accessToken) {
    accounts[idx] = { ...accounts[idx], apiKey: accessToken };
    utools.dbStorage.setItem("fishpi_accounts", accounts);
  }
}

// ---- 第一方登录凭据直连通道 ---------------------------------------------
// fishpi.cn 的 auth 接口校验请求来源（Origin/Referer 须为站内来源，且拒绝
// Sec-Fetch-Site: cross-site 的跨站请求），浏览器跨域请求必被 403「请求来源不合法」
// 拒绝；刷新凭据又以 HttpOnly Cookie 交付，网页侧无法读取。uTools preload 拥有
// Node 能力，改用 https 直连并自控请求头与 Cookie（window.services.authRequest，
// 见 public/preload/services.js）。浏览器环境无此通道：登录可完成但跳过续期。
const AUTH_COOKIE_STORAGE_KEY = "fishpi_auth_cookies"; // { [accessToken]: { name: value } }
const AUTH_COOKIE_JAR_LIMIT = 5;

function getNativeAuthRequest() {
  const fn =
    typeof window !== "undefined" && window.services && window.services.authRequest;
  return typeof fn === "function" ? fn : null;
}

// 读取各访问令牌对应的登录凭据罐（按令牌隔离，多账号切换互不串用）
function readAuthCookieJars() {
  return utools.dbStorage.getItem(AUTH_COOKIE_STORAGE_KEY) || {};
}

// 保存某令牌的登录凭据：合并 set-cookie（含 refresh 轮换后的新凭据）。
// migrateFromToken 用于把旧令牌的凭据罐迁移到新令牌并丢弃旧条目——
// 轮换语义（doc 381 行）：旧 Cookie 已被服务端作废，重复使用会使登录失效。
function storeAuthCookies(token, setCookieList, migrateFromToken) {
  if (!token) return;
  const jars = readAuthCookieJars();
  const jar = {
    ...(jars[token] || (migrateFromToken && jars[migrateFromToken]) || {}),
  };
  (Array.isArray(setCookieList) ? setCookieList : []).forEach((item) => {
    const pair = String(item).split(";")[0];
    const eq = pair.indexOf("=");
    if (eq <= 0) return;
    const name = pair.slice(0, eq).trim();
    const value = pair.slice(eq + 1).trim();
    if (!name) return;
    if (value) jar[name] = value;
    else delete jar[name];
  });
  if (migrateFromToken && migrateFromToken !== token) delete jars[migrateFromToken];
  jars[token] = jar;
  const keys = Object.keys(jars);
  if (keys.length > AUTH_COOKIE_JAR_LIMIT) {
    keys.slice(0, keys.length - AUTH_COOKIE_JAR_LIMIT).forEach((key) => delete jars[key]);
  }
  utools.dbStorage.setItem(AUTH_COOKIE_STORAGE_KEY, jars);
}

// 拼装 Cookie 请求头（仅含该令牌捕获到的登录凭据）
function buildAuthCookieHeader(token) {
  const jar = (token && readAuthCookieJars()[token]) || {};
  return Object.entries(jar)
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
}

// 刷新登录状态：仅走 preload 直连通道，尽力而为，失败保留旧令牌不打断会话。
// 不提供浏览器回退：跨域请求会被来源校验拒绝（403），且过期 Cookie 一旦重复
// 使用会使整个登录失效，宁可跳过续期。
async function doNativeRefreshLogin(targetToken) {
  const oldToken = targetToken || request.getApiKey();
  const authRequest = getNativeAuthRequest();
  const cookie = buildAuthCookieHeader(oldToken);
  lastRefreshLoginAtMap.set(oldToken, Date.now());
  if (!authRequest || !cookie) {
    console.warn(
      "跳过登录状态刷新：",
      !authRequest ? "无 preload 直连通道" : "未捕获刷新凭据（重新登录一次即可启用续期）"
    );
    return { refreshed: false, accessToken: oldToken };
  }
  try {
    const res = await authRequest("/api/v3/auth/refresh", {}, cookie);
    const envelope = res.json;
    if (envelope && envelope.code === 0 && envelope.data && envelope.data.accessToken) {
      // 轮换：新 Cookie/新令牌立即替换旧的，旧凭据罐随令牌迁移后丢弃
      storeAuthCookies(envelope.data.accessToken, res.setCookie, oldToken);
      replaceStoredToken(envelope.data.accessToken, oldToken);
      // 冷却记录随新令牌迁移：刚轮换出的新令牌同样视为刚刷新过
      lastRefreshLoginAtMap.delete(oldToken);
      lastRefreshLoginAtMap.set(envelope.data.accessToken, Date.now());
      console.log("登录状态已刷新，访问令牌已替换");
      return { refreshed: true, ...envelope.data };
    }
    // 401（刷新凭据不可用）/ 503（登录存储暂不可用）：保留旧令牌，下个周期重试
    console.warn(
      "刷新登录状态失败:",
      res.status,
      (envelope && envelope.msg) || res.error || ""
    );
    return { refreshed: false, accessToken: oldToken };
  } catch (error) {
    console.warn("刷新登录状态失败:", error?.msg || error?.message);
    return { refreshed: false, accessToken: oldToken };
  }
}

export const userApi = {
  // 登录：v3 获取访问令牌；返回保持旧版顶层 Key 字段（accessToken）。
  // uTools 环境走 preload 直连通道，同步捕获登录 Cookie（刷新凭据 HttpOnly，
  // 网页侧读不到）；浏览器环境走普通请求，可登录但无法捕获凭据。
  login(nameOrEmail, userPassword, mfaCode) {
    const body = { nameOrEmail, userPassword };
    if (mfaCode) body.mfaCode = mfaCode;
    const authRequest = getNativeAuthRequest();
    if (authRequest) {
      return authRequest("/api/v3/auth/login", body, "").then((res) => {
        const envelope = res.json;
        if (envelope && envelope.code === 0 && envelope.data && envelope.data.accessToken) {
          storeAuthCookies(envelope.data.accessToken, res.setCookie, null);
          return { ...envelope, Key: envelope.data.accessToken };
        }
        // 复用统一错误构造（code/msg/data/status），保持 Login.vue 分支不变
        throw request._makeError(
          envelope,
          res.status || 0,
          res.error ? { message: res.error } : null,
          false
        );
      });
    }
    // 浏览器通道（非 uTools 环境）
    return request.post("/api/v3/auth/login", body, { withCredentials: true }).then((res) => ({
      ...res,
      Key: res.data.accessToken,
    }));
  },

  // 刷新登录状态（v3: POST /api/v3/auth/refresh）
  // 实时授权到期前调用：取得新访问令牌并替换旧令牌（刷新不会延长已有实时连接，仍需换票重连）。
  // 失败为尽力而为：保留旧令牌继续使用，不打断会话；单飞 + 冷却防止刷新凭据轮换竞态。
  // options.token：按指定访问令牌刷新对应账号的登录态（切换账号前刷新目标账号用）；
  // options.force：跳过冷却（切换账号等显式用户操作须立即刷新目标账号登录态）。
  refreshLogin(options = {}) {
    const targetToken =
      options.token !== undefined && options.token !== null
        ? options.token
        : request.getApiKey();
    if (!targetToken) {
      return Promise.resolve({ refreshed: false, accessToken: "" });
    }
    const pending = refreshLoginPromises.get(targetToken);
    if (pending) return pending;
    if (
      !options.force &&
      Date.now() - (lastRefreshLoginAtMap.get(targetToken) || 0) < REFRESH_LOGIN_COOLDOWN_MS
    ) {
      return Promise.resolve({ refreshed: false, accessToken: targetToken });
    }
    const promise = doNativeRefreshLogin(targetToken).finally(() => {
      refreshLoginPromises.delete(targetToken);
    });
    refreshLoginPromises.set(targetToken, promise);
    return promise;
  },

  // 校验指定访问令牌的登录态（切换账号前探测目标账号是否有效）。
  // per-request 令牌 + 抑制全局登出/提示：探测失败不影响当前会话，401 由调用方处理。
  verifyAccountLogin(accessToken) {
    return request.get(
      "/api/v3/me",
      {},
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        suppressAuthInvalid: true,
        suppressGlobalError: true,
      }
    );
  },

  // 申请注册短信（需先完成极验4人机验证，captcha 为验证结果 JSON 字符串）
  register(data) {
    const body = {
      userName: data.userName,
      userPhone: data.userPhone,
      captcha: data.captcha,
    };
    if (data.invitecode) body.invitecode = data.invitecode;
    if (data.referral) body.referral = data.referral;
    return request.post("/api/v3/auth/registration/request", body);
  },

  // 完成注册（设置密码与角色），成功后需调用 login 获取令牌
  completeRegister(data, inviteUser) {
    const body = {
      userPhone: data.userPhone,
      code: data.code,
      userPassword: data.userPassword,
    };
    if (data.userAppRole !== undefined && data.userAppRole !== null && data.userAppRole !== "") {
      body.userAppRole = Number(data.userAppRole);
    }
    if (data.mbti) body.mbti = data.mbti;
    if (inviteUser) body.referral = inviteUser;
    return request.post("/api/v3/auth/registration/complete", body);
  },

  // 获取人机验证组件标识（极验4）
  getCaptchaOptions() {
    return request.get("/api/v3/auth/captcha-options");
  },

  // 提交访问人机验证结果（独立响应格式；解除 captcha_required 访问限制后可重试原请求）
  validateCaptcha(captcha) {
    return request.post("/validateCaptcha", { captcha });
  },

  // 查询注册选项（开放/邀请/关闭、用户名长度、角色）
  getRegistrationOptions(referral) {
    return request.get(
      "/api/v3/auth/registration-options",
      referral ? { referral } : {}
    );
  },

  // 当前登录用户名（读本地缓存，无网络请求；用于判断“自己发的红包”等）
  getCurrentUserName() {
    try {
      if (typeof utools === "undefined") return "";
      return utools.dbStorage.getItem("fishpi_user_info")?.userName || "";
    } catch (e) {
      return "";
    }
  },

  // 获取当前用户信息（附带关注/粉丝数，旧版消费方依赖）
  async getCurrentUser() {
    const res = await request.get("/api/v3/me");
    const u = res.data || {};
    const counts = await fetchFollowCounts(u.userName);
    return {
      ...res,
      data: { ...u, oId: u.id, ...counts },
    };
  },

  // 获取用户资料：返回平铺的用户对象（旧版 /user/{name} 形状）
  async getUserProfile(username) {
    const res = await request.get(`/api/v3/users/${encodeURIComponent(username)}`, {
      includeLoginTime: true,
    });
    const u = res.data || {};
    const counts = await fetchFollowCounts(username);
    let isFollowing = false;
    try {
      const status = await request.get(
        `/api/v3/me/follows/users/${encodeURIComponent(u.id)}`
      );
      isFollowing = !!status.data?.following;
    } catch (e) {
      // 未登录/无权限时按未关注处理
    }
    return {
      ...res,
      ...u,
      userId: u.id,
      oId: u.id,
      ...counts,
      isFollowing,
    };
  },

  // 更新用户资料（v3 仅支持昵称、简介、主页）
  updateUserProfile(data) {
    const body = {};
    for (const key of ["userNickname", "userIntro", "userURL"]) {
      if (data[key] !== undefined) body[key] = data[key];
    }
    return request.put("/api/v3/me/settings/profile", body);
  },

  // 获取活跃度（旧版为顶层 { liveness } 形状）
  async getLiveness() {
    const res = await request.get("/api/v3/me/checkin");
    return { ...res, liveness: res.data?.liveness ?? 0 };
  },

  // 获取签到状态（旧版为顶层 { checkedIn } 形状）
  async getCheckInStatus() {
    const res = await request.get("/api/v3/me/checkin");
    return { ...res, checkedIn: !!res.data?.checkedIn };
  },

  // 领取昨日活跃奖励：旧版以顶层 sum 表示奖励积分，-1 表示已领取
  async claimYesterdayLivenessReward() {
    const status = await request.get("/api/v3/me/activity/yesterday-reward");
    const reward = status.data || {};
    if (reward.claimed || !reward.claimable) {
      return { code: 0, msg: "", sum: -1, data: { sum: -1 } };
    }
    try {
      const res = await request.post(
        "/api/v3/me/activity/yesterday-reward",
        reward.date ? { expectedDate: reward.date } : {}
      );
      const sum = res.data?.amount ?? 0;
      return { ...res, sum, data: { sum } };
    } catch (e) {
      if (e.status === 409) {
        // 日期变更/已被领取：按已领取处理
        return { code: 0, msg: e.msg || "", sum: -1, data: { sum: -1 } };
      }
      throw e;
    }
  },

  // 查询奖励状态（旧版为顶层 { isCollectedYesterdayLivenessReward } 形状）
  async checkLivenessRewardStatus() {
    const res = await request.get("/api/v3/me/activity/yesterday-reward");
    return {
      ...res,
      isCollectedYesterdayLivenessReward: res.data?.claimable,
    };
  },

  // 获取最近注册用户（旧版 data 为数组）
  async getRecentRegUsers() {
    const res = await request.get("/api/v3/recent-members");
    return { ...res, data: res.data?.list ?? [] };
  },

  // 转账（金额为含手续费整数，v3 手续费 1% 由服务端计算；不截断，金额与用户输入一致）
  transfer(userName, amount, memo) {
    const body = {
      userName,
      amount: Number(amount),
    };
    if (memo) body.memo = memo;
    return request.post("/api/v3/me/point-transfers", body);
  },

  // 关注用户
  followUser(followingId) {
    return request.put(`/api/v3/me/follows/users/${encodeURIComponent(followingId)}`, {});
  },

  // 取消关注用户
  unfollowUser(followingId) {
    return request.delete(`/api/v3/me/follows/users/${encodeURIComponent(followingId)}`);
  },

  // 上传文件（v3 两步上传）
  uploadFiles(files) {
    return request.upload("/api/v3/uploads", files);
  },

  // 获取默认表情：保持旧版 [{ <alias>: <emoji> }] 形状
  async getDefaultEmotions() {
    let aliases = [];
    try {
      const res = await request.get("/api/v3/me/settings/emotions");
      aliases = res.data?.emotions ?? [];
      if (!aliases.length) throw new Error("empty");
      return {
        ...res,
        data: aliases.map((alias) => ({
          [alias]: EMOJI_ALIAS_MAP[alias] || `:${alias}:`,
        })),
      };
    } catch (e) {
      // 未设置时回退官方默认表情
      const opt = await request.get("/api/v3/me/settings/emotion-options");
      aliases = opt.data?.defaults ?? [];
      return {
        code: 0,
        msg: "",
        data: aliases.map((alias) => ({
          [alias]: EMOJI_ALIAS_MAP[alias] || `:${alias}:`,
        })),
      };
    }
  },

  // 获取表情包存档（旧版 data 为存档字符串）
  async getEmotionPack(gameId) {
    try {
      const res = await request.get(`/api/v3/me/game-saves/${encodeURIComponent(gameId)}`);
      return { ...res, data: res.data?.data ?? "" };
    } catch (e) {
      if (e.status === 404) return { code: 0, msg: "", data: "" };
      throw e;
    }
  },

  // 同步表情包存档（乐观锁：先读 revision 再写入）
  async syncEmotionPack(gameId, data) {
    let expectedRevision = 0;
    try {
      const cur = await request.get(`/api/v3/me/game-saves/${encodeURIComponent(gameId)}`);
      expectedRevision = cur.data?.revision ?? 0;
    } catch (e) {
      if (e.status !== 404) throw e;
    }
    return request.put(`/api/v3/me/game-saves/${encodeURIComponent(gameId)}`, {
      data,
      expectedRevision,
    });
  },

  // 用户名联想：旧版 data 为 [{ userAvatarURL, userAvatarURL48, userName }] 数组
  async getUsernameSuggestions(name) {
    const res = await request.get("/api/v3/suggestions/users", { prefix: name });
    return {
      ...res,
      data: (res.data?.list ?? []).map((u) => ({
        ...u,
        userAvatarURL48: u.userAvatarURL,
      })),
    };
  },

  // 上传图片
  uploadImage(file) {
    // 检查文件类型
    const validTypes = [".jpg", ".jpeg", ".png", ".gif", ".mp4"];
    const fileExt = file.name.toLowerCase().slice(file.name.lastIndexOf("."));
    if (!validTypes.includes(fileExt)) {
      return Promise.reject(
        new Error("不支持的文件格式，仅支持 jpg, jpeg, png, gif, mp4")
      );
    }

    // 检查文件大小（20MB）
    if (file.size > 20 * 1024 * 1024) {
      return Promise.reject(new Error("文件大小不能超过20MB"));
    }

    return request.upload("/api/v3/uploads", [file]);
  },
};
