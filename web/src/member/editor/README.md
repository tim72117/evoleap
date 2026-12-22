# 影片編輯器(會員空間 /member/editor,試作)

使用者建立影片的介面。和 MCP 共用同一份後端即時腳本(`server/internal/api/livescript.go`):編輯器改完整份腳本 PUT 回去,後端推新版本,
預覽、時間軸、MCP 看到的永遠是同一份。

## 版面
```
┌ 頂列:連線、版本、復原/重做、方向、角色預覽開關 ─────────────────────────┐
│ 左面板(腳本｜素材庫*｜旁白*｜轉場*) │ 預覽播放器 │ 右面板(屬性｜角色預覽｜AI·MCP*｜匯出*) │
├ 時間軸:左邊圖層(演員表),右邊刻度尺、章節、旁白、各演員的步驟區塊、播放頭 ──────────┤
```
\* = 模擬(之後取捨)。

## 區塊與負責檔案(只透過 `editorStore` 溝通,不互相引用)
| 區塊 | 檔案 | 說明 |
|---|---|---|
| 頁面骨架 | `VideoEditorPage.tsx` | 版面、分頁、連線 |
| 共用狀態 | `contract.ts`、`editorStore.ts`、`liveDoc.ts`、`timelineModel.ts` | store、存檔、後端連線、時間表整理 |
| 預覽播放器 | `PreviewPlayer.tsx` | 舞台 + 外殼、載入腳本、回報、截圖與操控指令 |
| 時間軸 | `Timeline.tsx`、`timelineOps.ts` | 圖層、刻度、播放頭、區塊選取/拖曳/縮放 |
| 角色預覽 | `ActorLab.tsx`、`actorCatalog.ts` | 單獨演一位演員、編輯動作、加入時間軸 |
| 側邊面板 | `panels/*` | 屬性、腳本、素材庫、旁白、轉場、AI·MCP、匯出 |
| MCP | `server/cmd/evoleap/mcp.go`、`livescript.go` | 時間軸、操控、截圖、演員目錄工具 |
