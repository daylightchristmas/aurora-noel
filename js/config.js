// 极光圣诞树 · 配置、主题与分享链接编解码
// 所有主题均为本项目原创配色与命名，不取自任何上游项目。

export const MAX_PHOTOS = 6;
export const MAX_LEN = { line: 22, to: 18 };

export const THEMES = {
  aurora: {
    id: 'aurora',
    name: '冰雪极光',
    en: 'AURORA',
    orb: ['#7ef7ee', '#6b7dff', '#0c2b4a'],
    bgTop: '#030a1a',
    bgBottom: '#072235',
    bgGlow: '#1a6f9a',
    auroraA: '#3ef0d0',
    auroraB: '#7a6bff',
    auroraC: '#ff8fd8',
    auroraStrength: 1.0,
    colLow: '#1fc9c2',
    colMid: '#8af2ff',
    colHigh: '#ffffff',
    colAccent: '#ffe6ad',
    snow: '#d6f4ff',
    ground: '#49dcff',
    groundAccent: '#7a6bff',
    star: '#fff4d2',
    orn: ['#9fe9ff', '#f2fdff', '#ffd9a6', '#a99bff', '#ffffff'],
    lightA: '#49dcff',
    lightB: '#8f7bff',
    bloom: { strength: 0.5, radius: 0.5, threshold: 0.46 },
    ui: { accent: '#7df3ff', accent2: '#b8a6ff' },
  },
  gold: {
    id: 'gold',
    name: '经典鎏金',
    en: 'GILT',
    orb: ['#ffe2a1', '#ff9a4d', '#5a2a0d'],
    bgTop: '#0c0703',
    bgBottom: '#261307',
    bgGlow: '#7d4217',
    auroraA: '#ffc35c',
    auroraB: '#ff7a3c',
    auroraC: '#ffe9b0',
    auroraStrength: 0.88,
    colLow: '#c97a1e',
    colMid: '#ffd47a',
    colHigh: '#fff7e0',
    colAccent: '#ffb35c',
    snow: '#ffe9c2',
    ground: '#ffb04d',
    groundAccent: '#ff6b3c',
    star: '#fff1c9',
    orn: ['#ffd27a', '#fff3d1', '#c8892f', '#2fae86', '#ffe9b8'],
    lightA: '#ffb04d',
    lightB: '#ff6b3c',
    bloom: { strength: 0.46, radius: 0.48, threshold: 0.46 },
    ui: { accent: '#ffd27a', accent2: '#ff9d5c' },
  },
  rose: {
    id: 'rose',
    name: '粉色梦幻',
    en: 'BLUSH',
    orb: ['#ffc0e2', '#b18cff', '#4a1338'],
    bgTop: '#170612',
    bgBottom: '#36102c',
    bgGlow: '#8a2f63',
    auroraA: '#ff8fc7',
    auroraB: '#b18cff',
    auroraC: '#ffe0ad',
    auroraStrength: 0.95,
    colLow: '#e85fa6',
    colMid: '#ffb7dc',
    colHigh: '#fff2fa',
    colAccent: '#ffe7b0',
    snow: '#ffe6f5',
    ground: '#ff86c8',
    groundAccent: '#b18cff',
    star: '#fff0d8',
    orn: ['#ffc0e0', '#fff5fb', '#ffd9a0', '#c3a4ff', '#ff8fc7'],
    lightA: '#ff86c8',
    lightB: '#b18cff',
    bloom: { strength: 0.48, radius: 0.52, threshold: 0.46 },
    ui: { accent: '#ffa9d4', accent2: '#c5a4ff' },
  },
  oriental: {
    id: 'oriental',
    name: '东方新年',
    en: 'LACQUER',
    orb: ['#ffd06a', '#ff5b4d', '#5c130d'],
    bgTop: '#150303',
    bgBottom: '#320c09',
    bgGlow: '#8f2a17',
    auroraA: '#ff5f45',
    auroraB: '#ffb347',
    auroraC: '#ffe7b8',
    auroraStrength: 0.85,
    colLow: '#e23b2a',
    colMid: '#ff9a4a',
    colHigh: '#ffe9b8',
    colAccent: '#ffd76a',
    snow: '#ffe0c4',
    ground: '#ff7a45',
    groundAccent: '#ffb347',
    star: '#ffe7b0',
    orn: ['#ffd06a', '#ff5b4d', '#ffe9b8', '#e23b2e', '#ffb347'],
    lightA: '#ff6b45',
    lightB: '#ffb347',
    bloom: { strength: 0.48, radius: 0.48, threshold: 0.46 },
    ui: { accent: '#ffc46b', accent2: '#ff6f5c' },
  },
  cyber: {
    id: 'cyber',
    name: '赛博霓虹',
    en: 'NEON',
    orb: ['#5ff3ff', '#ff5ce8', '#240a4a'],
    bgTop: '#04010f',
    bgBottom: '#150533',
    bgGlow: '#3a1670',
    auroraA: '#ff3df2',
    auroraB: '#2ee6ff',
    auroraC: '#8a6bff',
    auroraStrength: 1.05,
    colLow: '#2fd6ff',
    colMid: '#7af9ff',
    colHigh: '#ffffff',
    colAccent: '#ff5ce8',
    snow: '#c9f7ff',
    ground: '#ff3df2',
    groundAccent: '#2ee6ff',
    star: '#f6ffff',
    orn: ['#3ff4ff', '#ff54e8', '#f4ff7a', '#a07bff', '#ffffff'],
    lightA: '#ff3df2',
    lightB: '#2ee6ff',
    bloom: { strength: 0.54, radius: 0.54, threshold: 0.44 },
    ui: { accent: '#5ff3ff', accent2: '#ff5ce8' },
  },
};

export const THEME_ORDER = ['aurora', 'gold', 'rose', 'oriental', 'cyber'];

