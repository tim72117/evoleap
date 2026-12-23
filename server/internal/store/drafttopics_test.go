package store

import (
	"context"
	"encoding/json"
	"testing"

	"github.com/tim72117/evoleap/internal/store/storetest/fixture"
)

// 新主題未發佈;匯出帶著發佈狀態;種子重寫主題(seedTopics)不改既有的狀態
func TestDraftTopicExportAndSeed(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	if err := st.CreateTopic(ctx, "a", "extra", "新主題", "", ""); err != nil {
		t.Fatal(err)
	}
	draft := func() bool {
		t.Helper()
		got, err := st.TopicOf(ctx, "extra")
		if err != nil {
			t.Fatal(err)
		}
		return got.Draft
	}
	if !draft() {
		t.Fatal("新主題要是未發佈")
	}
	var seeded []struct {
		ID    string
		Draft bool
	}
	if err := json.Unmarshal(fixture.Topics, &seeded); err != nil {
		t.Fatal(err)
	}
	want := map[string]bool{"extra": true}
	for _, s := range seeded {
		if s.Draft {
			want[s.ID] = true
		}
	}
	cat, err := st.ExportCatalog(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for _, row := range cat.Topics {
		if row.Draft != want[row.ID] {
			t.Errorf("匯出 %s draft=%v", row.ID, row.Draft)
		}
	}
	published := false
	if err := st.UpdateTopic(ctx, "a", "extra", TopicPatch{Draft: &published}); err != nil {
		t.Fatal(err)
	}
	if err := seedTopics(st.db, cat.Topics); err != nil {
		t.Fatal(err)
	}
	if draft() {
		t.Error("種子重寫不能改發佈狀態")
	}
}

func TestUnpublishLegacyHiddenTopics(t *testing.T) {
	ctx := context.Background()
	s := openSeeded(t)
	if err := unpublishLegacyHiddenTopics(s.db); err != nil {
		t.Fatal(err)
	}
	d, err := s.DraftTopics(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for id := range d.Topics {
		if id != "profit" {
			t.Fatalf("不該標成未發布:%s", id)
		}
		if !d.Paths["/topics/profit"] {
			t.Fatal("沒填網址的主題頁也要擋")
		}
	}
}

// 加欄位與收回寫死不公開的主題是一起做的;欄位已經在時不再改發布狀態
func TestAddTopicDraft(t *testing.T) {
	s := openSeeded(t)
	ctx := context.Background()
	if err := s.db.Migrator().DropColumn(&topicRow{}, "draft"); err != nil {
		t.Fatal(err)
	}
	if err := addTopicDraft(s.db); err != nil {
		t.Fatal(err)
	}
	// 測試裡先砍欄位再加回,欄位順序變了;Postgres 連線上已快取的 SELECT * 計畫會報
	// "cached plan must not change result type"。把閒置連線關掉換新的(正式啟動時遷移在任何查詢之前,不會遇到)
	if sqlDB, err := s.db.DB(); err == nil {
		n := 2
		sqlDB.SetMaxIdleConns(0)
		sqlDB.SetMaxIdleConns(n)
	}
	draft := func() bool {
		t.Helper()
		got, err := s.TopicOf(ctx, "profit")
		if err != nil {
			t.Fatal(err)
		}
		return got.Draft
	}
	if !draft() {
		t.Fatal("第一次加欄位要收回 profit")
	}
	published := false
	if err := s.UpdateTopic(ctx, "a", "profit", TopicPatch{Draft: &published}); err != nil {
		t.Fatal(err)
	}
	if err := addTopicDraft(s.db); err != nil {
		t.Fatal(err)
	}
	if draft() {
		t.Error("欄位已經在時不能再收回")
	}
}
