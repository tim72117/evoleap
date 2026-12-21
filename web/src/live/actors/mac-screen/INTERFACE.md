# mac-screen 介面規範

> 狀態:實驗(新演員,尚無腳本使用)    規範依據:`actor.ts`、`actor.css`(2026-12-18 撰寫)。對照文件:`../../README.md` 演員表、「浮動 AI(ai-assistant)」。

## 1. 用途

擬真的 macOS 桌面(選單列、原創桌布、Dock、桌面圖示;可用 `browse` 在桌面上開一個 Chrome 風格的瀏覽器視窗),表示「學員的電腦桌面」。可當舞台的基底演員。全部用 CSS 與內嵌 SVG 畫,沒有 Apple 的圖樣或桌布。

## 2. 使用概況

統計日 2026-12-18:新演員,用到的腳本 0 份。

## 3. props(登場設定)

| 欄位 | 型別 | 預設 | 必填 | 狀態 | 語意 | 依據 |
|---|---|---|---|---|---|---|
| `appName` | 非空字串 | `Finder` | 否 | 實驗 | 選單列的 App 名稱(粗體)。空字串或非字串 → init 丟錯 | `actor.ts` init |
| `time` | 非空字串 | `週三 9:41` | 否 | 實驗 | 選單列右邊的時間文字。固定字串,不讀真實時鐘(影片要能逐格重現) | `actor.ts` init |
| `wallpaper` | `dawn`、`meadow`、`dusk`、`ocean`、`sand` | `dawn` | 否 | 實驗 | 桌布(原創的柔和漸層與色塊)。其他值 → init 丟錯 | `actor.ts` init |
| `dock` | `(代號 \| { app, running? })[]` | finder(執行中)、browser、messages、notes、terminal、settings | 否 | 實驗 | Dock 的 App 與執行中小點。代號:`finder`、`browser`、`terminal`、`messages`、`notes`、`mail`、`code`、`settings`、`trash`;`trash` 不寫也固定顯示在分隔線之後。代號不認得 → init 丟錯。名稱與 `appName` 相同的 App 也會亮執行中小點 | `actor.ts` dockOf |
| `desktop` | `{ name, kind?: folder \| doc \| disk }[]` | `[]` | 否 | 實驗 | 桌面右上角一欄的圖示;窄畫面只留前兩個 | `actor.ts` mount |

props 不是開放的:多餘的鍵被悄悄忽略。

## 4. 動作(kinds / steps)

| 動作 | 欄位 | 時間(ms) | 前置條件 | 錯誤行為 | 狀態 | 依據 |
|---|---|---|---|---|---|---|
| `app` | 值:App 名稱(非空字串) | 300 | 無 | 空或非字串 → 丟錯 | 實驗 | `actor.ts` apply |
| `clock` | 值:時間文字(非空字串) | 300 | 無 | 空或非字串 → 丟錯 | 實驗 | `actor.ts` apply |
| `browse` | 值:`{ site, url, title, color? }`:`site` 是 browser 演員的網頁素材代號,`url` 是網址列文字,`title` 是分頁標題,`color` 是分頁 favicon 色塊(預設灰) | 550 | 無 | 缺任何必填字串 → 丟錯 | 實驗 | `actor.ts` apply |
| `closeWindow` | 值:`true` | 400 | 桌面上有開著的視窗 | 沒有視窗 → 丟錯 | 實驗 | `actor.ts` apply |

**桌面視窗(`browse`、`closeWindow`,2026-12-18)**:在桌布上、Dock 之上開一個瀏覽器視窗:外框是 browser 演員的外框模式(紅黃綠、帶色塊與標題的分頁、網址列;2026-12-21 起)、內容區是 browser 演員(`look: card`、`fill`)畫出網頁素材。視窗沒開時 `browse` 是開(淡入並浮起),已開時是換頁(沒有動畫);`closeWindow` 淡出關閉。同時只有一個視窗;手機大小(容器 ≤ 640px)視窗改成幾乎滿版:左右各留 0.7em、上面避開狀態列與動態島(top 3.4em)、下面避開底部 Dock 與 Home 指示條(bottom 8.6em),z-index 蓋過手機主畫面;外框列字級有上限,內容區可捲動。視窗在 Mac 螢幕(基底)裡面,flat 舞台已經把右側工具列的寬度從基底讓出去,所以不會被工具列、字幕、底部列蓋住。網頁素材放在 `src/content/live/<課程>/site/<代號>/`,`load` 會連同腳本用到的素材一起下載 browser。視窗裡的網頁不能互動(學員按不到)。CSS 注意:手機版 `.ms-win` 規則必須排在桌面 `.ms-win` 之後(同特異性,否則被蓋掉);`.A-mac-screen` 用 `isolation: isolate`,內部 z-index(手機層 3、視窗 4)不會蓋過播放器字幕(`.vp-caption` z-index 2)。虛擬滑鼠(`cursor()`):`browse` 先到 Dock 的瀏覽器圖示(pointer,視窗已開時略過)再到網址列 `win:addressbar`(text);`closeWindow` 到紅色關閉鈕 `win:close`(pointer)。