// 全部使用系统字体栈：不加载网络字体，离线与国内网络环境下排版稳定。
export const FONTS = {
  serif: {
    name: '宋体雅致',
    en: 'Serif',
    stack: '"Noto Serif SC","Source Han Serif SC","Songti SC","STSong","SimSun","Georgia",serif',
  },
  sans: {
    name: '现代无衬线',
    en: 'Sans',
    stack: '"PingFang SC","Microsoft YaHei","Noto Sans SC","Helvetica Neue",Arial,sans-serif',
  },
  kai: {
    name: '楷体书法',
    en: 'Kai',
    stack: '"Kaiti SC","STKaiti","KaiTi","BiauKai","Noto Serif SC",serif',
  },
  round: {
    name: '圆体温柔',
    en: 'Rounded',
    stack: '"Yuanti SC","YouYuan","PingFang SC","Microsoft YaHei",sans-serif',
  },
  mono: {
    name: '等宽极客',
    en: 'Mono',
    stack: '"JetBrains Mono","Cascadia Code","SFMono-Regular",Consolas,"PingFang SC","Microsoft YaHei",monospace',
  },
};
export const FONT_ORDER = ['serif', 'sans', 'kai', 'round', 'mono'];

export const COLOR_PRESETS = [
  { name: '雪白', value: '#eef8ff' },
  { name: '冰蓝', value: '#9fe9ff' },
  { name: '暖金', value: '#ffe2ad' },
  { name: '樱粉', value: '#ffb3d6' },
  { name: '珊瑚', value: '#ff9b8a' },
  { name: '薄荷', value: '#b9ffdc' },
];

// ------------------------------------------------------------ 内置旋律（原创八音盒小调）
// 这些曲目是本项目原创的简单旋律，由 js/chimes.js 用 Web Audio 现场合成，不需要任何音频文件；
// 纯享链接里只写一个 id（如 bgm=snowfall），客户打开即可听到，不经过服务器、不受上传文件缺失影响。
// lead: [音符名或 null(休止), 拍数]；chords: 每小节 1 或 2 个和弦（音符名数组）；beatsPerBar: 每小节拍数
export const BGM_TRACKS = {
  snowfall: {
    id: 'snowfall',
    name: '雪夜铃音',
    en: 'SNOWFALL CHIMES',
    desc: '4/4 舒缓',
    bpm: 76,
    beatsPerBar: 4,
    jingle: false,
    lead: [
      ['E5', 1], ['G5', 1], ['E5', 0.5], ['D5', 0.5], ['C5', 1],
      ['A4', 1], ['C5', 1], ['E5', 1], ['A5', 1],
      ['A5', 0.5], ['G5', 0.5], ['F5', 1], ['A5', 1], ['C6', 1],
      ['B5', 1], ['G5', 1], ['D5', 1], ['G5', 1],
      ['E5', 1.5], ['G5', 0.5], ['C6', 1], ['B5', 1],
      ['A5', 0.5], ['G5', 0.5], ['E5', 1], ['G5', 1], ['B5', 1],
      ['A5', 1], ['F5', 1], ['G5', 1], ['B5', 1],
      ['C6', 2], ['G5', 1], ['E5', 1],
    ],
    chords: [
      [['C4', 'E4', 'G4']],
      [['A3', 'C4', 'E4']],
      [['F3', 'A3', 'C4']],
      [['G3', 'B3', 'D4']],
      [['C4', 'E4', 'G4']],
      [['E3', 'G3', 'B3']],
      [['F3', 'A3', 'C4'], ['G3', 'B3', 'D4']],
      [['C4', 'E4', 'G4']],
    ],
  },
  waltz: {
    id: 'waltz',
    name: '壁炉圆舞',
    en: 'FIRESIDE WALTZ',
    desc: '3/4 圆舞',
    bpm: 92,
    beatsPerBar: 3,
    jingle: false,
    lead: [
      ['A5', 1], ['C6', 1], ['A5', 1],
      ['D5', 1], ['F5', 1], ['A5', 1],
      ['Bb5', 1], ['D6', 1], ['Bb5', 1],
      ['G5', 1], ['E5', 1], ['G5', 1],
      ['A5', 1.5], ['G5', 0.5], ['F5', 1],
      ['D5', 1], ['F5', 1], ['A5', 1],
      ['Bb5', 1], ['E5', 1], ['G5', 1],
      ['F5', 3],
    ],
    chords: [
      [['F3', 'A3', 'C4']],
      [['D3', 'F3', 'A3']],
      [['Bb3', 'D4', 'F4']],
      [['C4', 'E4', 'G4']],
      [['F3', 'A3', 'C4']],
      [['D3', 'F3', 'A3']],
      [['G3', 'Bb3', 'D4'], ['C4', 'E4', 'G4']],
      [['F3', 'A3', 'C4']],
    ],
  },
  sleigh: {
    id: 'sleigh',
    name: '星光滑步',
    en: 'STARLIGHT SLEIGH',
    desc: '4/4 雪橇铃',
    bpm: 112,
    beatsPerBar: 4,
    jingle: true,
    lead: [
      ['B4', 0.5], ['D5', 0.5], ['G5', 1], ['E5', 0.5], ['D5', 0.5], ['B4', 1],
      ['E5', 0.5], ['G5', 0.5], ['B5', 1], ['A5', 0.5], ['G5', 0.5], ['E5', 1],
      ['C5', 0.5], ['E5', 0.5], ['G5', 1], ['F#5', 0.5], ['E5', 0.5], ['D5', 1],
      ['D5', 0.5], ['F#5', 0.5], ['A5', 1], ['D6', 1], ['A5', 1],
      ['B5', 1], ['G5', 0.5], ['A5', 0.5], ['B5', 0.5], ['D6', 0.5], ['B5', 1],
      ['G5', 0.5], ['E5', 0.5], ['G5', 1], ['B5', 1], ['E5', 1],
      ['E5', 1], ['G5', 1], ['F#5', 1], ['A5', 1],
      ['G5', 2], ['B4', 1], ['D5', 1],
    ],
    chords: [
      [['G3', 'B3', 'D4']],
      [['E3', 'G3', 'B3']],
      [['C4', 'E4', 'G4']],
      [['D3', 'F#3', 'A3']],
      [['G3', 'B3', 'D4']],
      [['E3', 'G3', 'B3']],
      [['C4', 'E4', 'G4'], ['D3', 'F#3', 'A3']],
      [['G3', 'B3', 'D4']],
    ],
  },
};
export const BGM_ORDER = ['snowfall', 'waltz', 'sleigh'];

