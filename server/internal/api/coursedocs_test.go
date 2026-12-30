package api

import "testing"

func TestDocApplyEdits(t *testing.T) {
	got, err := docApplyEdits("a b a", []docEdit{{Old: "b", New: "B"}})
	if err != nil || got != "a B a" {
		t.Fatalf("got %q %v", got, err)
	}
	if _, err := docApplyEdits("a b a", []docEdit{{Old: "a", New: "x"}}); err == nil {
		t.Fatal("出現兩次又沒 all,要失敗")
	}
	if got, _ := docApplyEdits("a b a", []docEdit{{Old: "a", New: "x", All: true}}); got != "x b x" {
		t.Fatalf("all:%q", got)
	}
	if _, err := docApplyEdits("a", []docEdit{{Old: "z", New: "y"}}); err == nil {
		t.Fatal("找不到要失敗")
	}
	// 整批不動:第二筆失敗時不回部分結果
	if got, err := docApplyEdits("a b", []docEdit{{Old: "a", New: "x"}, {Old: "q", New: "r"}}); err == nil || got != "" {
		t.Fatalf("整批應失敗:%q %v", got, err)
	}
}

func TestDocOutline(t *testing.T) {
	body := "前言\n# 一\n內容\n```\n# 不是標題\n```\n## 二\n尾"
	o := docOutline(body)
	if len(o) != 3 || o[0].ID != "s0" || o[1].ID != "s1" || o[1].Title != "一" || o[2].ID != "s2" || o[2].Title != "二" || o[1].From != 2 || o[1].To != 6 || o[2].From != 7 {
		t.Fatalf("%+v", o)
	}
	// 沒有前言:從 s1 開始
	if o := docOutline("# A\nx\n# B"); len(o) != 2 || o[0].ID != "s1" || o[1].ID != "s2" {
		t.Fatalf("%+v", o)
	}
}

func TestDocFlag(t *testing.T) {
	for v, want := range map[string]bool{"1": true, "true": true, "TRUE": true, "0": false, "false": false, "": false} {
		if docFlag(v) != want {
			t.Errorf("docFlag(%q)", v)
		}
	}
}
