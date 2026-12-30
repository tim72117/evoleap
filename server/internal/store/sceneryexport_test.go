package store

import (
	"context"
	"errors"
	"sync"
	"testing"
)

func TestSceneryExportImport(t *testing.T) {
	ctx := context.Background()
	raw := []byte(`{"sky":"#cfeafd","ground":"none","layers":[],"props":[]}`)
	a := sceneryStore(t)
	v, err := a.CreateScenerySet(ctx, SceneryActor{ID: "boss", Admin: true}, SceneryNew{Title: "匯出用", Visibility: ScenerySetOfficial, Content: raw})
	if err != nil {
		t.Fatal(err)
	}
	b := sceneryStore(t)
	in := []ScenerySetExport{{ID: v.ID, Title: "匯出用", Visibility: ScenerySetOfficial, Version: 3, Content: string(v.Content)}}
	for range 2 { // 可重複匯入
		if err := importScenerySets(b.db, in); err != nil {
			t.Fatal(err)
		}
	}
	got, err := b.ScenerySetVersionOf(ctx, v.ID, 3, "")
	if err != nil || got.Hash != v.Hash {
		t.Fatalf("匯入後: %v %+v", err, got)
	}
	if err := checkPublishedScenery(b.db, `{"scenery":{"set":"`+v.ID+`@3"}}`); err != nil {
		t.Errorf("匯入後要過發布閘: %v", err)
	}
	if err := importScenerySets(b.db, []ScenerySetExport{{ID: "x", Visibility: ScenerySetOfficial, Version: 1, Content: `{}`}}); err == nil {
		t.Error("內容不合規則要擋")
	}
}

// 本機建的官方組搬到正式機(web/src/live/README.md 的步驟):匯出匯入不會做這個方向,要在正式機用同樣內容重建,id 不同,腳本引用要跟著改。
func TestSceneryRecreateOnAnotherDB(t *testing.T) {
	ctx := context.Background()
	local, prod := sceneryStore(t), sceneryStore(t)
	admin := SceneryActor{ID: "boss", Admin: true}
	a, err := local.CreateScenerySet(ctx, admin, SceneryNew{Title: "庭院", Visibility: ScenerySetOfficial, Content: []byte(testSet)})
	if err != nil {
		t.Fatal(err)
	}
	b, err := prod.CreateScenerySet(ctx, admin, SceneryNew{Title: "庭院", Visibility: ScenerySetOfficial, Content: a.Content})
	if err != nil || b.Hash != a.Hash || b.ID == a.ID {
		t.Fatal(b, err)
	}
	script := func(id string) string { return `{"scenery":{"set":"` + id + `@1"}}` }
	if err := checkPublishedScenery(prod.db, script(a.ID)); err == nil {
		t.Error("本機的引用在另一個資料庫要擋下")
	}
	if err := checkPublishedScenery(prod.db, script(b.ID)); err != nil {
		t.Error(err)
	}
}

func TestSceneryExportAllAndNeverOverwrite(t *testing.T) {
	ctx := context.Background()
	a, b := sceneryStore(t), sceneryStore(t)
	member, admin := SceneryActor{ID: "u1"}, SceneryActor{ID: "adm", Admin: true}
	v, err := a.CreateScenerySet(ctx, member, SceneryNew{Title: "私人", Content: []byte(testSet)})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := a.UpdateScenerySet(ctx, member, v.ID, 1, nil, []byte(`{"sky":"#111111"}`)); err != nil {
		t.Fatal(err)
	}
	archived := true
	if _, err := a.SetScenerySetMeta(ctx, member, v.ID, SceneryMeta{Archived: &archived}); err != nil {
		t.Fatal(err)
	}
	// 一頁一筆:翻頁要不重不漏
	old := sceneryExportPage
	sceneryExportPage = 1
	defer func() { sceneryExportPage = old }()
	var all []ScenerySetExport
	for after := ""; ; {
		page, next, err := a.ExportScenerySets(ctx, admin.ID, after)
		if err != nil || len(page) != 1 {
			t.Fatal(page, next, err)
		}
		all = append(all, page...)
		if after = next; after == "" {
			break
		}
	}
	var mine []ScenerySetExport
	for _, x := range all {
		if x.ID == v.ID {
			mine = append(mine, x)
		}
	}
	if len(all) != 6 || len(mine) != 2 || mine[1].Version != 2 || mine[0].OwnerID != "u1" || mine[0].ArchivedAt == nil {
		t.Fatalf("匯出要含別人的私人組與所有版本: %d %+v", len(all), mine)
	}
	for range 2 {
		if err := b.ImportScenerySets(ctx, all, true); err != nil {
			t.Fatal(err)
		}
	}
	got, err := b.ScenerySetVersionOf(ctx, v.ID, 2, "u1")
	if err != nil || got.Hash != scenerySetHash(t, mine[1].Content) {
		t.Fatal(got, err)
	}
	// 同一版不同內容:整批失敗,原內容不動
	changed := mine[1]
	changed.Content = testSet
	if err := b.ImportScenerySets(ctx, []ScenerySetExport{changed}, false); !errors.Is(err, ErrInvalidCourseData) {
		t.Fatalf("不同內容的同一版要拒絕: %v", err)
	}
	if after, _ := b.ScenerySetVersionOf(ctx, v.ID, 2, "u1"); after.Hash != got.Hash {
		t.Error("版本被改寫了")
	}
}

func scenerySetHash(t *testing.T, content string) string {
	_, hash, err := scenerySetContent([]byte(content))
	if err != nil {
		t.Fatal(err)
	}
	return hash
}

// 改名稱和封存同時送:各自只寫自己的欄位。
func TestScenerySetMetaPartial(t *testing.T) {
	ctx := context.Background()
	s := sceneryStore(t)
	me := SceneryActor{ID: "u1"}
	v, err := s.CreateScenerySet(ctx, me, SceneryNew{Title: "舊", Content: []byte(testSet)})
	if err != nil {
		t.Fatal(err)
	}
	title, archived := "新", true
	var wg sync.WaitGroup
	for _, meta := range []SceneryMeta{{Title: &title}, {Archived: &archived}} {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, err := s.SetScenerySetMeta(ctx, me, v.ID, meta); err != nil {
				t.Error(err)
			}
		}()
	}
	wg.Wait()
	var row scenerySetRow
	if err := s.db.Where("id = ?", v.ID).Take(&row).Error; err != nil || row.Title != "新" || row.ArchivedAt == nil {
		t.Fatalf("%v %+v", err, row)
	}
}