// ------------------------------------------------------------ 纯享页界面多语言
// 纯享链接默认英语（lang 省略即 en）；业务可在面板选默认语言，客户打开后也能在左下角切换。
// 只翻译界面按钮、手势提示、照片预览提示与眉题（FOR … · CHRISTMAS 2026）；
// 两行祝福由业务自己填写，不做机器翻译。
const photoKeys = (alt, hint, close) => ({ photoAlt: alt, photoHint: hint, photoClose: close });
const errKeys = (title, hint) => ({ errLink: title, errLinkHint: hint });

export const PURE_LANGS = {
  en: {
    id: 'en', name: 'English', short: 'EN', htmlLang: 'en',
    eyebrow: (to) => (to ? `FOR ${to.toUpperCase()} · CHRISTMAS 2026` : 'MERRY CHRISTMAS · 2026'),
    scatter: 'Scatter the Lights', gather: 'Gather the Starlight',
    musicOn: 'Play Music', musicOff: 'Pause Music', lang: 'Language',
    gestureOn: 'Hand Gesture', gestureOff: 'Stop Gesture',
    gestureTip: 'Pinch = tree · Open thumb & index (7) = logo',
    gStarting: 'Starting camera…', gOpen: 'Open thumb & index (7) · Logo', gFist: '🤏 Pinch · Tree',
    gUnclear: 'Recognizing · Pinch or open thumb & index (7) toward the camera', gNoHand: 'No hand detected · Put your hand in frame',
    gReady: 'Hand gesture control is on', gClosed: 'Hand gesture control is off',
    gErrCam: 'Camera permission denied or unavailable', gErrModel: 'Could not load gesture model',
    gErrRuntime: 'Gesture recognition interrupted', gFail: 'Could not start gesture control',
    ...photoKeys('Photo gift', 'Tap anywhere to close', 'Close photo preview'),
    ...errKeys('This greeting link is invalid or expired', 'Check your connection and try again, or ask the sender for a new link'),
  },
  zh: {
    id: 'zh', name: '简体中文', short: '中文', htmlLang: 'zh-CN',
    eyebrow: (to) => (to ? `致 ${to} · 圣诞 2026` : '圣诞快乐 · 2026'),
    scatter: '让粒子散开', gather: '让星光聚成树',
    musicOn: '开启音乐', musicOff: '暂停音乐', lang: '语言',
    gestureOn: '手势互动', gestureOff: '关闭手势',
    gestureTip: '🤏 捏合变树 · 拇指食指张开比 7 变 LOGO',
    gStarting: '正在启动摄像头…', gOpen: '拇指食指张开（比 7）· 变 LOGO', gFist: '🤏 捏合 · 变树',
    gUnclear: '识别中 · 请正对镜头捏合或张开拇指食指（比 7）', gNoHand: '未检测到手 · 把手放进画面',
    gReady: '手势识别已开启 · 捏合变树，比 7 变 LOGO', gClosed: '手势控制已关闭',
    gErrCam: '摄像头权限被拒绝或不可用', gErrModel: '手势识别模型加载失败',
    gErrRuntime: '手势识别中断', gFail: '手势启动失败',
    ...photoKeys('照片礼物', '点击任意位置关闭', '关闭照片预览'),
    ...errKeys('这份祝福链接已失效或暂时打不开', '请检查网络后重试，或向发送者索取新的链接'),
  },
  'zh-Hant': {
    id: 'zh-Hant', name: '繁體中文', short: '繁中', htmlLang: 'zh-Hant',
    eyebrow: (to) => (to ? `致 ${to} · 聖誕 2026` : '聖誕快樂 · 2026'),
    scatter: '讓粒子散開', gather: '讓星光聚成樹',
    musicOn: '開啟音樂', musicOff: '暫停音樂', lang: '語言',
    gestureOn: '手勢互動', gestureOff: '關閉手勢',
    gestureTip: '🤏 捏合變樹 · 拇指食指張開比 7 變 LOGO',
    gStarting: '正在啟動鏡頭…', gOpen: '拇指食指張開（比 7）· 變 LOGO', gFist: '🤏 捏合 · 變樹',
    gUnclear: '辨識中 · 請正對鏡頭捏合或張開拇指食指（比 7）', gNoHand: '未偵測到手 · 把手放進畫面',
    gReady: '手勢辨識已開啟 · 捏合變樹，比 7 變 LOGO', gClosed: '手勢控制已關閉',
    gErrCam: '鏡頭權限被拒絕或不可用', gErrModel: '手勢辨識模型載入失敗',
    gErrRuntime: '手勢辨識中斷', gFail: '手勢啟動失敗',
    ...photoKeys('照片禮物', '點擊任意位置關閉', '關閉照片預覽'),
    ...errKeys('這份祝福連結已失效或暫時打不開', '請檢查網路後重試，或向發送者索取新的連結'),
  },
  ja: {
    id: 'ja', name: '日本語', short: 'JA', htmlLang: 'ja',
    eyebrow: (to) => (to ? `${to} へ · クリスマス 2026` : 'メリークリスマス · 2026'),
    scatter: '光を散らす', gather: '星を集めてツリーに',
    musicOn: '音楽を再生', musicOff: '音楽を一時停止', lang: '言語',
    gestureOn: 'ハンドジェスチャー', gestureOff: 'ジェスチャー停止',
    gestureTip: 'つまむ＝ツリー · 親指と人差し指を開いて7＝LOGO',
    gStarting: 'カメラを起動中…', gOpen: '親指と人差し指で7 · LOGO', gFist: '🤏 つまむ · ツリー',
    gUnclear: '認識中 · カメラに手を向けてください', gNoHand: '手を検出できません · 手を画面に入れてください',
    gReady: 'ジェスチャー認識を開始しました', gClosed: 'ジェスチャー認識を停止しました',
    gErrCam: 'カメラの許可が拒否されたか利用できません', gErrModel: 'ジェスチャーモデルを読み込めませんでした',
    gErrRuntime: 'ジェスチャー認識が中断されました', gFail: 'ジェスチャーを開始できません',
    ...photoKeys('フォトギフト', 'どこでもタップして閉じる', '写真プレビューを閉じる'),
    ...errKeys('このリンクは無効か、現在開けません', '通信状況を確認して再試行するか、送信者に新しいリンクを依頼してください'),
  },
  vi: {
    id: 'vi', name: 'Tiếng Việt', short: 'VI', htmlLang: 'vi',
    eyebrow: (to) => (to ? `GỬI ${to.toUpperCase()} · GIÁNG SINH 2026` : 'GIÁNG SINH AN LÀNH · 2026'),
    scatter: 'Phát tán ánh sáng', gather: 'Tụ ánh sao thành cây',
    musicOn: 'Bật nhạc', musicOff: 'Tắt nhạc', lang: 'Ngôn ngữ',
    gestureOn: 'Điều khiển cử chỉ', gestureOff: 'Tắt cử chỉ',
    gestureTip: 'Chụm ngón = cây · Mở ngón cái & trỏ (số 7) = logo',
    gStarting: 'Đang khởi động camera…', gOpen: 'Ngón cái & trỏ (7) · Logo', gFist: '🤏 Chụm · Cây',
    gUnclear: 'Đang nhận diện · Hướng bàn tay về camera', gNoHand: 'Chưa thấy bàn tay · Đưa tay vào khung hình',
    gReady: 'Đã bật nhận diện cử chỉ', gClosed: 'Đã tắt điều khiển cử chỉ',
    gErrCam: 'Quyền camera bị từ chối hoặc không khả dụng', gErrModel: 'Không tải được mô hình cử chỉ',
    gErrRuntime: 'Nhận diện cử chỉ bị gián đoạn', gFail: 'Không thể bật điều khiển cử chỉ',
    ...photoKeys('Quà ảnh', 'Chạm bất kỳ đâu để đóng', 'Đóng xem ảnh'),
    ...errKeys('Liên kết này không hợp lệ hoặc tạm thời không mở được', 'Kiểm tra kết nối và thử lại, hoặc xin người gửi liên kết mới'),
  },
  fil: {
    id: 'fil', name: 'Filipino', short: 'FIL', htmlLang: 'fil',
    eyebrow: (to) => (to ? `PARA KAY ${to.toUpperCase()} · PASKO 2026` : 'MALIGAYANG PASKO · 2026'),
    scatter: 'Ikalat ang mga ilaw', gather: 'Tipunin ang mga bituin',
    musicOn: 'I-play ang musika', musicOff: 'I-pause ang musika', lang: 'Wika',
    gestureOn: 'Gesture control', gestureOff: 'Itigil ang gesture',
    gestureTip: 'Pinch = puno · Buksan ang hinlalaki at hintuturo (7) = logo',
    gStarting: 'Sinisimulan ang camera…', gOpen: 'Hinlalaki at hintuturo (7) · Logo', gFist: '🤏 Pinch · Puno',
    gUnclear: 'Kinikilala · Itapat ang palad sa camera', gNoHand: 'Walang kamay · Ilagay ang kamay sa frame',
    gReady: 'Naka-on na ang gesture recognition', gClosed: 'Naka-off na ang gesture control',
    gErrCam: 'Tinanggihan o hindi available ang camera', gErrModel: 'Hindi ma-load ang gesture model',
    gErrRuntime: 'Naantala ang gesture recognition', gFail: 'Hindi masimulan ang gesture control',
    ...photoKeys('Regalo na larawan', 'I-tap kahit saan upang isara', 'Isara ang preview ng larawan'),
    ...errKeys('Hindi valid o hindi mabuksan ngayon ang link na ito', 'Suriin ang koneksyon at subukang muli, o humingi ng bagong link sa nagpadala'),
  },
  es: {
    id: 'es', name: 'Español', short: 'ES', htmlLang: 'es',
    eyebrow: (to) => (to ? `PARA ${to.toUpperCase()} · NAVIDAD 2026` : 'FELIZ NAVIDAD · 2026'),
    scatter: 'Dispersar las luces', gather: 'Reunir las estrellas',
    musicOn: 'Activar música', musicOff: 'Pausar música', lang: 'Idioma',
    gestureOn: 'Control por gestos', gestureOff: 'Detener gestos',
    gestureTip: 'Pellizcar = árbol · Abrir pulgar e índice (7) = logo',
    gStarting: 'Iniciando cámara…', gOpen: 'Pulgar e índice (7) · Logo', gFist: '🤏 Pellizcar · Árbol',
    gUnclear: 'Reconociendo · Muestra la palma a la cámara', gNoHand: 'Sin mano · Coloca la mano en el encuadre',
    gReady: 'Control por gestos activado', gClosed: 'Control por gestos desactivado',
    gErrCam: 'Permiso de cámara denegado o no disponible', gErrModel: 'No se pudo cargar el modelo de gestos',
    gErrRuntime: 'Reconocimiento de gestos interrumpido', gFail: 'No se pudo iniciar el control por gestos',
    ...photoKeys('Regalo con foto', 'Toca en cualquier lugar para cerrar', 'Cerrar vista de foto'),
    ...errKeys('Este enlace no es válido o no se puede abrir ahora', 'Revisa tu conexión e inténtalo de nuevo, o pide un enlace nuevo a quien te lo envió'),
  },
  it: {
    id: 'it', name: 'Italiano', short: 'IT', htmlLang: 'it',
    eyebrow: (to) => (to ? `PER ${to.toUpperCase()} · NATALE 2026` : 'BUON NATALE · 2026'),
    scatter: 'Disperdi le luci', gather: 'Raccogli le stelle',
    musicOn: 'Attiva musica', musicOff: 'Metti in pausa', lang: 'Lingua',
    gestureOn: 'Controllo gesti', gestureOff: 'Ferma gesti',
    gestureTip: 'Pizzica = albero · Apri pollice e indice (7) = logo',
    gStarting: 'Avvio fotocamera…', gOpen: 'Pollice e indice (7) · Logo', gFist: '🤏 Pizzica · Albero',
    gUnclear: 'Riconoscimento · Mostra la mano alla fotocamera', gNoHand: "Nessuna mano · Metti la mano nell'inquadratura",
    gReady: 'Controllo gesti attivo', gClosed: 'Controllo gesti disattivato',
    gErrCam: 'Permesso fotocamera negato o non disponibile', gErrModel: 'Impossibile caricare il modello gesti',
    gErrRuntime: 'Riconoscimento gesti interrotto', gFail: 'Impossibile avviare il controllo gesti',
    ...photoKeys('Regalo con foto', 'Tocca ovunque per chiudere', 'Chiudi anteprima foto'),
    ...errKeys('Questo link non è valido o al momento non si apre', 'Controlla la connessione e riprova, oppure chiedi un nuovo link a chi te l’ha inviato'),
  },
  fr: {
    id: 'fr', name: 'Français', short: 'FR', htmlLang: 'fr',
    eyebrow: (to) => (to ? `POUR ${to.toUpperCase()} · NOËL 2026` : 'JOYEUX NOËL · 2026'),
    scatter: 'Disperser les lumières', gather: 'Rassembler les étoiles',
    musicOn: 'Activer la musique', musicOff: 'Pause musique', lang: 'Langue',
    gestureOn: 'Contrôle par gestes', gestureOff: 'Arrêter les gestes',
    gestureTip: 'Pincer = sapin · Ouvrir pouce et index (7) = logo',
    gStarting: 'Démarrage de la caméra…', gOpen: 'Pouce et index (7) · Logo', gFist: '🤏 Pincer · Sapin',
    gUnclear: 'Reconnaissance · Montrez votre main à la caméra', gNoHand: 'Aucune main · Placez votre main dans le cadre',
    gReady: 'Contrôle par gestes activé', gClosed: 'Contrôle par gestes désactivé',
    gErrCam: 'Accès caméra refusé ou indisponible', gErrModel: 'Échec du chargement du modèle de gestes',
    gErrRuntime: 'Reconnaissance des gestes interrompue', gFail: 'Impossible de démarrer le contrôle par gestes',
    ...photoKeys('Cadeau photo', "Touchez n'importe où pour fermer", "Fermer l'aperçu de la photo"),
    ...errKeys('Ce lien est invalide ou ne s’ouvre pas pour le moment', 'Vérifiez votre connexion et réessayez, ou demandez un nouveau lien à l’expéditeur'),
  },
  de: {
    id: 'de', name: 'Deutsch', short: 'DE', htmlLang: 'de',
    eyebrow: (to) => (to ? `FÜR ${to.toUpperCase()} · WEIHNACHTEN 2026` : 'FROHE WEIHNACHTEN · 2026'),
    scatter: 'Lichter streuen', gather: 'Sterne zum Baum sammeln',
    musicOn: 'Musik abspielen', musicOff: 'Musik pausieren', lang: 'Sprache',
    gestureOn: 'Gestenerkennung', gestureOff: 'Gesten stoppen',
    gestureTip: 'Kneifen = Baum · Daumen & Zeigefinger öffnen (7) = Logo',
    gStarting: 'Kamera wird gestartet…', gOpen: 'Daumen & Zeigefinger (7) · Logo', gFist: '🤏 Kneifen · Baum',
    gUnclear: 'Erkennung · Hand zur Kamera zeigen', gNoHand: 'Keine Hand · Hand ins Bild halten',
    gReady: 'Gestenerkennung ist aktiv', gClosed: 'Gestenerkennung gestoppt',
    gErrCam: 'Kamerazugriff verweigert oder nicht verfügbar', gErrModel: 'Gestenerkennungsmodell konnte nicht geladen werden',
    gErrRuntime: 'Gestenerkennung unterbrochen', gFail: 'Gestenerkennung konnte nicht gestartet werden',
    ...photoKeys('Foto-Geschenk', 'Zum Schließen tippen', 'Foto-Vorschau schließen'),
    ...errKeys('Dieser Link ist ungültig oder gerade nicht erreichbar', 'Prüfe deine Verbindung und versuche es erneut oder bitte den Absender um einen neuen Link'),
  },
  pt: {
    id: 'pt', name: 'Português', short: 'PT', htmlLang: 'pt',
    eyebrow: (to) => (to ? `PARA ${to.toUpperCase()} · NATAL 2026` : 'FELIZ NATAL · 2026'),
    scatter: 'Espalhar as luzes', gather: 'Reunir as estrelas',
    musicOn: 'Tocar música', musicOff: 'Pausar música', lang: 'Idioma',
    gestureOn: 'Controle por gestos', gestureOff: 'Parar gestos',
    gestureTip: 'Pinçar = árvore · Abrir polegar e indicador (7) = logo',
    gStarting: 'Iniciando a câmera…', gOpen: 'Polegar e indicador (7) · Logo', gFist: '🤏 Pinçar · Árvore',
    gUnclear: 'Reconhecendo · Mostre a mão à câmera', gNoHand: 'Sem mão · Coloque a mão no enquadramento',
    gReady: 'Controle por gestos ativado', gClosed: 'Controle por gestos desativado',
    gErrCam: 'Permissão de câmera negada ou indisponível', gErrModel: 'Falha ao carregar o modelo de gestos',
    gErrRuntime: 'Reconhecimento de gestos interrompido', gFail: 'Não foi possível iniciar o controle por gestos',
    ...photoKeys('Presente com foto', 'Toque em qualquer lugar para fechar', 'Fechar prévia da foto'),
    ...errKeys('Este link é inválido ou não abre no momento', 'Verifique sua conexão e tente novamente, ou peça um novo link a quem enviou'),
  },
  nl: {
    id: 'nl', name: 'Nederlands', short: 'NL', htmlLang: 'nl',
    eyebrow: (to) => (to ? `VOOR ${to.toUpperCase()} · KERSTMIS 2026` : 'FIJNE KERST · 2026'),
    scatter: 'Verspreid de lichtjes', gather: 'Verzamel de sterren',
    musicOn: 'Muziek aan', musicOff: 'Muziek pauzeren', lang: 'Taal',
    gestureOn: 'Gebaarbeheer', gestureOff: 'Gebaren stoppen',
    gestureTip: 'Knijpen = boom · Duim & wijsvinger open (7) = logo',
    gStarting: 'Camera wordt gestart…', gOpen: 'Duim & wijsvinger (7) · Logo', gFist: '🤏 Knijpen · Boom',
    gUnclear: 'Herkenning · Houd je hand voor de camera', gNoHand: 'Geen hand · Plaats je hand in beeld',
    gReady: 'Gebaarherkenning is actief', gClosed: 'Gebaarherkenning gestopt',
    gErrCam: 'Cameratoegang geweigerd of niet beschikbaar', gErrModel: 'Kan gebarenmodel niet laden',
    gErrRuntime: 'Gebaarherkenning onderbroken', gFail: 'Kan gebaarbeheer niet starten',
    ...photoKeys('Fotocadeau', 'Tik ergens om te sluiten', 'Fotovoorbeeld sluiten'),
    ...errKeys('Deze link is ongeldig of werkt nu niet', 'Controleer je verbinding en probeer het opnieuw, of vraag de afzender om een nieuwe link'),
  },
  pl: {
    id: 'pl', name: 'Polski', short: 'PL', htmlLang: 'pl',
    eyebrow: (to) => (to ? `DLA ${to.toUpperCase()} · BOŻE NARODZENIE 2026` : 'WESOŁYCH ŚWIĄT · 2026'),
    scatter: 'Rozsyp światła', gather: 'Zbierz gwiazdy w choinkę',
    musicOn: 'Włącz muzykę', musicOff: 'Wstrzymaj muzykę', lang: 'Język',
    gestureOn: 'Sterowanie gestami', gestureOff: 'Zatrzymaj gesty',
    gestureTip: 'Uszczypnij = choinka · Otwórz kciuk i palec (7) = logo',
    gStarting: 'Uruchamianie kamery…', gOpen: 'Kciuk i palec (7) · Logo', gFist: '🤏 Uszczypnij · Choinka',
    gUnclear: 'Rozpoznawanie · Skieruj dłoń do kamery', gNoHand: 'Brak dłoni · Umieść dłoń w kadrze',
    gReady: 'Sterowanie gestami włączone', gClosed: 'Sterowanie gestami wyłączone',
    gErrCam: 'Dostęp do kamery odrzucony lub niedostępny', gErrModel: 'Nie udało się wczytać modelu gestów',
    gErrRuntime: 'Rozpoznawanie gestów przerwane', gFail: 'Nie udało się uruchomić sterowania gestami',
    ...photoKeys('Prezent ze zdjęciem', 'Dotknij w dowolnym miejscu, aby zamknąć', 'Zamknij podgląd zdjęcia'),
    ...errKeys('Ten link jest nieprawidłowy lub chwilowo nie działa', 'Sprawdź połączenie i spróbuj ponownie albo poproś nadawcę o nowy link'),
  },
  ru: {
    id: 'ru', name: 'Русский', short: 'RU', htmlLang: 'ru',
    eyebrow: (to) => (to ? `ДЛЯ ${to.toUpperCase()} · РОЖДЕСТВО 2026` : 'С РОЖДЕСТВОМ · 2026'),
    scatter: 'Рассыпать огни', gather: 'Собрать звёзды в ёлку',
    musicOn: 'Включить музыку', musicOff: 'Пауза', lang: 'Язык',
    gestureOn: 'Управление жестами', gestureOff: 'Остановить жесты',
    gestureTip: 'Щипок = ёлка · Открыть большой и указательный (7) = логотип',
    gStarting: 'Запуск камеры…', gOpen: 'Большой и указательный (7) · Логотип', gFist: '🤏 Щипок · Ёлка',
    gUnclear: 'Распознавание · Покажите ладонь камере', gNoHand: 'Рука не найдена · Поместите руку в кадр',
    gReady: 'Управление жестами включено', gClosed: 'Управление жестами выключено',
    gErrCam: 'Доступ к камере запрещён или недоступен', gErrModel: 'Не удалось загрузить модель жестов',
    gErrRuntime: 'Распознавание жестов прервано', gFail: 'Не удалось запустить управление жестами',
    ...photoKeys('Фотоподарок', 'Нажмите в любом месте, чтобы закрыть', 'Закрыть просмотр фото'),
    ...errKeys('Эта ссылка недействительна или сейчас не открывается', 'Проверьте соединение и попробуйте снова или попросите отправителя прислать новую ссылку'),
  },
  ar: {
    id: 'ar', name: 'العربية', short: 'AR', htmlLang: 'ar',
    eyebrow: (to) => (to ? `إلى ${to} · عيد الميلاد 2026` : 'عيد ميلاد سعيد · 2026'),
    scatter: 'بعثر الأضواء', gather: 'اجمع النجوم',
    musicOn: 'تشغيل الموسيقى', musicOff: 'إيقاف الموسيقى', lang: 'اللغة',
    gestureOn: 'التحكم بالإيماءات', gestureOff: 'إيقاف الإيماءات',
    gestureTip: 'قرصة = شجرة · افتح الإبهام والسبابة (7) = الشعار',
    gStarting: 'جارٍ تشغيل الكاميرا…', gOpen: 'الإبهام والسبابة (7) · الشعار', gFist: '🤏 قرصة · شجرة',
    gUnclear: 'جارٍ التعرّف · وجّه يدك إلى الكاميرا', gNoHand: 'لا توجد يد · ضع يدك داخل الإطار',
    gReady: 'تم تفعيل التعرّف على الإيماءات', gClosed: 'تم إيقاف التحكم بالإيماءات',
    gErrCam: 'تم رفض إذن الكاميرا أو أنها غير متاحة', gErrModel: 'تعذّر تحميل نموذج الإيماءات',
    gErrRuntime: 'انقطع التعرّف على الإيماءات', gFail: 'تعذّر تشغيل التحكم بالإيماءات',
    ...photoKeys('هدية صورة', 'اضغط في أي مكان للإغلاق', 'إغلاق معاينة الصورة'),
    ...errKeys('هذا الرابط غير صالح أو يتعذر فتحه الآن', 'تحقق من الاتصال وحاول مرة أخرى، أو اطلب من المرسل رابطًا جديدًا'),
  },
};
// 手势玩法指引（纯享页右上角「?」按钮与指引弹窗）各语言文案：gHelp = 标题/按钮，gClose = 关闭
const GESTURE_HELP_TEXT = {
  en: ['How it works', 'Close'],
  zh: ['手势玩法', '关闭'],
  'zh-Hant': ['手勢玩法', '關閉'],
  ja: ['ジェスチャーの使い方', '閉じる'],
  vi: ['Cách dùng cử chỉ', 'Đóng'],
  fil: ['Paano gamitin', 'Isara'],
  es: ['Cómo funciona', 'Cerrar'],
  it: ['Come funziona', 'Chiudi'],
  fr: ['Comment ça marche', 'Fermer'],
  de: ['So funktioniert’s', 'Schließen'],
  pt: ['Como funciona', 'Fechar'],
  nl: ['Zo werkt het', 'Sluiten'],
  pl: ['Jak to działa', 'Zamknij'],
  ru: ['Как это работает', 'Закрыть'],
  ar: ['كيف يعمل', 'إغلاق'],
};
for (const [id, [gHelp, gClose]] of Object.entries(GESTURE_HELP_TEXT)) {
  if (PURE_LANGS[id]) {
    PURE_LANGS[id].gHelp = gHelp;
    PURE_LANGS[id].gClose = gClose;
  }
}
export const PURE_LANG_ORDER = ['en', 'zh', 'zh-Hant', 'ja', 'vi', 'fil', 'es', 'it', 'fr', 'de', 'pt', 'nl', 'pl', 'ru', 'ar'];

