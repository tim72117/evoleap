package store

import (
	"context"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/tim72117/evoleap/internal/scriptcheck/scenespec"
	"gorm.io/gorm"
)

const testSet = `{"sky":"#000000","ground":"none","layers":[{"id":"a","depth":0,"span":[0,100],"svg":"<rect width=\"1\" height=\"1\"/>"}],"props":[]}`

// sceneryStore 預設用暫存的 SQLite;設了 SCENERY_TEST_PG(postgres://…,要能建資料庫,只能指向拋棄式的實例)
// 就每次在上面建一個新的資料庫,讓列鎖與只增不改的路徑在 Postgres 上也跑得到。
func sceneryStore(t *testing.T) *Store {
	dsn := filepath.Join(t.TempDir(), "s.db")
	if base := os.Getenv("SCENERY_TEST_PG"); base != "" {
		admin, err := gorm.Open(dialector(base), &gorm.Config{})
		if err != nil {
			t.Fatal(err)
		}
		name := fmt.Sprintf("t%d", time.Now().UnixNano())
		if err := admin.Exec("CREATE DATABASE " + name).Error; err != nil {
			t.Fatal(err)
		}
		u, err := url.Parse(base)
		if err != nil {
			t.Fatal(err)
		}
		u.Path = "/" + name
		dsn = u.String()
		if db, err := admin.DB(); err == nil {
			db.Close()
		}
	}
	s, err := Connect(dsn)
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func TestSceneryWrite(t *testing.T) {
	ctx := context.Background()
	s := sceneryStore(t)
	me, other, admin := SceneryActor{ID: "u1"}, SceneryActor{ID: "u2"}, SceneryActor{ID: "adm", Admin: true}
	v, err := s.CreateScenerySet(ctx, me, SceneryNew{Title: "我的", Content: []byte(testSet)})
	if err != nil || v.Version != 1 || v.Visibility != ScenerySetPrivate || !strings.Contains(string(v.Content), "<rect") {
		t.Fatal(v, err)
	}
	want := func(err, target error, what string) {
		t.Helper()
		if !errors.Is(err, target) {
			t.Errorf("%s: %v", what, err)
		}
	}
	_, err = s.CreateScenerySet(ctx, me, SceneryNew{Title: "x", Visibility: ScenerySetOfficial, Content: []byte(testSet)})
	want(err, ErrSceneryForbidden, "會員建官方")
	_, err = s.CreateScenerySet(ctx, me, SceneryNew{Title: "x", Content: []byte(strings.Replace(testSet, "<rect", "<script/><rect", 1))})
	want(err, ErrInvalidScenery, "惡意 svg")
	_, err = s.CreateScenerySet(ctx, me, SceneryNew{Content: []byte(testSet)})
	want(err, ErrInvalidScenery, "沒有標題")
	_, err = s.CreateScenerySet(ctx, me, SceneryNew{Title: "x", Content: []byte("null")})
	want(err, ErrInvalidScenery, "null")

	// 局部改、版本衝突、內容沒變
	v2, err := s.UpdateScenerySet(ctx, me, v.ID, 1, nil, []byte(`{"sky":"#111111","layers":[{"id":"b","depth":1,"span":[0,1],"svg":"<g/>"},{"id":"a","depth":5}]}`))
	if err != nil || v2.Version != 2 || !strings.Contains(string(v2.Content), `"depth":5`) || !strings.Contains(string(v2.Content), `"id":"b"`) || !strings.Contains(string(v2.Content), "<rect") {
		t.Fatal(string(v2.Content), err)
	}
	_, err = s.UpdateScenerySet(ctx, me, v.ID, 1, []byte(testSet), nil)
	want(err, ErrSceneryConflict, "舊的 baseVersion")
	v3, err := s.UpdateScenerySet(ctx, me, v.ID, 2, nil, []byte(`{"layers":[{"id":"b","remove":true}]}`))
	if err != nil || v3.Version != 3 || strings.Contains(string(v3.Content), `"id":"b"`) {
		t.Fatal(string(v3.Content), err)
	}
	if same, err := s.UpdateScenerySet(ctx, me, v.ID, 3, v3.Content, nil); err != nil || same.Version != 3 {
		t.Fatal(same.Version, err)
	}
	_, err = s.UpdateScenerySet(ctx, me, v.ID, 3, nil, []byte(`{"layers":[{"id":"a","svg":"<image/>"}]}`))
	want(err, ErrInvalidScenery, "局部改進惡意 svg")

	// 別人(含管理員)看不到 private
	for _, who := range []SceneryActor{other, admin} {
		_, err = s.UpdateScenerySet(ctx, who, v.ID, 3, []byte(testSet), nil)
		want(err, ErrNotFound, "改別人的 "+who.ID)
		_, err = s.SetScenerySetMeta(ctx, who, v.ID, SceneryMeta{Archived: new(bool)})
		want(err, ErrNotFound, "封存別人的 "+who.ID)
	}
	_, err = s.UpdateScenerySet(ctx, admin, "park", 1, []byte(testSet), nil)
	want(err, ErrSceneryForbidden, "改內建")
	official := ScenerySetOfficial
	_, err = s.SetScenerySetMeta(ctx, me, v.ID, SceneryMeta{Visibility: &official})
	want(err, ErrSceneryForbidden, "會員升官方")

	off, err := s.CreateScenerySet(ctx, admin, SceneryNew{Title: "官方", Visibility: ScenerySetOfficial, Content: []byte(testSet)})
	if err != nil {
		t.Fatal(err)
	}
	_, err = s.UpdateScenerySet(ctx, me, off.ID, 1, []byte(testSet), nil)
	want(err, ErrSceneryForbidden, "會員改官方")
	private := ScenerySetPrivate
	_, err = s.SetScenerySetMeta(ctx, admin, off.ID, SceneryMeta{Visibility: &private})
	want(err, ErrInvalidScenery, "官方改回 private")

	// 版本上限
	if err := s.db.Model(&scenerySetRow{}).Where("id = ?", v.ID).Update("latest_version", 200).Error; err != nil {
		t.Fatal(err)
	}
	if err := s.db.Create(&scenerySetVersionRow{SetID: v.ID, Version: 200, Content: testSet, Hash: "h"}).Error; err != nil {
		t.Fatal(err)
	}
	_, err = s.UpdateScenerySet(ctx, me, v.ID, 200, nil, []byte(`{"sky":"#222222"}`))
	want(err, ErrSceneryQuota, "版本上限")
}

func TestSceneryQuota(t *testing.T) {
	ctx := context.Background()
	s := sceneryStore(t)
	me := SceneryActor{ID: "u1"}
	make1 := func() (ScenerySetVersion, error) {
		return s.CreateScenerySet(ctx, me, SceneryNew{Title: "t", Content: []byte(testSet)})
	}
	var first string
	for i := range 20 {
		v, err := make1()
		if err != nil {
			t.Fatal(i, err)
		}
		if i == 0 {
			first = v.ID
		}
	}
	if _, err := make1(); !errors.Is(err, ErrSceneryQuota) {
		t.Fatal(err)
	}
	yes, no := true, false
	if _, err := s.SetScenerySetMeta(ctx, me, first, SceneryMeta{Archived: &yes}); err != nil {
		t.Fatal(err)
	}
	if _, err := make1(); err != nil {
		t.Fatal(err)
	}
	// 解除封存也要算配額
	if _, err := s.SetScenerySetMeta(ctx, me, first, SceneryMeta{Archived: &no}); !errors.Is(err, ErrSceneryQuota) {
		t.Fatal(err)
	}
}

// 發布閘:草稿可以引用私人場景組,發布、直接寫入(匯入、初始化走的 putFile)都擋。
func TestPublishSceneryGate(t *testing.T) {
	ctx := context.Background()
	s := sceneryStore(t)
	mine, err := s.CreateScenerySet(ctx, SceneryActor{ID: "u1"}, SceneryNew{Title: "t", Content: []byte(testSet)})
	if err != nil {
		t.Fatal(err)
	}
	script := func(ref string) []byte {
		return []byte(fmt.Sprintf(`{"cast":{},"steps":[{"demo":[{"do":{"scenery":{"set":%q}}}]}]}`, ref))
	}
	put := func(path, content string) error {
		return s.db.Transaction(func(tx *gorm.DB) error {
			_, err := sb.putFile(tx, fileRow{Path: path, Content: content})
			return err
		})
	}
	bad := []string{mine.ID + "@1", "park@9", "nope@1", "nope"}
	for i, ref := range bad {
		// 全新路徑的直接寫入
		if err := put(fmt.Sprintf("a/%d.json", i), string(script(ref))); !errors.Is(err, ErrInvalidCourseData) {
			t.Errorf("直接寫入 %s: %v", ref, err)
		}
		// 草稿存得進去,第一次發布(草稿原地升版)被擋
		path := fmt.Sprintf("d/%d.json", i)
		if _, err := s.PutScriptDraft(ctx, "admin", path, "", "", script(ref)); err != nil {
			t.Fatal(err)
		}
		if _, err := s.PublishScriptDrafts(ctx, "admin", []string{path}, true); !errors.Is(err, ErrInvalidCourseData) {
			t.Errorf("發布 %s: %v", ref, err)
		}
	}
	// 改既有的已發布檔
	if err := put("ok.json", string(script("park"))); err != nil {
		t.Fatal(err)
	}
	if err := put("ok.json", string(script(mine.ID+"@1"))); !errors.Is(err, ErrInvalidCourseData) {
		t.Errorf("改已發布: %v", err)
	}
	for _, sneaky := range []string{"\ufeff" + string(script(mine.ID+"@1")), `{"n":1e999,"scenery":{"set":"` + mine.ID + `@1"}}`} {
		if err := put("ok.json", sneaky); !errors.Is(err, ErrInvalidCourseData) {
			t.Errorf("繞過: %v", err)
		}
	}
	// 升成官方之後可以
	official := ScenerySetOfficial
	owner := SceneryActor{ID: "u1", Admin: true}
	if _, err := s.SetScenerySetMeta(ctx, owner, mine.ID, SceneryMeta{Visibility: &official}); err != nil {
		t.Fatal(err)
	}
	if err := put("ok.json", string(script(mine.ID+"@1"))); err != nil {
		t.Fatal(err)
	}
}

func TestSceneryByteQuota(t *testing.T) {
	ctx := context.Background()
	s := sceneryStore(t)
	content, _, err := scenerySetContent([]byte(testSet))
	if err != nil {
		t.Fatal(err)
	}
	old := scenespec.Data.Limits.BytesPerMember
	t.Cleanup(func() { scenespec.Data.Limits.BytesPerMember = old })
	scenespec.Data.Limits.BytesPerMember = 3 * len(content) // 剛好三版
	me, admin := SceneryActor{ID: "u1"}, SceneryActor{ID: "adm", Admin: true}
	a, err := s.CreateScenerySet(ctx, me, SceneryNew{Title: "a", Content: []byte(testSet)})
	if err != nil {
		t.Fatal(err)
	}
	// 併發建立:不管成功幾個,總量都不能超過
	var wg sync.WaitGroup
	for range 8 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, _ = s.CreateScenerySet(ctx, me, SceneryNew{Title: "b", Content: []byte(testSet)})
		}()
	}
	wg.Wait()
	var n int64
	s.db.Model(&scenerySetVersionRow{}).Where("created_by = ?", "u1").Count(&n)
	if n > 3 {
		t.Fatalf("併發超過配額:%d 版", n)
	}
	for range 3 - n {
		if _, err := s.CreateScenerySet(ctx, me, SceneryNew{Title: "c", Content: []byte(testSet)}); err != nil {
			t.Fatal(err)
		}
	}
	_, err = s.CreateScenerySet(ctx, me, SceneryNew{Title: "d", Content: []byte(testSet)})
	if !errors.Is(err, ErrSceneryQuota) || !strings.Contains(err.Error(), "目前已用") || !strings.Contains(err.Error(), "上限") {
		t.Fatalf("建立超量: %v", err)
	}
	// 改版(舊版本也算)
	if _, err := s.UpdateScenerySet(ctx, me, a.ID, 1, nil, []byte(`{"sky":"#111111"}`)); !errors.Is(err, ErrSceneryQuota) {
		t.Errorf("改版超量: %v", err)
	}
	// 管理員與官方組不受限
	o, err := s.CreateScenerySet(ctx, admin, SceneryNew{Title: "官方", Visibility: ScenerySetOfficial, Content: []byte(testSet)})
	if err != nil {
		t.Fatal(err)
	}
	for i := range 3 {
		if _, err := s.CreateScenerySet(ctx, admin, SceneryNew{Title: "私", Content: []byte(testSet)}); err != nil {
			t.Fatal(i, err)
		}
	}
	if _, err := s.UpdateScenerySet(ctx, admin, o.ID, 1, nil, []byte(`{"sky":"#222222"}`)); err != nil {
		t.Fatal(err)
	}
}
