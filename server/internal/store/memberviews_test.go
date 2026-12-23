package store

import (
	"context"
	"errors"
	"testing"
	"time"
)

func TestMemberViews(t *testing.T) {
	st := openSeeded(t)
	ctx := context.Background()
	id, err := st.OpenMemberView(ctx, "u1", "", "live:a.json", GuestMeta{Device: DeviceDesktop, Source: "example.com", Lang: "en"})
	if err != nil {
		t.Fatal(err)
	}
	kid, _ := st.OpenMemberView(ctx, "u1", "c1", "kids:k.json", GuestMeta{})
	rep := GuestReport{WatchedMs: 5000, VisibleMs: 9000, ReadyMs: 300, Events: []GuestEvent{{T: 1, E: "ready"}}}
	if err := st.ReportMemberView(ctx, "u1", id, rep); err != nil {
		t.Fatal(err)
	}
	// 只增不減、載入時間只記第一次
	if err := st.ReportMemberView(ctx, "u1", id, GuestReport{WatchedMs: 1000, VisibleMs: 100, ReadyMs: 999}); err != nil {
		t.Fatal(err)
	}
	// 別人的紀錄動不了
	if err := st.ReportMemberView(ctx, "u2", id, rep); !errors.Is(err, ErrNotFound) {
		t.Errorf("他人: want ErrNotFound, got %v", err)
	}
	views, err := st.MemberViews(ctx, "u1", 0)
	if err != nil || len(views) != 2 {
		t.Fatalf("views: %+v %v", views, err)
	}
	var v, k MemberView
	for _, x := range views {
		if x.ID == id {
			v = x
		} else if x.ID == kid {
			k = x
		}
	}
	if v.WatchedMs != 5000 || v.VisibleMs != 9000 || v.ReadyMs != 300 || v.Lang != "en" || len(v.Events) != 1 || v.ChildID != "" {
		t.Errorf("view: %+v", v)
	}
	if k.ChildID != "c1" {
		t.Errorf("child view: %+v", k)
	}
	// 清理:180 天前的刪掉
	if n, err := st.PruneMemberViews(ctx, time.Now().Add(time.Hour)); err != nil || n != 2 {
		t.Errorf("prune: %d %v", n, err)
	}
}