export const DEFAULT_CONFIG = {
  theme: 'aurora',
  line1: '愿你的每一个冬夜',
  line2: '都有极光落在窗前',
  to: 'Daylight',
  font: 'serif',
  fontSize: 50,
  color: '#eef8ff',
  bgm: 'snowfall', // 内置旋律 id；'' 表示不带音乐
  lang: 'en', // 纯享页默认界面语言（PURE_LANGS 中任一 id，共 15 种），默认英语
};

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

export function normalizeHex(hex) {
  if (typeof hex !== 'string') return null;
  let h = hex.trim();
  if (/^[0-9a-f]{6}$/i.test(h)) h = '#' + h;
  return /^#[0-9a-f]{6}$/i.test(h) ? h.toLowerCase() : null;
}

/** 只接受已知字段，保证本地存储 / 分享链接里的内容不会污染配置 */
export function sanitizeConfig(raw, base = DEFAULT_CONFIG) {
  const out = { ...base };
  if (!raw || typeof raw !== 'object') return out;
  if (typeof raw.theme === 'string' && THEMES[raw.theme]) out.theme = raw.theme;
  if (typeof raw.font === 'string' && FONTS[raw.font]) out.font = raw.font;
  if (typeof raw.line1 === 'string') out.line1 = raw.line1.replace(/[\r\n]/g, ' ').slice(0, MAX_LEN.line);
  if (typeof raw.line2 === 'string') out.line2 = raw.line2.replace(/[\r\n]/g, ' ').slice(0, MAX_LEN.line);
  if (typeof raw.to === 'string') out.to = raw.to.replace(/[\r\n]/g, ' ').slice(0, MAX_LEN.to);
  const fs = Number(raw.fontSize);
  if (Number.isFinite(fs)) out.fontSize = Math.round(clamp(fs, 28, 96));
  const color = normalizeHex(raw.color);
  if (color) out.color = color;
  if (typeof raw.bgm === 'string') out.bgm = BGM_TRACKS[raw.bgm] ? raw.bgm : '';
  if (typeof raw.lang === 'string' && PURE_LANGS[raw.lang]) out.lang = raw.lang;
  return out;
}