可用共同欄位 `ms` 覆寫長度。舞台的 `show` / `hide` 可以順便帶動作。

## 5. 目標(targets)

| 目標 | 解析結果 | 何時存在 |
|---|---|---|
| `window` | 整個桌面 | 一直 |
| `menubar` | 選單列 | 一直 |
| `dock` | Dock 本體 | 一直 |
| `dock:<代號>` | Dock 上的一個 App | 該 App 在 Dock 上 |
| `item:<名稱>` | 桌面圖示 | `desktop` 有該名稱 |
| `win` | 瀏覽器視窗 | 視窗開著時 |
| `win:addressbar` | 網址列 | 視窗開著時 |
| `win:close` | 紅色關閉鈕 | 視窗開著時 |
| `win:content` | 視窗內容區 | 視窗開著時 |

## 6. 狀態與 init/apply

外觀:最外圈是銀灰色金屬邊、裡面一圈黑色螢幕邊框,畫面縮進去,選單列中間有瀏海(內含鏡頭),畫面左上有淡淡的玻璃反光,桌布有細顆粒;容器寬度 640px 以下(手機大小)整個畫面轉成手機:圓角機身、動態島、狀態列(只留時鐘,取 `time` 裡的時間)、App 圖示格(訊息、備忘錄、郵件、瀏覽器、編輯器、終端機、設定、Finder)、底部 Dock(取 `dock` 前四個 App)、Home 指示條;桌機版的選單列、Dock、桌面圖示隱藏(純樣式,無 props)。

狀態 `{ appName, time }`;畫面是狀態的純函式,沒有 CSS animation/transition。`init` 驗證 `appName`、`time`、`wallpaper`、`dock`、`desktop`。尺寸全用 em,根字級由容器大小(container query 單位)決定:11–17px;容器 ≤ 640px 時選單列只留蘋果、App 名稱與時間,Dock 縮小。`page: true`,鋪滿所在容器。

## 7. 最小範例

```json
{
  "title": "桌面",
  "cast": { "mac": { "actor": "mac-screen", "props": { "appName": "Finder", "wallpaper": "dawn", "desktop": [{ "name": "專案", "kind": "folder" }] } } },
  "steps": [{ "show": "mac" }, { "app": "終端機" }, { "clock": "週三 9:42" }]
}
```

## 8. 隱性依賴與危險點

- Dock 圖示不是 `<button>`,右側工具列避讓(找基底上的按鈕)不會把它們當成要避開的按鈕;Mac 是獨立的角色,工具列是互動工具:舞台以 `--fs-gap-base` 把整個 Mac 螢幕(含外框)縮窄,讓出工具列的位置,工具列在 Mac 外面,不壓在外框上。
- App 名稱與 Dock 名稱靠完全相同的字串比對(`Finder`、`終端機`…),寫錯不報錯,只是小點不亮。

## 9. 異動紀錄

| 日期 | 版本 | 說明 |
|---|---|---|
| 2026-12-18 | — | 新增:ai-float 沒指定基底時的預設基底 |
| 2026-12-21 | — | 手機畫面、桌布、機身、App 圖示移到 `../iphone-screen/`(`screen.ts`、`screen.css`)共用,對外行為不變;新增給 `device` 用的內容插槽 `openMacWindow` |
| 2026-12-18 | — | 字級上限集中成 CSS 變數:`--ms-font-max`(桌面基準字級 17px)、`--ms-menu-max`(選單列、時鐘、手機狀態列 13px)、`--ms-label-max`(桌面圖示標籤、手機 App 名稱 12px)、`--ms-ui-max`(視窗的分頁、網址列、工具列 13px)、`--ms-page-max`(視窗裡網頁的基準字級 16px,蓋過 browser 的 webSize 行內字級);每個 `font-size` 都用 `min()`、`clamp()` 或這些變數,舞台再大字也不會無限變大(`cssFont.test.ts` 檢查)。手機大小的視窗改成幾乎滿版(不再略過視窗)。 |
| 2026-12-18 | — | 新增動作 `browse`、`closeWindow`(桌面上的瀏覽器視窗,內容是 browser 演員)、目標 `win`、`win:addressbar`、`win:close`、`win:content`;狀態多一個 `win`;加 `load`(下載 browser 與網頁素材) |

## 機器可讀規範(給 check-script-interface.mjs)

```interface-spec
{
  "actor": "mac-screen",
  "status": "experimental",
  "props": { "appName": "experimental", "time": "experimental", "wallpaper": "experimental", "dock": "experimental", "desktop": "experimental" },
  "propsOpen": false,
  "stepFields": [],
  "kinds": {
    "app": { "status": "experimental", "fields": [] },
    "clock": { "status": "experimental", "fields": [] },
    "browse": { "status": "experimental", "fields": [] },
    "closeWindow": { "status": "experimental", "fields": [] }
  },
  "targets": ["window", "menubar", "dock", "dock:*", "item:*", "win", "win:addressbar", "win:close", "win:content"],
  "targetsOpen": false
}
```
