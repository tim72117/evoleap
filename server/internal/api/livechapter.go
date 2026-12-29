package api

import (
	"net/http"

	"github.com/tim72117/evoleap/internal/scriptscene"
	"github.com/tim72117/evoleap/internal/store"
)

// 章節格式的章節與場景結構操作(直接改 chapters[],見 scriptscene/chapterops.go)。

type chapterReq struct {
	ID        string  `json:"id"`
	Title     *string `json:"title"`
	After     string  `json:"after"`
	Before    string  `json:"before"`
	Index     *int    `json:"index"`
	Scene     *addReq `json:"scene"`
	SkipCheck bool    `json:"skip_check"`
}

// chapterErr 把結構操作的錯誤轉成 400。
func chapterErr(err error) error {
	if err == nil {
		return nil
	}
	return badLive("%v", err)
}

func sceneSpec(q addReq) (scriptscene.SceneSpec, error) {
	if q.From != "" || q.To != "" || q.Storage != "" {
		return scriptscene.SceneSpec{}, badLive("章節格式的場景直接放內容,不寫 from/to/storage;新內容寫 content(或 demo)")
	}
	spec := scriptscene.SceneSpec{ID: q.ID, Title: q.Title, Interact: q.Interact, Extra: map[string]any{}}
	switch {
	case q.Content != nil && q.Demo != nil:
		return spec, badLive("content 和 demo 是同一件事,只寫一個")
	case q.Content != nil:
		spec.Content = *q.Content
	case q.Demo != nil:
		spec.Content = *q.Demo
	}
	if q.Initial != nil {
		spec.Extra["initial"] = q.Initial
	}
	if q.Entry != nil {
		spec.Extra["entry"] = q.Entry
	}
	if q.Trigger != "" {
		spec.Extra["trigger"] = q.Trigger
	}
	if q.Blocking != nil {
		spec.Extra["blocking"] = q.Blocking
	}
	return spec, nil
}

func addChapterScene(script map[string]any, q addReq) error {
	spec, err := sceneSpec(q)
	if err != nil {
		return err
	}
	return chapterErr(scriptscene.AddScene(script, spec, q.Chapter, scriptscene.Pos{After: q.After, Before: q.Before, Index: q.Index}))
}

// editChapters 在章節格式上做結構操作(不展開),回 {version, check, chapters, changed}。
func (s *Server) editChapters(w http.ResponseWriter, user store.User, pid string, skip bool, change func(script map[string]any) (map[string]any, error)) {
	var changed map[string]any
	snap, err := s.live.updateNative(user.ID, pid, skip, func(sc map[string]any) (map[string]any, error) {
		if !scriptscene.HasChapters(sc) {
			return nil, badLive("目前的腳本不是章節格式(沒有 chapters),不能做章節操作")
		}
		var err error
		if changed, err = change(sc); err != nil {
			return nil, err
		}
		return sc, nil
	})
	if err != nil {
		writeLive(w, liveSnapshot{}, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"version": snap.Version, "check": snap.Check, "chapters": scriptscene.ChapterOutline(snap.Script), "changed": changed})
}

func (s *Server) readChapterReq(w http.ResponseWriter, r *http.Request, user store.User) (chapterReq, string, bool) {
	var q chapterReq
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return q, "", false
	}
	if err := readLiveBody(w, r, &q); err != nil {
		writeLive(w, liveSnapshot{}, err)
		return q, "", false
	}
	q.SkipCheck = q.SkipCheck || skipCheckQuery(r)
	return q, pid, true
}

func (s *Server) handleLiveChapterAdd(w http.ResponseWriter, r *http.Request, user store.User) {
	q, pid, ok := s.readChapterReq(w, r, user)
	if !ok {
		return
	}
	s.editChapters(w, user, pid, q.SkipCheck, func(sc map[string]any) (map[string]any, error) {
		var scene addReq
		if q.Scene != nil {
			scene = *q.Scene
		}
		spec, err := sceneSpec(scene)
		if err != nil {
			return nil, err
		}
		title := ""
		if q.Title != nil {
			title = *q.Title
		}
		err = scriptscene.AddChapter(sc, q.ID, title, spec, scriptscene.Pos{After: q.After, Before: q.Before, Index: q.Index})
		return map[string]any{"added": q.ID}, chapterErr(err)
	})
}

func (s *Server) handleLiveChapterRename(w http.ResponseWriter, r *http.Request, user store.User) {
	q, pid, ok := s.readChapterReq(w, r, user)
	if !ok {
		return
	}
	id := r.PathValue("chapter")
	s.editChapters(w, user, pid, q.SkipCheck, func(sc map[string]any) (map[string]any, error) {
		if q.Title == nil {
			return nil, badLive("要寫 title(新的章節名稱)")
		}
		return map[string]any{"renamed": id}, chapterErr(scriptscene.RenameChapter(sc, id, *q.Title))
	})
}

func (s *Server) handleLiveChapterMove(w http.ResponseWriter, r *http.Request, user store.User) {
	q, pid, ok := s.readChapterReq(w, r, user)
	if !ok {
		return
	}
	id := r.PathValue("chapter")
	s.editChapters(w, user, pid, q.SkipCheck, func(sc map[string]any) (map[string]any, error) {
		return map[string]any{"moved": id}, chapterErr(scriptscene.MoveChapter(sc, id, scriptscene.Pos{After: q.After, Before: q.Before, Index: q.Index}))
	})
}

func (s *Server) handleLiveChapterRemove(w http.ResponseWriter, r *http.Request, user store.User) {
	pid, ok := s.liveGate(w, r, user, true, false)
	if !ok {
		return
	}
	id := r.PathValue("chapter")
	cleanup := r.URL.Query().Get("cleanup") == "true"
	s.editChapters(w, user, pid, skipCheckQuery(r), func(sc map[string]any) (map[string]any, error) {
		scenes, items, err := scriptscene.RemoveChapter(sc, id)
		if err != nil {
			return nil, chapterErr(err)
		}
		changed := map[string]any{"removed": id, "scenes": scenes}
		refs := []sceneRef{}
		cleaned := []map[string]any{}
		for _, sid := range scenes {
			if cleanup {
				cleaned = append(cleaned, cleanupAsks(sc, sid, items))
			}
			refs = append(refs, findSceneRefs(sc, sid)...)
		}
		changed["references"] = refs
		if cleanup {
			changed["cleaned"] = cleaned
		}
		return changed, nil
	})
}