const B64U = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function toBase64Url(b64) {
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  let s = str.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return s;
}

/** 只接受我们自己写出的紧凑 JPEG（data:image/jpeg;base64,…），其它一律丢弃 */
export function compactPhotoToToken(dataUrl) {
  if (typeof dataUrl !== 'string') return '';
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m || m[1].length > 60000) return '';
  return toBase64Url(m[1]);
}

// 文案压缩：ASCII 短文本直接写；中文等非 ASCII 文本写成 * + base64url(UTF-8)。
// 中文 1 字约 3 个字符（而不是 URL 编码的 9 个），链接更短；* 不在 ASCII 明文白名单里，不会与普通文本冲突。
const shareTextEncoder = new TextEncoder();
const shareTextDecoder = new TextDecoder();

function packText(value) {
  const s = typeof value === 'string' ? value : '';
  if (!s) return '';
  if (/^[A-Za-z0-9 ._-]+$/.test(s)) return s;
  let bin = '';
  for (const b of shareTextEncoder.encode(s)) bin += String.fromCharCode(b);
  const packed = '*' + toBase64Url(btoa(bin));
  const rawLen = new URLSearchParams({ x: s }).toString().length - 2;
  return packed.length < rawLen ? packed : s;
}

function unpackText(value) {
  const s = typeof value === 'string' ? value : '';
  if (s[0] !== '*') return s;
  const body = s.slice(1);
  if (!/^[A-Za-z0-9_-]+$/.test(body)) return s;
  try {
    const bin = atob(fromBase64Url(body));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return shareTextDecoder.decode(bytes);
  } catch (err) {
    return s;
  }
}

