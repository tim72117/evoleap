# ai-assistant 設計

目標:互動課沒有「外框演員」;舞台直接載入多個頂層演員(基底、AI 助手、播放器、工具內容…各自排位),動作用 `on` 指定演員。

## 1. 職責
| 職責 | 誰負責 | 狀態 |
|---|---|---|
| 浮動鈕/面板/建議提問/送出流程/asksOn/aiOpen·aiClose·aiSend·aiChoose | `ai-assistant` | 已做 |
| 面板內的畫面(對話、思考、工具卡、確認卡、輸入框) | 展示員(presenter);`claude` 用 claude-desktop | claude 已做;gemini、自訂未做 |
| 基底、工具內容 | 各自是 cast 裡的頂層演員,`layout.place` 排位 | 已做 |
| 位置、大小、前後順序、開關、停靠 | 舞台(flatStage / stageUnits) | 已做 |
| `result`/`aiApply`/`autoApply`/`resultCue`(把 AI 結果套到別的演員) | 引擎依 `on` 派給指定演員 | 未做(ai-assistant 遇到 `result` 丟錯) |
| 工具面板(`tools`/`tool*`) | 舞台對頂層演員的呈現(panel/dock 版位) | 未做 |
| `ai.looks`、`sessions`、`triggers` | 展示員切換 / 刪除 | 未做 |

## 2. cast 形狀
```json
"cast": {
  "ed": {"actor":"editor","props":{...}},
  "as": {"actor":"ai-assistant","place":"full","props":{"presenter":"claude","ai":{...},"asks":{...}}}
}
"stage": {"focus":"as","with":["ed","pl"]}
```
同名動作有多位演員會時,demo 與 initial 步驟必須寫 `on`;學員只能操作 focus 演員。

## 3. 展示員介面(presenters.ts)
`Presenter{name, mount(host,props)→{draw(chat,p,ms), composer{input,typed,placeholder,send,dock,emptyText}, target(name), setDark(on)}}`。共通回覆詞彙 = claude-desktop 的 thinking/say/tool/edit/todos/ask/choose/mode。狀態(asks、chat、flow、queue)全在 ai-assistant 的 model.ts;展示員只畫。

## 4. 契約名稱
`data-t="af:*"`、`.af-fab/.af-panel/.af-chip/.af-attend` 沿用(腳本與網頁素材的 `data-bw-press` 也用 `af:`,改名要連腳本一起轉)。
