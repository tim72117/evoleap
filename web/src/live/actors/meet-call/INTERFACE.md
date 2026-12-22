# meet-call 介面規範

## 1. 用途
Google Meet 通話視窗(圓角、深色):meet.google.com 位址列、參與者畫面、說話者高亮與呼吸燈、參與者面板、底部工具列。只畫自己,人名與會議名稱由 props 帶入。

## 2. props
`title`(預設「週會」)、`time`、`url`、`me`、`people`(`[{name, role?: host|guest, claude?}]`,預設小明/Claude/小美)、`lang`(zh-TW|en)。

## 3. 動作
- `{ "speaker": "小美" | null }`:誰在說話;名字不在 people 裡會報錯。
- `{ "roster": true | false }`:開關參與者面板。

- `{ "claude": "idle" | "hear" | "think" }`:Claude 那格的橘色團塊,狀態寫在該格的 `data-claude`。idle 靜止微呼吸(預設);hear 聽到聲音:約 0.6 秒微放大(不送出擴散波),之後維持微放大;think 思考中:緩慢旋轉(約 10 秒一圈),並以有停頓的節奏起伏扭動(縱橫伸縮、傾斜,加上輕微漂移,像在思考)。扭動的條件是「think 或 Claude 正在說話(speaking)」,結束後再撐 0.5 秒(`data-run`,由演員維持,所以 think→idle→speaking 之間不停頓);之後動畫暫停在當下的角度與形狀,下次扭動從那裡接著轉,不歸零。畫面更新是就地更新(`patchDom`:只改變動的屬性與節點,Claude 團塊節點跨狀態、說話者、面板、逐字稿更新都保留),所以 CSS 動畫連續;動畫全用 CSS(`rotate`/`scale`/`translate` 獨立屬性)並一直掛在團塊上,以 `animation-play-state` 控制轉或停,不用每格 JS(互動示範的舞台只在動作變時才重畫)。hear 時團塊寬度由 38% 放到 41%(約 1.08 倍)。`prefers-reduced-motion`:不旋轉、不變形、不放大、沒有聲波,只把團塊略為變暗(0.88)表示狀態。與說話光暈(`voiceLevel`)互不影響。建議時序:小明出聲叫 Claude 時 `claude:"hear"`,約 1–2 秒後 `claude:"think"`,再過 2–3 秒浮動視窗出現,Claude 回應時 `claude:"idle"`。

目標:window、grid、roster、bar、`tile:<名稱>`。

## 4. 說話者呼吸燈
- 只有被高亮的說話者頭像(圓形首字與 Claude 團塊,兩者用同一套 drop-shadow 沿形體外擴三層泛光,範圍約 0.5/1.0/1.6em,音量低於門檻不亮、其上放大 2.4 倍;不再用圓環)外圍有光暈,顏色取該頭像色(Claude 為橘)。切換或 `null` 時舊燈以透明度淡出(0.15 秒)。
- 光暈只在「角色台詞」(角色自己的聲音,例如 demo 裡小明、小美、Claude 的 `say` 有配音)念出來時亮,亮度與大小(最大放大 1.45 倍)跟著 `frame.voiceLevel`(該台詞的音量 0..1,見 `live/README.md` 2A.1),演員以 CSS 變數 `--lv`、`--gs` 每格更新。旁白(老師講解)不驅動、也不使光暈亮起:`voiceLevel` 為 null(旁白、沒有台詞、台詞沒有 levels)時完全沒有光暈,只剩 `speaker` 的外框高亮,避免被誤認為正在說話。
- 光暈掛在「目前 `speaker` 高亮的人」身上,亮度由當下台詞的音量決定;腳本要讓 `speaker` 與台詞的說話人一致。
- `prefers-reduced-motion: reduce`:不縮放、不轉場,只依音量調透明度。

## 5. 參與者面板
面板高度跟著可用空間(容器查詢 `cqh`):空間不足時縮小字級與列間距,不裁掉參與者;「協作者」框完整顯示全部列(含 Claude 的「訪客」),下緣與底部工具列保留約 6em 間距。

```interface-spec
{
  "actor": "meet-call",
  "status": "pending",
  "props": { "title": "experimental", "time": "experimental", "url": "experimental", "me": "experimental", "people": "experimental", "lang": "experimental" },
  "propsOpen": false,
  "kinds": {
    "speaker": { "status": "experimental", "fields": [] },
    "roster": { "status": "experimental", "fields": [] },
    "claude": { "status": "experimental", "fields": [] }
  },
  "targets": ["window", "grid", "roster", "bar", "tile:*"],
  "targetsOpen": false
}
```
