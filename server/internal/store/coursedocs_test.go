package store

import (
	"context"
	"errors"
	"path/filepath"
	"strings"
	"testing"
)

func TestCourseDocs(t *testing.T) {
	ctx := context.Background()
	s, err := Connect(filepath.Join(t.TempDir(), "d.db"))
	if err != nil {
		t.Fatal(err)
	}
	d, err := s.CourseDocCreate(ctx, " 任務單 ", "# 一\nhello", []string{"課程", "a,b"}, "me")
	if err != nil || d.ID != "DOC-1" || d.Title != "任務單" || len(d.Tags) != 2 {
		t.Fatalf("%+v %v", d, err)
	}
	// 全文覆寫:版本對不上要拒絕、不寫入
	nb := "新"
	if _, err := s.CourseDocUpdate(ctx, d.ID, nil, &nb, nil, "wrong", nil, "me"); !errors.Is(err, ErrDocConflict) {
		t.Fatalf("要衝突:%v", err)
	}
	if g, _ := s.CourseDocGet(ctx, d.ID); g.Body != d.Body {
		t.Fatal("衝突時不該寫入")
	}
	// 版本正確可覆寫,版本會變
	u, err := s.CourseDocUpdate(ctx, d.ID, nil, &nb, nil, d.Version, nil, "me")
	if err != nil || u.Body != "新" || u.Version == d.Version {
		t.Fatalf("%+v %v", u, err)
	}
	// 局部編輯:拿舊版本也在最新內文上重做;mutate 失敗整個取消
	u2, err := s.CourseDocUpdate(ctx, d.ID, nil, nil, nil, d.Version, func(cur string) (string, error) { return cur + "!", nil }, "me")
	if err != nil || u2.Body != "新!" {
		t.Fatalf("%+v %v", u2, err)
	}
	if _, err := s.CourseDocUpdate(ctx, d.ID, nil, nil, nil, "", func(string) (string, error) { return "", errors.New("x") }, "me"); err == nil {
		t.Fatal("mutate 失敗要回錯誤")
	}
	if g, _ := s.CourseDocGet(ctx, d.ID); g.Body != "新!" {
		t.Fatal("mutate 失敗不該寫入")
	}
	// 搜尋與列表(不含內文);LIKE 的萬用字元要跳脫
	s.CourseDocCreate(ctx, "別的", "100% 完成", nil, "me")
	if l, _ := s.CourseDocList(ctx, "新", 0); len(l) != 1 || l[0].Body != "" {
		t.Fatalf("%+v", l)
	}
	if l, _ := s.CourseDocList(ctx, "%", 0); len(l) != 1 || !strings.Contains(l[0].Title, "別的") {
		t.Fatalf("%% 要當成一般字元:%+v", l)
	}
	if _, err := s.CourseDocGet(ctx, "DOC-99"); !errors.Is(err, ErrNotFound) {
		t.Fatal("要找不到")
	}
}

func TestCourseDocLimitsAndVersion(t *testing.T) {
	ctx := context.Background()
	s, err := Connect(filepath.Join(t.TempDir(), "d.db"))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.CourseDocCreate(ctx, strings.Repeat("長", 301), "", nil, "me"); !errors.Is(err, ErrDocInvalid) {
		t.Fatalf("標題太長要拒絕:%v", err)
	}
	d, _ := s.CourseDocCreate(ctx, "t", strings.Repeat("a", CourseDocBodyMax-10), nil, "me")
	// 局部編輯讓內文超過上限:整個取消,內文不變
	if _, err := s.CourseDocUpdate(ctx, d.ID, nil, nil, nil, "", func(cur string) (string, error) { return cur + strings.Repeat("b", 100), nil }, "me"); !errors.Is(err, ErrDocInvalid) {
		t.Fatalf("超過上限要拒絕:%v", err)
	}
	if g, _ := s.CourseDocGet(ctx, d.ID); g.Body != d.Body || g.Version != d.Version {
		t.Fatal("拒絕時不該寫入")
	}
	// 內容改了又改回去,版本也要不同(舊的 base_version 不能再通過)
	a, b := "A", "B"
	d2, _ := s.CourseDocCreate(ctx, "x", a, nil, "me")
	u1, _ := s.CourseDocUpdate(ctx, d2.ID, nil, &b, nil, d2.Version, nil, "me")
	u2, err := s.CourseDocUpdate(ctx, d2.ID, nil, &a, nil, u1.Version, nil, "me")
	if err != nil || u2.Version == d2.Version {
		t.Fatalf("A→B→A 版本要不同:%v %v", d2.Version, u2.Version)
	}
	if _, err := s.CourseDocUpdate(ctx, d2.ID, nil, &b, nil, d2.Version, nil, "me"); !errors.Is(err, ErrDocConflict) {
		t.Fatalf("舊版本要衝突:%v", err)
	}
}
