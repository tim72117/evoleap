// courses 的介面文字(繁中,基準)。英文在 ../en/courses.ts,鍵要一模一樣。
export const courses = {
  // ---------- 課程資料裡的固定格式(catalog.ts、levels.ts 的中文標籤;英文版依中文對照) ----------
  /** 等級標籤(course.level、levelLabel):起步、零基礎、基礎、中階…… */
  levelName: (level: string) => level,
  /** 課程地圖的開放標示(ACCESS_LABEL):免費 */
  accessName: (label: string) => label,
  /** 第 N 課 */
  lessonN: (n: string) => `第 ${n} 課`,
  /** 單課的特殊名稱(lesson.label):序章 */
  lessonName: (label: string) => label,
  /** 規劃中章節的編號(chapter.label):單元 N、期末專案、主題 N、4.1 */
  chapterName: (label: string) => label,
  /** 課程資料裡的課程長度(「約 15 分」);minutes 是換算後的分鐘數 */
  lessonLength: (raw: string, _minutes: number) => raw,
  /** 總時長 */
  aboutMinutes: (total: number) => `約 ${total} 分鐘`,
  aboutHours: (hours: number, minutes: number) => `約 ${hours} 小時${minutes ? ` ${minutes} 分` : ''}`,
  lessonCount: (n: number) => `${n} 課`,
  minutes: (n: number) => `${n} 分鐘`,
  views: (n: number) => `觀看 ${n.toLocaleString('zh-TW')} 次`,
  progressLoadFailed: '讀不到學習進度',

  // ---------- 共用 ----------
  breadcrumb: '麵包屑',
  courseMap: '課程地圖',
  planned: '規劃中',
  prevLesson: '上一課',
  nextLesson: '下一課',
  nextChapter: '下一章',
  /** 同一個主題的下一門課 */
  nextCourse: '下一章',
  prevChapter: '上一章',
  backTo: '回到',
  courseOverview: '課程總覽',
  backToOverview: '回課程總覽',

  // ---------- 全部課程(CourseListPage) ----------
  list: {
    intro: '依主題列出所有課程。標示「規劃中」的課程名稱與內容仍在規劃，可能調整。',
    topicsLabel: '課程主題',
    hotTagsLabel: '熱門主題標籤',
    openN: (n: number) => `已開放 ${n} 課`,
    draftN: (n: number) => `草稿 ${n} 課`,
    otherPlanned: '其他規劃中',
    seoTitle: '全部課程：從零基礎到 AI 互動軟體',
    viewMap: '看課程地圖',
  },

  // ---------- 單課頁的已發布/草稿切換(DraftSwitch,只有管理員看得到) ----------
  draftSwitch: {
    label: '腳本版本',
    published: '已發布',
    draft: '草稿',
    viewing: '正在看草稿',
    onlyDraft: '尚未發布，只有草稿',
    noDraft: '沒有草稿，目前是已發布版本',
  },

  // ---------- 課程總覽(CourseOverviewPage) ----------
  overview: {
    start: '開始學習',
    content: '課程內容',
    intro: '課程簡介',
    about: '課程說明',
    signInToLearn: '登入後學習',
    hiddenUnit: '先不公開（僅管理員可見）',
    interactive: '互動',
    mcp: 'MCP',
    listLoading: '正在讀取課程資訊…',
    listError: '無法讀取課程資訊，請稍後再試。',
  },

  // ---------- 合作課程 onagent 的總覽頁(OnagentOverviewPage);只寫兩課腳本裡真的有的內容 ----------
  onagent: {
    partner: '合作課程',
    firstLesson: '開始第一課',
    seeMap: '看課程地圖',
    mockLabel: '示意畫面：客人在客服框問「Amy 星期三有空嗎？」並請 AI 助理訂位，沙龍週曆的那一格標上預約',
    mockSim: '示意畫面',
    mockCalendar: 'Acme 沙龍預約',
    mockChat: '客服',
    mockAsk: 'Amy 星期三有空嗎？',
    mockOpen: '有的，11am 有空檔。要幫你訂嗎？',
    mockBook: '幫我訂',
    mockDone: '訂好了：Wed, 11am, Amy',
    rolesTitle: '看懂誰決定、誰執行',
    rolesLead: '客人打一句話，背後是三個分工。',
    roles: [
      { who: '開發者', title: '定義工具', text: '用名稱、描述與參數，說清楚工具能做什麼。', code: 'check_availability' },
      { who: 'AI 模型', title: '決定呼叫哪一個', text: '看客人的話，選工具、填參數。', code: '{ stylist: "Amy" }' },
      { who: '你的網頁', title: '執行', text: '前端 handler 查資料、改週曆，再把結果交回模型。', code: 'defineTool' },
    ],
    mapLead: '先看完成品，再打開幕後。',
    points: {
      '1.1': ['看客人打字查空檔、完成預約', '自己當客人試一次，看週曆怎麼變'],
      '1.2': ['打開幕後，看每次工具呼叫的參數與回傳', '認識工具定義、前端 handler 與 onagent 步驟', '用兩題確認誰決定、誰執行'],
    } as Record<string, string[]>,
    open: '進入這一課',
  },

  // ---------- 規劃中的課程與章節(PlannedPages) ----------
  plannedPages: {
    chapterGoal: '這一章的目標',
    unitSummary: (course: string, unit: string) => `${course}的規劃主題之一：${unit}。詳細內容規劃中。`,
    afterDone: (result: string) => `完成後：${result}`,
    comingSoon: '這一章的影片與操作步驟製作中，完成後會在這裡上架。',
    pager: '上一章與下一章',
  },

  // ---------- AI 互動軟體中階(主題頁的課程介紹區塊 home/TopicSections) ----------
  aiAgent: {
    outcomesEyebrow: '學習成果',
    outcomesTitle: '你會學到什麼',
    outcomesLead: '完成這堂課後，你將能夠：',
    audienceEyebrow: '適合對象',
    audienceTitle: '這堂課適合誰',
    fit: '適合',
    notFit: '較不適合',
    prerequisites: '需要具備的背景知識',
    unitsEyebrow: '課程單元',
    unitsTitle: '從第一個工具到上線的整合應用',
    unitsLead: '每個單元都有明確的學習目標與動手實作。單元內容持續規劃與更新中。',
    concepts: '對應概念',
    practice: '實作',
    teachingEyebrow: '教學方式',
    teachingTitle: '影片加實作，一次只講一個想法',
    teachingLead: '課程的切片長度、腳本與錄製方式，依據線上課程設計研究整理出的製作原則。',
  },

  // ---------- 單課頁(LessonPage) ----------
  lesson: {
    prompt: '提示詞',
    nowPlaying: '播放中',
    playFromStep: '從這一步開始播放',
    stepInVideo: (n: number) => `這一步在影片 ${n} 示範`,
    videoN: (n: number) => `影片 ${n}`,
    noPrompt: '這一步是介面操作，不需要提示詞。',
    expected: '應該看到',
    note: '注意',
    nextStep: '下一步',
    prevStep: '上一步',
    nextStepKey: '下一步（→）',
    prevStepKey: '上一步（←）',
    /** 「登入」連結後面接的說明 */
    guestHint: '後會記住你看到哪裡，下次從這裡接著看；未登入不會儲存播放進度。',
    videos: '本課影片',
    followSteps: '跟著步驟做',
    totalSteps: (n: number) => `共 ${n} 步`,
    stepN: (n: number) => `第 ${n} 步`,
    ofSteps: (n: number) => `${n} 步`,
    goal: '目標',
    railFoot: '影片播到哪一步就展開哪一步；也可以自己點開任一步。',
    wrapUpLink: '完成檢核 ↓',
    lessonGoal: '這一課的目標',
    wrapUp: '完成檢核',
    deliverable: '完成後你會有',
    materials: '需要準備',
    tryYourOwn: '換成你自己的點子',
    pager: '上一課與下一課',
    finishCourse: '完成這門課',
    backToMap: '回到課程地圖',

    // ---- 所有課的單課頁共用(軟體課、網頁、上線、兒童、Claude Code;標籤與標題的規則見 content/lessonDisplay.ts) ----
    /** 互動版:左上角回課程總覽 */
    back: '← 課程',
    /** 浮在左上角、頁面上的「回課程地圖」 */
    backToCourseMap: '← 課程地圖',
    /** 上一課 / 下一課連結:label 是課的標籤(第 N 課、序章) */
    prev: (label: string) => `← 上一課：${label}`,
    next: (label: string) => `下一課：${label} →`,
    nextChapter: (level: string) => `下一章：${level} →`,
    /** 沒有下一課時連回課程地圖 */
    courseMapNext: '課程地圖 →',
    /** 登入提示的說明句(「登入」按鈕在它後面) */
    resumeAfterSignIn: '登入後會記住你看到哪裡，下次從這裡接著看。',
    loginNote: '前五課可以直接預覽，之後的課程要登入才能觀看。登入後也會記錄你的播放進度。',
    kidsLoginNote: '前五課可以直接預覽，之後的課登入後就能學習，也會記錄孩子上到哪裡。',
    draft: (title: string) => `${title}（草稿）`,
    /** 瀏覽器分頁標題(document.title 的頁名):課名｜課程名稱 */
    docTitle: (title: string, course: string) => `${title}｜${course}`,
  },

  // ---------- 要登入的單課頁(LoginGate、routes.tsx) ----------
  gate: {
    checkFailed: '暫時無法確認登入狀態，請重新整理再試一次。',
    reload: '重新整理',
    signInOrUp: '登入或註冊',
    note: '前五課可以直接預覽；其他課程登入後免費觀看。登入後也會記錄你的播放進度。',
  },

  // ---------- 模擬播放器(MockPlayer) ----------
  mock: {
    label: (title: string) => `預覽大綱：${title}`,
    badge: '預覽大綱 · ',
    badgePlanned: '影片規劃中',
    pressPlay: '按下播放預覽大綱',
    opening: '開場：目標 → 步驟拆解',
  },

  // ---------- 即時教學畫面(LivePlayer) ----------
  live: {
    cannotPlay: '無法播放：',
    practice: {
      open: '動手試試',
      title: '練習：Claude Code',
      note: '這是模擬畫面，不會真的動到你的檔案。點下面的標籤按鈕練習，做錯了可以按「重來」。',
      reset: '重來',
      close: '關閉',
      moreTitle: '試試看',
      createFile: '請 AI 建立 hello.txt',
      createFileUser: '幫我建立 hello.txt，內容是「你好」',
      createFileQ: '要建立這個檔案嗎？',
      allowed: '好，已建立 hello.txt。',
      denied: '好，我不會建立這個檔案。',
      replyToTyped: '這是練習用的畫面，不會真的執行。試試看上面的按鈕，或請 AI 建立 hello.txt。',
      modes: { auto: '自動允許', ask: '動手前先問', plan: '先規劃', accept: '自動接受修改' },
      mode: '權限模式：{mode}',
      send: '送出',
      error: '這個操作現在做不了：',
    },
  },
}