/**
 * 生成分享用的 hash 参数（不含 #）
 * 链接最短原则：只写非默认字段（主题/字体/字号/颜色是默认值就不写）、文案用 packText 压缩；
 * 缺省字段在 decodeSharePayload 里按默认值补齐，旧链接（带 v=1 与全部字段）仍可正常解析。
 * @param {object} config
 * @param {{ mode?: 'view', photos?: string[] }} [opts] view = 纯享模式（客户只可互动）；photos 为压缩后的 JPEG dataURL
 */
export function encodeShareConfig(config, opts = {}) {
  const p = new URLSearchParams();
  if (config.theme && config.theme !== DEFAULT_CONFIG.theme) p.set('theme', config.theme);
  if (config.line1) p.set('l1', packText(config.line1));
  if (config.line2) p.set('l2', packText(config.line2));
  if (config.to) p.set('to', packText(config.to));
  if (config.font && config.font !== DEFAULT_CONFIG.font) p.set('font', config.font);
  if (Number(config.fontSize) !== DEFAULT_CONFIG.fontSize) p.set('size', String(config.fontSize));
  const color = normalizeHex(config.color);
  if (color && color !== DEFAULT_CONFIG.color) p.set('color', color.slice(1));
  // 内置旋律只写 id，客户打开即可播放；'' 或不认识的值不写（缺省 bgm 仍表示无音乐，保持旧链接语义）
  if (BGM_TRACKS[config.bgm]) p.set('bgm', config.bgm);
  // 纯享页默认语言：默认英语不写参数（旧链接也按英语）；非英语才带 lang
  if (config.lang && config.lang !== 'en' && PURE_LANGS[config.lang]) p.set('lang', config.lang);
  if (opts.mode === 'view') {
    p.set('mode', 'view');
    const tokens = (Array.isArray(opts.photos) ? opts.photos : [])
      .map(compactPhotoToToken)
      .filter(Boolean)
      .slice(0, MAX_PHOTOS);
    if (tokens.length) p.set('ph', tokens.join('.'));
  }
  return p.toString();
}

