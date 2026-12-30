# anim:給 AI 操作的 2D 動畫

場景是 JSON(範例 `web/art/anim/demo.json`),格式與動作清單見 `scripts/canvas/anim.mjs` 的 `guide()`(MCP 工具 `anim_guide`)。

```bash
npm run anim -- art/anim/demo.json check     # 自動檢查
npm run anim -- art/anim/demo.json sheet     # 影格拼圖(可加 from to 角色id)
npm run anim -- art/anim/demo.json preview   # 自動播放的 HTML
npm run anim -- character dot               # 角色設定圖(也可給角色 .json 檔)
```

## 各部位獨立曲線

`{"do":"curves","at":0,"channels":{…}}`:每個通道(`部件.rot|x|y|sx|sy|variant`、`root.x|y`)有自己的 keys、緩動(含 `anticipate`、`overshoot`、cubic-bezier)與 `delay`;格式見 `guide()`,示範 `web/art/anim/curves.json`(僵硬 vs 錯開)。

```bash
npm run anim -- art/anim/curves.json channels                 # 文字版攝影表
npm run anim -- art/anim/curves.json graph staggered          # 曲線圖 + 攝影表 PNG(--channels、--action、--from、--to、--no-speed)
npm run anim -- art/anim/curves.json edit stiff stagger 90 armNear forearmNear handNear tuft
npm run anim -- art/anim/curves.json edit stiff key armNear.rot 400 -100 overshoot
```

`edit` 另有 `set`、`delete`、`delay`、`convert`(keys → curves,畫面不變),會直接改寫場景檔。MCP 對應 `anim_channels`、`anim_graph`、`anim_channel_edit`。所有通道同時起停時 `check` 給 `[hint]`。

限制:`follow` 鏡頭、角色重疊檢查、次要動作甩動不看 `root` 通道;內建動作(走路、揮手)只能看曲線,不能逐通道改。

MCP(`evoleap-canvas`):`anim_character`、`anim_guide`、`anim_check`、`anim_sheet`、`anim_frame`、`anim_preview`。

檔案:`types`(資料格式)、`characters`(內建角色 dot)、`skeleton`(部件矩陣、IK)、`motion`(動作庫)、`render`(SVG、拼圖、預覽)、`check`(自動檢查)、`curves`(通道曲線、錯開、攝影表)、`curvegraph`(曲線圖)、`sheet`(角色設定圖)。
遠近:`depth.ts`(深度投影、鏡頭)、`sets.ts`(場景組 park、classroom、bobo-park、bobo-home;圖層、景物的 `aspect` 只給舞台佈景分橫直式,這裡的渲染只畫橫式),示範 `web/art/anim/park.json`。

佈景物件:`scenery.ts`(不依賴角色)。場景或場景組寫 `objects`(`svg` + `motion`:drift、sway、bob、fall)與 `scatter`(`count`/`every`、`x`、`y`、`depth`、`scale`、`jitter`、`seed`、`flip`),由 `(ms, seed)` 算出,可任意跳時間。沒寫 `y` 是地面物件(和角色依深度遮擋),寫了是空中物件。示範 `web/art/anim/scenery.json`,瀏覽器即時預覽 http://localhost:5190/art/anim/scenery.html 。

動畫感:`lively.ts`(預備收尾、手勢、跳躍)、`effects.ts`(漫畫效果、音效事件)、`diagrams.ts`(殘影、速度曲線),示範 `web/art/anim/lively.json`;`npm run anim -- art/anim/lively.json compare` 產生改前改後對照。

通用化:動作只認 `rig.ts` 的身體位置與表情名稱,距離用腿長比例;內建角色 dot、gan。新角色做完跑 `npm run anim -- matrix` 看相容性總表。

素材:內建角色與場景組是 `data/**.json`;專案自己的放 `web/art/anim/{characters,sets}/`。場景組可定義 `anchors`(具名位置)、`walkable`、`moods`;示範 `web/art/anim/class.json`。

全部是純函式,不依賴其他模組,Node 可直接載入(import 要寫 `.ts` 副檔名)。
