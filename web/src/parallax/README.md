# parallax:共用視差捲動

不依賴其他模組。用法:每一層給一個深度(0 = 主體,越大越遠,負值是前景),每一格用鏡頭算各層的位移。

```ts
import { followX, mountParallax } from '../parallax/parallax'

// <svg><g data-depth="4000">遠山</g><g data-depth="900">樹</g><g data-depth="-300">前景</g></svg>
const render = mountParallax(root)
render({ x: followX(heroX, ms), y: 540, zoom: 1 }) // 每一格
```

- `layerMatrix`(背景層)、`project`(立在地上的東西)、`repeatOffsets`(循環捲動)、`visibleX`(露邊檢查)。
- 目前使用者:`src/anim`(場景組的 layers / props 可寫 `repeat` 做循環)。
