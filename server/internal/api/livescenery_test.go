package api

import (
	"net/http"
	"testing"
)

func TestLiveScenery(t *testing.T) {
	do := partEnv(t)
	get := func() any { return okMap(t, do(http.MethodGet, "/api/live-script/scenery", ""))["scenery"] }
	if got := get(); got != nil {
		t.Fatalf("沒寫要回 null: %v", got)
	}
	wantFail(t, do(http.MethodPut, "/api/live-script/scenery", `{"remove":true}`), http.StatusNotFound, "not_found")
	wantFail(t, do(http.MethodPut, "/api/live-script/scenery", `{}`), http.StatusBadRequest, "三選一")

	ver := versionOf(t, do)
	wantFail(t, do(http.MethodPut, "/api/live-script/scenery", `{"set":{"set":"prak"}}`), http.StatusBadRequest, "找不到場景組「prak」")
	if versionOf(t, do) != ver || get() != nil {
		t.Error("被檢查擋下不該寫入")
	}
	okMap(t, do(http.MethodPut, "/api/live-script/scenery", `{"set":{"set":"park","mood":"dusk"}}`))
	v := okMap(t, do(http.MethodPut, "/api/live-script/scenery", `{"set":{"mood":null,"blur":0}}`))
	got := v["scenery"].(map[string]any)
	if _, has := got["mood"]; has || got["set"] != "park" || got["blur"] != float64(0) {
		t.Errorf("深度合併: %v", got)
	}
	okMap(t, do(http.MethodPut, "/api/live-script/scenery", `{"definition":{"set":"classroom"}}`))
	if got := get().(map[string]any); len(got) != 1 || got["set"] != "classroom" {
		t.Errorf("整個取代: %v", got)
	}
	okMap(t, do(http.MethodPut, "/api/live-script/scenery", `{"remove":true}`))
	if got := get(); got != nil {
		t.Errorf("拿掉後: %v", got)
	}
}
