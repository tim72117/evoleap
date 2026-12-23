// 風格目錄:風格選擇視窗(StylePicker)列出的內建美術風格。guide 是選定後交給 AI 的繪製指引(MCP 讀到選擇時一併取得)。
export interface StyleOption {
  id: string
  name: string
  /** 一句話特色 */
  tagline: string
  /** 適合的主題 */
  audience: string
  /** 4~5 個色碼 */
  palette: string[]
  /** 給 AI 的風格指引 */
  guide: string
}

export const STYLES: StyleOption[] = [
  {
    id: 'pixel',
    name: '像素風',
    tagline: '方塊點陣、復古遊戲機的味道',
    audience: '程式教學、遊戲化、闖關學習',
    palette: ['#1a1c2c', '#5d275d', '#b13e53', '#ef7d57', '#ffcd75'],
    guide:
      '像素風:畫面用固定的小格子(例如 8px 一格)組成,所有座標與尺寸都用格子的整數倍,不要出現圓弧與斜線抗鋸齒。svg 根元素與每個形狀加 shape-rendering="crispEdges",以 rect 一格一格堆出角色與場景。嚴格限色(最多 8~16 色),不用漸層與透明度,陰影用深一階的色塊表示。輪廓用 1 格寬的深色邊。文字用等寬粗體、字距寬鬆,像 8-bit 遊戲介面。動畫用逐格跳動(steps)而不是平滑移動。',
  },
  {
    id: 'geometric',
    name: '幾何扁平',
    tagline: '圓、三角、方塊拼出乾淨的圖形',
    audience: '概念說明、企業簡報、科技產品',
    palette: ['#1f3a5f', '#2d7dd2', '#f4b942', '#ef5b5b', '#f4f1ea'],
    guide:
      '幾何扁平風:所有物件只用圓形、矩形、三角形、半圓與圓角方塊組成,純色填滿,不描邊或只用極細的同色描邊,不用漸層、陰影與紋理。配色取 4~5 色的對比色票,背景用米白或單一深色。構圖強調對齊、等距與對稱,留白充足。角色簡化成幾個基本形狀(頭=圓、身體=圓角方、四肢=細長矩形)。字體用無襯線幾何體(類似 Poppins、Futura),字重粗細分明。動畫用乾淨的平移、縮放與旋轉,緩動用 ease-in-out。',
  },
  {
    id: 'doodle',
    name: '手繪塗鴉',
    tagline: '像隨手畫在筆記本上的線條',
    audience: '輕鬆講解、創意發想、生活小技巧',
    palette: ['#222222', '#ff6f59', '#ffd23f', '#3bceac', '#fffdf5'],
    guide:
      '手繪塗鴉風:線條不要太直,用帶有輕微抖動的 path(用 Q/C 曲線、座標加 ±1~2px 的隨機偏移)畫輪廓,stroke-linecap 與 stroke-linejoin 設 round,線寬約 3~4px,深灰或黑色。上色刻意「塗出界」:色塊偏移輪廓幾 px,用飽和的暖色與亮黃、薄荷綠,背景是米白紙張色,可加淡淡的格線或橫線。補上星星、箭頭、底線、爆炸框等塗鴉裝飾。字體用手寫體(如 Caveat、Patrick Hand),略微傾斜。動畫用手繪描線(stroke-dashoffset)逐筆畫出來。',
  },
  {
    id: 'watercolor',
    name: '水彩繪本',
    tagline: '柔和暈染、溫暖的童書插畫感',
    audience: '兒童故事、繪本、自然與生活主題',
    palette: ['#a8d5ba', '#f7c59f', '#8ecae6', '#e5989b', '#fdf6e3'],
    guide:
      '水彩繪本風:色塊用低飽和的粉嫩色,fill-opacity 約 0.5~0.8,多層半透明形狀互相重疊,讓重疊處自然變深。邊緣柔和:套用 feGaussianBlur(stdDeviation 1~3)加上 feTurbulence + feDisplacementMap 製造不規則的暈染邊,不用硬邊黑描線,若需要輪廓用淡淡的深棕鉛筆線(stroke-opacity 0.5、細線)。背景為米黃的水彩紙色,可疊淡淡的紙紋雜訊。構圖圓潤、留白呼吸。字體用圓潤的手寫或襯線體。動畫節奏緩慢,以淡入淡出與緩緩飄移為主。',
  },
  {
    id: 'papercut',
    name: '剪紙拼貼',
    tagline: '一層層紙片疊出來的立體陰影',
    audience: '節慶、文化主題、故事型內容',
    palette: ['#e63946', '#f4a261', '#2a9d8f', '#264653', '#f1faee'],
    guide:
      '剪紙拼貼風:每個物件都是一片「紙」:純色填滿、邊緣略帶不規則的剪裁感(用多邊形或帶小缺口的 path),不描邊。層次靠陰影:每一層下方加一個偏移 (2~4px, 3~6px) 的 feDropShadow 或半透明深色複製形狀,越上層陰影越大,營造紙片疊放的厚度。遠景用深色、近景用亮色,色票飽和且彼此對比。可加撕紙邊、鋸齒邊與細小的紙紋雜訊。字體用粗圓體或像貼上去的字卡。動畫用像定格動畫的輕微抖動與逐片滑入。',
  },
  {
    id: 'crayon',
    name: '蠟筆童趣',
    tagline: '粗粗的蠟筆筆觸,像小朋友的畫',
    audience: '幼兒教育、親子共學、遊戲活動',
    palette: ['#e4572e', '#ffc914', '#17bebb', '#76b041', '#2e282a'],
    guide:
      '蠟筆童趣風:輪廓用很粗的描邊(stroke-width 6~9)與 round 端點,顏色鮮豔飽和(紅、黃、藍綠、草綠)。填色要有蠟筆的顆粒感:對形狀套用 feTurbulence(baseFrequency 約 0.8)搭配 feDisplacementMap 讓邊緣粗糙,再用 feComposite 疊出紙張底紋的露白。形狀刻意歪斜、比例誇張(大頭小身體),不追求精準對齊。背景為白色或淡奶油色紙。字體用圓胖的童趣體,可有大小不一的字母。動畫用彈跳與擺動,節奏活潑。',
  },
  {
    id: 'isometric',
    name: '等角立體',
    tagline: '30° 斜視角的小方塊世界',
    audience: '系統架構、城市與空間、產品流程',
    palette: ['#2b2d42', '#8d99ae', '#4cc9f0', '#f72585', '#edf2f4'],
    guide:
      '等角立體風:所有物件採 30° 等角投影,x 軸沿右下 (cos30, sin30)、y 軸沿左下,垂直軸向上,不使用透視。每個方塊由三個菱形/平行四邊形面組成:頂面最亮、左面中間、右面最暗(同色相三個明度)。用 transform 的 matrix(0.866 0.5 -0.866 0.5 0 0) 把平面圖形貼到地面,物件靠 z 順序由後往前排列。線條極簡或無描邊,用地面格線與淡淡的投影增加空間感。字體用乾淨的無襯線,標註沿著等角軸傾斜。動畫沿等角軸移動與堆疊。',
  },
  {
    id: 'chalkboard',
    name: '黑板粉筆',
    tagline: '深綠黑板上的粉筆板書',
    audience: '課堂教學、數學與公式、步驟推導',
    palette: ['#1f3b2d', '#f5f5f0', '#f7e08a', '#f4a6b7', '#9ad1e6'],
    guide:
      '黑板粉筆風:背景是深綠或深灰黑板(#1f3b2d 附近),加上極淡的擦拭痕跡(低透明度的白色寬筆刷)。所有線條用粉筆白為主,輔以粉黃、粉紅、粉藍,線寬 2~4px、stroke-linecap round,並套用輕微 feTurbulence 位移讓線條邊緣粗糙帶粉塵感。形狀只描邊不填色(或用斜線排線填色),像手寫板書,可加底線、箭頭、圈起重點與方程式。字體用粉筆手寫體(如 Gloria Hallelujah),略不規則。動畫用逐筆寫出(stroke-dashoffset),像老師邊講邊寫。',
  },
  {
    id: 'blueprint',
    name: '藍圖線稿',
    tagline: '工程藍曬圖:深藍底、白細線與標註',
    audience: '硬體與機構、工程原理、技術說明',
    palette: ['#0b3d91', '#1b5fc4', '#8fb8f0', '#d6e6ff', '#ffffff'],
    guide:
      '藍圖線稿風:背景為深藍(#0b3d91),疊上淡淡的方格(小格 10px、大格 50px,stroke-opacity 0.15~0.3)。所有物件只用白或淺藍的細線(stroke-width 1~1.5)描邊,不填色,或只用低透明度斜線排線表示剖面。必備工程元素:尺寸標註(兩端箭頭加數字)、中心線(點劃線 stroke-dasharray)、引出線與編號圈、右下角圖框標題欄。字體用等寬或工程字體(如 Share Tech Mono),全大寫或小字級。動畫用線稿由無到有描出,尺寸線隨後展開。',
  },
  {
    id: 'risograph',
    name: '復古印刷',
    tagline: '兩三色套印、偏移與網點的孔版質感',
    audience: '文創、個人品牌、復古海報感內容',
    palette: ['#ff48b0', '#0078bf', '#ffe800', '#00a95c', '#f5efe0'],
    guide:
      '復古印刷(Risograph)風:只用 2~3 個螢光油墨色(螢光粉、藍、黃),底色是微黃的紙色。每個顏色是一層獨立的圖層,刻意讓各層錯位 2~4px,重疊處用 mix-blend-mode: multiply 混出第三色。漸層與陰影改用網點(pattern 的圓點陣列、可旋轉 15°)與斜線排線表現,再疊上細顆粒雜訊(feTurbulence)。形狀大塊、構圖像海報,邊緣略粗糙、偶有漏印空白。字體用粗體無襯線或復古襯線,大字報式排版。動畫用逐層錯位滑入,像套印對位。',
  },
  {
    id: 'lowpoly',
    name: '低多邊形',
    tagline: '三角切面明暗堆出的立體幾何',
    audience: '動物與自然主題、產品展示、科普與品牌插畫',
    palette: ['#2f4a35', '#587a4d', '#8fae7a', '#d9e3c0', '#f7f2e7'],
    guide:
      '低多邊形(Low Poly)3D 幾何風:所有物體都由大小不一的三角形與多邊形切面拼成,不用曲線與描邊。同一個物體只用同一色相的 4~6 階明暗,每個切面填單一純色,靠相鄰切面的明暗差表現體積與受光:光源固定在左上,朝光的切面最亮、背光的切面最暗,切面之間不留縫(必要時加 0.5px 同色描邊避免接縫)。關節與轉折處切面密一點、平坦處切面大一點。可再加一片淺色的地面橢圓與極淡的投影。背景用奶白或淡色紙底,配色低飽和、偏自然的綠、灰、土黃,重點色只用一小塊。用 svg 的 polygon 畫,物體分成頭、身、四肢等群組,方便動畫:動畫用整組平移、旋轉與縮放(例如慢慢轉頭、漂浮),切面顏色不隨時間漸變。字體用乾淨的無襯線,字重適中。',
  },
]

export const STYLE_IDS: string[] = STYLES.map((s) => s.id)

/** 依 MCP 指定的 ids 取要顯示的風格;ids 省略或全部不存在就回傳全部 */
export function pickStyles(ids?: string[]): StyleOption[] {
  if (!ids?.length) return STYLES
  const set = new Set(ids)
  const list = STYLES.filter((s) => set.has(s.id))
  return list.length ? list : STYLES
}
