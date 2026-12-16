# 課程封面元件

一堂課一個檔案,檔名 = 課程 id / 課 id(`covers/<課程id>/<課id>.tsx`)。沒有檔案的課自動產生封面。

最簡單的寫法:用 `PosterCover`,只覆寫想控制的欄位(kicker、head、highlight、words、layout、tone、hue、mark)。

```tsx
import { PosterCover } from '../../PosterCover'
import type { CoverProps } from '..'

export default function Cover(p: CoverProps) {
  return (
    <PosterCover {...p} head="網頁是一棵樹" highlight="樹" words={['由上往下', '一層一層畫', '樹改了']} layout="frame" tone="paper" hue={120} />
  )
}
```

背景插圖用 `art` 屬性傳入(SVG 或任何元件,在底色之上、文字之下),樣式可放同名 `.module.css`,每個封面各自獨立;完整範例見 `kids/0.2.tsx`(背景是一棵元件樹)。

要完全自己畫也可以:元件不用 `PosterCover`,自己輸出 JSX,但要渲染 `p.children`(狀態標籤;整張卡片的連結由清單頁處理),外層建議 16:9。