/** 解析分享链接 hash 的完整载荷；无效则返回 null */
export function decodeSharePayload(hash) {
  if (!hash || hash.length < 2) return null;
  try {
    const p = new URLSearchParams(hash.replace(/^#/, ''));
    // 认不出任何已知字段（例如手误的 #s=ab 或随便敲的片段）→ 整条忽略，不覆盖本机配置
    const KNOWN_KEYS = ['v', 'theme', 'l1', 'l2', 'to', 'font', 'size', 'color', 'bgm', 'lang', 'mode', 'ph'];
    if (!KNOWN_KEYS.some((k) => p.has(k))) return null;
    const theme = p.get('theme') || DEFAULT_CONFIG.theme;
    if (!THEMES[theme]) return null;
    const raw = {
      theme,
      line1: unpackText(p.get('l1') ?? ''),
      line2: unpackText(p.get('l2') ?? ''),
      to: unpackText(p.get('to') ?? ''),
      font: p.get('font') ?? DEFAULT_CONFIG.font,
      fontSize: p.get('size') ?? DEFAULT_CONFIG.fontSize,
      color: p.get('color') ?? DEFAULT_CONFIG.color,
      // 旧链接没有 bgm 参数时按「无音乐」处理，避免给历史链接凭空加声音
      bgm: p.get('bgm') ?? '',
      lang: p.get('lang') ?? 'en',
    };
    if (!FONTS[raw.font]) raw.font = DEFAULT_CONFIG.font;
    const config = sanitizeConfig(raw, { ...DEFAULT_CONFIG, line1: '', line2: '', to: '' });
    const mode = p.get('mode') === 'view' ? 'view' : 'edit';
    let photos = [];
    if (mode === 'view' && p.get('ph')) {
      photos = p.get('ph')
        .split('.')
        .filter((t) => /^[A-Za-z0-9_-]{80,80000}$/.test(t))
        .slice(0, MAX_PHOTOS)
        .map((t) => `data:image/jpeg;base64,${fromBase64Url(t)}`);
    }
    return { config, mode, photos };
  } catch (err) {
    return null;
  }
}

/** 解析分享链接的 hash；无效则返回 null（仅返回配置，兼容旧调用） */
export function decodeShareConfig(hash) {
  const payload = decodeSharePayload(hash);
  return payload ? payload.config : null;
}

export function hexToRgba(hex, alpha = 1) {
  const h = normalizeHex(hex) || '#ffffff';
  const r = parseInt(h.slice(1, 3), 16);
  const g = parseInt(h.slice(3, 5), 16);
  const b = parseInt(h.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
