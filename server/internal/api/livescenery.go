package api

import (
	"net/http"

	"github.com/tim72117/evoleap/internal/store"
)

// 即時腳本的舞台佈景(腳本頂層 scenery)局部讀寫。寫法的對錯由 scriptcheck 的 scenery-valid 規則把關(liveEdit 寫入前會跑)。

func (s *Server) handleLiveSceneryGet(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, false, false)
	if !ok {
		return
	}
	snap, err := s.live.get(user.ID, pid)
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"version": snap.Version, "scenery": snap.Script["scenery"]})
}

// handleLiveSceneryPut:set(深度合併,null 刪鍵)、definition(整個取代)、remove:true(拿掉佈景)三選一。
func (s *Server) handleLiveSceneryPut(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	var body struct {
		Set        map[string]any `json:"set"`
		Definition map[string]any `json:"definition"`
		Remove     bool           `json:"remove"`
	}
	if err := readLiveBody(w, r, &body); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	n := 0
	for _, given := range []bool{body.Set != nil, body.Definition != nil, body.Remove} {
		if given {
			n++
		}
	}
	if n != 1 {
		writeLive(w, liveSnapshot{}, badLive(`set、definition、remove 三選一,例:{"set":{"set":"park","mood":"dusk"}}`))
		return
	}
	s.liveEdit(w, user, pid, skipCheckQuery(r), func(script map[string]any) (map[string]any, error) {
		old, had := script["scenery"]
		before := cloneAny(old)
		switch {
		case body.Remove:
			if !had {
				return nil, notFound("這份腳本沒有寫 scenery")
			}
			delete(script, "scenery")
		case body.Definition != nil:
			script["scenery"] = body.Definition
		default:
			cur, isObj := old.(map[string]any)
			if !isObj {
				cur = map[string]any{}
			}
			mergeDeep(cur, body.Set)
			script["scenery"] = cur
		}
		return map[string]any{"scenery": script["scenery"], "changed": map[string]any{"fields": changedPaths(before, script["scenery"])}}, nil
	})
}
