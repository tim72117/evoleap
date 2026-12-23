package store

import (
	"context"
	"testing"
)

// 實際播放時間 watched_ms:同一課同一語言版跨次累加,不同語言版各記各的,單次回報夾在 0–MaxWatchedDeltaMs,累計不超過全長的 20 倍。
func TestProgressWatchedAccumulates(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	save := func(lang string, delta int) {
		t.Helper()
		if err := st.SaveProgress(ctx, "u1", Progress{Lesson: "live:a.json", Lang: lang, PositionMs: 5000, DurationMs: 10000}, delta); err != nil {
			t.Fatal(err)
		}
	}
	got := func(lang string) int {
		t.Helper()
		p, err := st.ProgressOf(ctx, "u1", "live:a.json", lang)
		if err != nil {
			t.Fatal(err)
		}
		return p.WatchedMs
	}
	save("zh-Hant", 3000)
	save("zh-Hant", 4000) // 跨多次造訪相加
	save("zh-Hant", 0)    // 沒帶 delta 不變
	if g := got("zh-Hant"); g != 7000 {
		t.Errorf("累加: want 7000, got %d", g)
	}
	save("en", 500) // 語言版分開
	if g := got("en"); g != 500 {
		t.Errorf("en: want 500, got %d", g)
	}
	if g := got("zh-Hant"); g != 7000 {
		t.Errorf("zh-Hant 不受 en 影響: got %d", g)
	}
	// 單次夾限
	save("en", 99_999_999)
	if g := got("en"); g != 500+MaxWatchedDeltaMs {
		t.Errorf("單次夾限: got %d", g)
	}
	save("en", -5) // 負數當 0
	if g := got("en"); g != 500+MaxWatchedDeltaMs {
		t.Errorf("負數: got %d", g)
	}
	// 累計上限:全長 10 秒 → 最多 200 秒
	for i := 0; i < 5; i++ {
		save("zh-Hant", MaxWatchedDeltaMs)
	}
	if g := got("zh-Hant"); g != 10000*MaxWatchedRatio {
		t.Errorf("累計上限: want %d, got %d", 10000*MaxWatchedRatio, g)
	}
	// 新建那一列時也夾限
	if err := st.SaveProgress(ctx, "u2", Progress{Lesson: "live:a.json", PositionMs: 1, DurationMs: 1000}, MaxWatchedDeltaMs); err != nil {
		t.Fatal(err)
	}
	if p, _ := st.ProgressOf(ctx, "u2", "live:a.json", "zh-Hant"); p.WatchedMs != 1000*MaxWatchedRatio {
		t.Errorf("新列夾限: got %d", p.WatchedMs)
	}
}

func TestChildProgressWatchedAccumulates(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	c, _ := st.CreateChild(ctx, "parent1", "小花")
	for _, d := range []int{2000, 3000, 0} {
		if _, err := st.SaveChildProgress(ctx, c.ID, Progress{Lesson: "kids:kids/0.1.json", PositionMs: 5000, DurationMs: 120000}, d); err != nil {
			t.Fatal(err)
		}
	}
	p, err := st.ChildProgressOf(ctx, c.ID, "kids:kids/0.1.json", "zh-Hant")
	if err != nil || p.WatchedMs != 5000 {
		t.Fatalf("child watched: %+v %v", p, err)
	}
}
