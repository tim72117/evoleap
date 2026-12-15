package store

import (
	"context"
	"encoding/json"
	"fmt"
	"sort"
	"strings"
)

// 腳本遷移對帳(DOC-38 第 5 節):唯讀。在記憶體用舊表(lesson_files、studio_files、script_drafts、lessons)
// 重建「新表應該長什麼樣」,和新表(scripts…)逐項比對。只有 SELECT,不寫任何表。
// 舊表的載入重用 projector.load(純讀取);期望的算法對照 projector.projectOne / projectScript / relink。

// scriptCheckLimit 是每個清單最多附幾筆 items(count 仍是完整數字)
const scriptCheckLimit = 50

// ScriptCheckList 是一個問題清單:Count 是完整數量,Items 最多 scriptCheckLimit 筆。
type ScriptCheckList[T any] struct {
	Count int `json:"count"`
	Items []T `json:"items"`
}

func (l *ScriptCheckList[T]) add(it T) {
	l.Count++
	if len(l.Items) < scriptCheckLimit {
		l.Items = append(l.Items, it)
	}
}

func newCheckList[T any]() ScriptCheckList[T] { return ScriptCheckList[T]{Items: []T{}} }

// ScriptCheckIssue 是遷移錯誤類清單共用的一筆:哪個路徑、哪支腳本、什麼原因、期望與實際。
type ScriptCheckIssue struct {
	Path      string `json:"path,omitempty"`
	ScriptID  string `json:"scriptId,omitempty"`
	TrackKind string `json:"trackKind,omitempty"`
	Reason    string `json:"reason"`
	Expected  string `json:"expected,omitempty"`
	Actual    string `json:"actual,omitempty"`
}

// ScriptCheckDuplicate 是同一路徑在 lesson_files 與 studio_files 各有一份。
type ScriptCheckDuplicate struct {
	Path             string `json:"path"`
	LessonScriptID   string `json:"lessonScriptId"`
	StudioScriptID   string `json:"studioScriptId"`
	SameContent      bool   `json:"sameContent"`
	LessonCourseID   string `json:"lessonCourseId,omitempty"`
	LessonLessonID   string `json:"lessonLessonId,omitempty"`
	LessonContentLen int    `json:"lessonBytes"`
	StudioContentLen int    `json:"studioBytes"`
}

// ScriptCheckOrphan 是找不到主腳本的旁白、音軌清單。
type ScriptCheckOrphan struct {
	Path      string `json:"path"`
	ScriptID  string `json:"scriptId,omitempty"`
	TrackKind string `json:"trackKind"`
	Table     string `json:"table"` // lesson_files、studio_files、script_drafts
	MainPath  string `json:"mainPath"`
	MainDraft bool   `json:"mainDraft,omitempty"` // 主腳本只有草稿、沒有已發布檔
}

// ScriptCheckStale 是旁白(音軌)的句子和主腳本不一致;只比對已發布版本,以舊表內容為準。
type ScriptCheckStale struct {
	Path            string   `json:"path"`
	ScriptID        string   `json:"scriptId"`
	TrackKind       string   `json:"trackKind"`
	TrackPath       string   `json:"trackPath"`
	Missing         int      `json:"missing"` // 腳本有、旁白沒有的句子數
	Extra           int      `json:"extra"`   // 旁白有、腳本沒有的句子數
	MissingExamples []string `json:"missingExamples"`
	ExtraExamples   []string `json:"extraExamples"`
}

// ScriptCheckSummary 是各種數量。
type ScriptCheckSummary struct {
	LegacyLessonFiles   int `json:"legacyLessonFiles"`
	LegacyStudioFiles   int `json:"legacyStudioFiles"`
	LegacyDrafts        int `json:"legacyDrafts"`
	LegacyScripts       int `json:"legacyScripts"` // 舊表推算應有的主腳本數(含草稿專屬)
	LegacyDraftOnly     int `json:"legacyDraftOnly"`
	Scripts             int `json:"scripts"`
	Versions            int `json:"versions"`
	PublishedVersions   int `json:"publishedVersions"`
	DraftVersions       int `json:"draftVersions"`
	Tracks              int `json:"tracks"`
	ReusedTracks        int `json:"reusedTracks"`
	LessonScripts       int `json:"lessonScripts"`
	CollectionScripts   int `json:"collectionScripts"`
	Aliases             int `json:"aliases"`
	MigrationErrorCount int `json:"migrationErrorCount"`
}

// ScriptCheckReport 是 ScriptMigrationCheck 的結果。OK 只看遷移錯誤類(新舊不一致);資料本身的問題另列,不影響 OK。
type ScriptCheckReport struct {
	OK      bool               `json:"ok"`
	Summary ScriptCheckSummary `json:"summary"`

	// 資料本身的問題(不算遷移錯誤)
	DuplicatePaths ScriptCheckList[ScriptCheckDuplicate] `json:"duplicatePaths"`
	OrphanTracks   ScriptCheckList[ScriptCheckOrphan]    `json:"orphanTracks"`
	StaleTracks    ScriptCheckList[ScriptCheckStale]     `json:"staleTracks"`

	// 遷移錯誤(新舊不一致)
	MissingInNew        ScriptCheckList[ScriptCheckIssue] `json:"missingInNew"`
	ExtraInNew          ScriptCheckList[ScriptCheckIssue] `json:"extraInNew"`
	ContentMismatch     ScriptCheckList[ScriptCheckIssue] `json:"contentMismatch"`
	DraftMismatch       ScriptCheckList[ScriptCheckIssue] `json:"draftMismatch"`
	LessonLinksMismatch ScriptCheckList[ScriptCheckIssue] `json:"lessonLinksMismatch"`
	AliasMissing        ScriptCheckList[ScriptCheckIssue] `json:"aliasMissing"`
	DanglingPointers    ScriptCheckList[ScriptCheckIssue] `json:"danglingPointers"`
	TrackMismatch       ScriptCheckList[ScriptCheckIssue] `json:"trackMismatch"`
}

// expScript 是舊表推算出的一支腳本應有的樣子。
type expScript struct {
	id, main  string
	live      *projFile // 已發布檔;草稿專屬的是 nil
	draftRow  *scriptDraftRow
	draftComp map[string]scriptDraftRow
	hasDraft  bool // 新表應有草稿版本
	draftBody string
}

func short(h string) string {
	if len(h) > 12 {
		return h[:12]
	}
	return h
}

// ScriptMigrationCheck 比對舊表與新表,唯讀(只 SELECT)。
func (s *Store) ScriptMigrationCheck(ctx context.Context) (ScriptCheckReport, error) {
	db := s.db.WithContext(ctx)
	rep := ScriptCheckReport{
		DuplicatePaths: newCheckList[ScriptCheckDuplicate](), OrphanTracks: newCheckList[ScriptCheckOrphan](), StaleTracks: newCheckList[ScriptCheckStale](),
		MissingInNew: newCheckList[ScriptCheckIssue](), ExtraInNew: newCheckList[ScriptCheckIssue](), ContentMismatch: newCheckList[ScriptCheckIssue](),
		DraftMismatch: newCheckList[ScriptCheckIssue](), LessonLinksMismatch: newCheckList[ScriptCheckIssue](), AliasMissing: newCheckList[ScriptCheckIssue](),
		DanglingPointers: newCheckList[ScriptCheckIssue](), TrackMismatch: newCheckList[ScriptCheckIssue](),
	}

	// ---- 載入:舊表(純讀取)與新表 ----
	p := &projector{tx: db}
	if err := p.load(nil, true); err != nil {
		return rep, err
	}
	var scripts []scriptRow
	var versions []scriptVersionRow
	var tracks []scriptTrackRow
	var lscripts []lessonScriptRow
	var cscripts []collectionScriptRow
	var aliases []scriptAliasRow
	for _, q := range []any{&scripts, &versions, &tracks, &lscripts, &cscripts, &aliases} {
		if err := db.Find(q).Error; err != nil {
			return rep, err
		}
	}

	scriptByID := map[string]scriptRow{}
	for _, r := range scripts {
		scriptByID[r.ID] = r
	}
	verByID := map[string]scriptVersionRow{}
	for _, v := range versions {
		verByID[v.ID] = v
		if v.Status == VersionPublished {
			rep.Summary.PublishedVersions++
		} else if v.Status == VersionDraft {
			rep.Summary.DraftVersions++
		}
	}
	trackByVK := map[string]scriptTrackRow{} // versionID|kind
	for _, t := range tracks {
		if t.Lang == DefaultLang {
			trackByVK[t.ScriptVersionID+"|"+t.Kind] = t
		}
		if t.ReusesTrackID != nil {
			rep.Summary.ReusedTracks++
		}
	}
	linksByScript := map[string]map[string]bool{}
	for _, l := range lscripts {
		if linksByScript[l.ScriptID] == nil {
			linksByScript[l.ScriptID] = map[string]bool{}
		}
		linksByScript[l.ScriptID][fmt.Sprintf("lesson:%s|%s|%s", l.CourseID, l.LessonKey, l.Role)] = true
	}
	for _, c := range cscripts {
		if linksByScript[c.ScriptID] == nil {
			linksByScript[c.ScriptID] = map[string]bool{}
		}
		linksByScript[c.ScriptID]["collection:"+c.CollectionID] = true
	}
	aliasKeys := map[string]scriptAliasRow{} // path|scriptID|kind
	draftAliasByPath := map[string]string{}  // 草稿專屬腳本:路徑 → script id
	for _, a := range aliases {
		aliasKeys[a.Path+"|"+a.ScriptID+"|"+a.TrackKind] = a
		if a.Source == "draft" && a.TrackKind == "" {
			if cur, ok := draftAliasByPath[a.Path]; !ok || a.ScriptID < cur {
				draftAliasByPath[a.Path] = a.ScriptID
			}
		}
	}

	rep.Summary.Scripts, rep.Summary.Versions, rep.Summary.Tracks = len(scripts), len(versions), len(tracks)
	rep.Summary.LessonScripts, rep.Summary.CollectionScripts, rep.Summary.Aliases = len(lscripts), len(cscripts), len(aliases)
	rep.Summary.LegacyDrafts = len(p.drafts)
	for _, fs := range p.files {
		for _, f := range fs {
			if f.source == ScriptSourceLesson {
				rep.Summary.LegacyLessonFiles++
			} else {
				rep.Summary.LegacyStudioFiles++
			}
		}
	}

	// ---- 舊表推算:每個主腳本路徑 ----
	mainSet := map[string]bool{}
	for path := range p.files {
		m, _ := splitCompanion(path)
		mainSet[m] = true
	}
	for path := range p.drafts {
		m, _ := splitCompanion(path)
		mainSet[m] = true
	}
	mains := make([]string, 0, len(mainSet))
	for m := range mainSet {
		mains = append(mains, m)
	}
	sort.Strings(mains)

	var exps []expScript
	expIDs := map[string]bool{}
	for _, m := range mains {
		files := p.filesOf(m)
		draft, hasDraft := p.drafts[m]
		compDraft := p.hasCompanionDraft(m)
		if len(files) == 0 {
			if !hasDraft {
				continue
			}
			e := expScript{main: m, draftRow: &draft, hasDraft: true, draftBody: draft.Content, draftComp: p.draftCompanions(m)}
			if id, ok := draftAliasByPath[m]; ok {
				e.id = id
			}
			exps = append(exps, e)
			rep.Summary.LegacyDraftOnly++
			continue
		}
		for i := range files {
			f := files[i]
			e := expScript{id: f.scriptID, main: m, live: &f, draftComp: map[string]scriptDraftRow{}}
			if i == 0 {
				if hasDraft {
					d := draft
					e.draftRow = &d
				}
				if hasDraft || compDraft {
					e.draftComp = p.draftCompanions(m)
				}
				switch {
				case e.draftRow != nil:
					e.hasDraft, e.draftBody = true, draft.Content
				case len(e.draftComp) > 0:
					e.hasDraft, e.draftBody = true, f.content
				}
			}
			exps = append(exps, e)
		}
	}
	rep.Summary.LegacyScripts = len(exps)

	// ---- 資料本身的問題:同路徑兩份、孤兒旁白 ----
	paths := make([]string, 0, len(p.files))
	for path := range p.files {
		paths = append(paths, path)
	}
	sort.Strings(paths)
	for _, path := range paths {
		var lf, sf *projFile
		for _, f := range p.files[path] {
			f := f
			if f.source == ScriptSourceLesson {
				lf = &f
			} else {
				sf = &f
			}
		}
		if lf != nil && sf != nil {
			rep.DuplicatePaths.add(ScriptCheckDuplicate{
				Path: path, LessonScriptID: lf.scriptID, StudioScriptID: sf.scriptID, SameContent: lf.content == sf.content,
				LessonCourseID: lf.courseID, LessonLessonID: lf.lessonID, LessonContentLen: len(lf.content), StudioContentLen: len(sf.content),
			})
		}
		m, kind := splitCompanion(path)
		if kind == "" || len(p.filesOf(m)) > 0 {
			continue
		}
		_, mainDraft := p.drafts[m]
		for _, f := range p.files[path] {
			tbl := "lesson_files"
			if f.source == ScriptSourceStudio {
				tbl = "studio_files"
			}
			rep.OrphanTracks.add(ScriptCheckOrphan{Path: path, ScriptID: f.scriptID, TrackKind: kind, Table: tbl, MainPath: m, MainDraft: mainDraft})
		}
	}
	dpaths := make([]string, 0, len(p.drafts))
	for path := range p.drafts {
		dpaths = append(dpaths, path)
	}
	sort.Strings(dpaths)
	for _, path := range dpaths {
		m, kind := splitCompanion(path)
		if kind == "" {
			continue
		}
		if _, ok := p.drafts[m]; ok || len(p.filesOf(m)) > 0 {
			continue
		}
		rep.OrphanTracks.add(ScriptCheckOrphan{Path: path, TrackKind: kind, Table: "script_drafts", MainPath: m})
	}

	// ---- 逐支腳本比對 ----
	for i := range exps {
		e := &exps[i]
		if e.live == nil && e.id == "" {
			rep.MissingInNew.add(ScriptCheckIssue{Path: e.main, Reason: "草稿專屬的腳本在新表沒有 draft 別名"})
			continue
		}
		expIDs[e.id] = true
		sc, ok := scriptByID[e.id]
		if !ok {
			rep.MissingInNew.add(ScriptCheckIssue{Path: e.main, ScriptID: e.id, Reason: "舊表有、新表 scripts 沒有"})
			continue
		}
		s.checkOne(&rep, p, e, sc, verByID, trackByVK, linksByScript, aliasKeys)
	}

	// extra:新表有、舊表推算沒有
	for _, sc := range scripts {
		if expIDs[sc.ID] {
			continue
		}
		path := ""
		for _, a := range aliases {
			if a.ScriptID == sc.ID && a.TrackKind == "" {
				path = a.Path
				break
			}
		}
		rep.ExtraInNew.add(ScriptCheckIssue{Path: path, ScriptID: sc.ID, Reason: "新表有、舊表沒有對應的已發布檔也不是草稿專屬"})
	}

	// 指標:published/draft 指到不存在或不屬於該腳本的版本(對全部新表腳本,含 extra)
	for _, sc := range scripts {
		for _, ptr := range []struct {
			name, want string
			id         *string
		}{{"published_version_id", VersionPublished, sc.PublishedVersionID}, {"draft_version_id", VersionDraft, sc.DraftVersionID}} {
			if ptr.id == nil {
				continue
			}
			v, ok := verByID[*ptr.id]
			switch {
			case !ok:
				rep.DanglingPointers.add(ScriptCheckIssue{ScriptID: sc.ID, Reason: ptr.name + " 指到不存在的版本", Actual: *ptr.id})
			case v.ScriptID != sc.ID:
				rep.DanglingPointers.add(ScriptCheckIssue{ScriptID: sc.ID, Reason: ptr.name + " 指到別支腳本的版本", Actual: *ptr.id + "(屬於 " + v.ScriptID + ")"})
			case v.Status != ptr.want:
				rep.DanglingPointers.add(ScriptCheckIssue{ScriptID: sc.ID, Reason: ptr.name + " 指到狀態不對的版本", Expected: ptr.want, Actual: v.Status})
			}
		}
	}

	// 版本內容不是合法 JSON(例如空字串):和舊表推算無關的獨立規則,免得投影的錯被同一套規則當成期望
	for _, v := range versions {
		if !json.Valid([]byte(v.Content)) {
			rep.ContentMismatch.add(ScriptCheckIssue{ScriptID: v.ScriptID, Reason: "新表版本的內容不是合法 JSON", Actual: v.ID + "(" + v.Status + ")"})
		}
	}

	// 舊表每個路徑(含旁白、音軌)至少要有一筆別名(孤兒旁白沒有主腳本,不算)
	aliasPaths := map[string]bool{}
	for _, a := range aliases {
		aliasPaths[a.Path] = true
	}
	for _, path := range paths {
		m, kind := splitCompanion(path)
		if kind != "" && len(p.filesOf(m)) == 0 {
			continue
		}
		if len(p.filesOf(path)) > 0 && !aliasPaths[path] {
			rep.AliasMissing.add(ScriptCheckIssue{Path: path, Reason: "舊表有這個路徑、script_aliases 沒有任何對應"})
		}
	}

	rep.Summary.MigrationErrorCount = rep.MissingInNew.Count + rep.ExtraInNew.Count + rep.ContentMismatch.Count + rep.DraftMismatch.Count +
		rep.LessonLinksMismatch.Count + rep.AliasMissing.Count + rep.DanglingPointers.Count + rep.TrackMismatch.Count
	rep.OK = rep.Summary.MigrationErrorCount == 0
	return rep, nil
}

// draftCompanions 回傳這個主腳本路徑在 script_drafts 裡的旁白、音軌草稿。
func (p *projector) draftCompanions(main string) map[string]scriptDraftRow {
	out := map[string]scriptDraftRow{}
	for _, c := range companionExts {
		if d, ok := p.drafts[companionPath(main, c.kind)]; ok {
			out[c.kind] = d
		}
	}
	return out
}

func (s *Store) checkOne(rep *ScriptCheckReport, p *projector, e *expScript, sc scriptRow, verByID map[string]scriptVersionRow,
	trackByVK map[string]scriptTrackRow, linksByScript map[string]map[string]bool, aliasKeys map[string]scriptAliasRow) {
	issue := func(l *ScriptCheckList[ScriptCheckIssue], kind, reason, exp, act string) {
		l.add(ScriptCheckIssue{Path: e.main, ScriptID: e.id, TrackKind: kind, Reason: reason, Expected: exp, Actual: act})
	}

	// 版本內容
	pubVer, pubOK := verByID[""], false
	if sc.PublishedVersionID != nil {
		if v, ok := verByID[*sc.PublishedVersionID]; ok && v.ScriptID == sc.ID {
			pubVer, pubOK = v, true
		}
	}
	if e.live != nil {
		want := contentHash(e.live.content)
		switch {
		case sc.PublishedVersionID == nil:
			issue(&rep.ContentMismatch, "", "新表沒有 published_version_id", short(want), "")
		case !pubOK:
			// 指標壞掉另列在 danglingPointers
		case pubVer.Hash != want:
			issue(&rep.ContentMismatch, "", "已發布內容 hash 不同", short(want), short(pubVer.Hash))
		case pubVer.Status != VersionPublished:
			issue(&rep.ContentMismatch, "", "版本狀態不是 published", VersionPublished, pubVer.Status)
		}
		if pubOK && pubVer.Hash != contentHash(pubVer.Content) {
			issue(&rep.ContentMismatch, "", "新表版本的 hash 與自己的內容不符", short(contentHash(pubVer.Content)), short(pubVer.Hash))
		}
	} else if sc.PublishedVersionID != nil {
		issue(&rep.ContentMismatch, "", "草稿專屬的腳本不該有 published_version_id", "", *sc.PublishedVersionID)
	}

	// 草稿
	drVer, drOK := verByID[""], false
	if sc.DraftVersionID != nil {
		if v, ok := verByID[*sc.DraftVersionID]; ok && v.ScriptID == sc.ID {
			drVer, drOK = v, true
		}
	}
	switch {
	case e.hasDraft && sc.DraftVersionID == nil:
		issue(&rep.DraftMismatch, "", "舊表有草稿、新表沒有 draft_version_id", short(contentHash(e.draftBody)), "")
	case e.hasDraft && drOK:
		if want := contentHash(e.draftBody); drVer.Hash != want {
			issue(&rep.DraftMismatch, "", "草稿內容 hash 不同", short(want), short(drVer.Hash))
		}
		if drVer.Hash != contentHash(drVer.Content) {
			issue(&rep.DraftMismatch, "", "新表草稿版的 hash 與自己的內容不符", short(contentHash(drVer.Content)), short(drVer.Hash))
		}
	case !e.hasDraft && sc.DraftVersionID != nil:
		issue(&rep.DraftMismatch, "", "舊表沒有草稿、新表卻有 draft_version_id", "", *sc.DraftVersionID)
	}

	// 旁白、音軌
	var pubComps map[string]projTrack
	if e.live != nil {
		pubComps = p.companionsOf(e.live)
	}
	checkTracks := func(ver scriptVersionRow, ok bool, label string, want map[string]projTrack, reuse map[string]bool) {
		if !ok {
			return
		}
		for _, c := range companionExts {
			t, has := trackByVK[ver.ID+"|"+c.kind]
			if w, exp := want[c.kind]; exp {
				switch {
				case !has:
					issue(&rep.TrackMismatch, c.kind, label+"缺少旁白/音軌", short(contentHash(w.content)), "")
				case t.Hash != contentHash(w.content):
					issue(&rep.TrackMismatch, c.kind, label+"旁白/音軌內容 hash 不同", short(contentHash(w.content)), short(t.Hash))
				}
			} else if reuse[c.kind] {
				if !has || t.ReusesTrackID == nil {
					issue(&rep.TrackMismatch, c.kind, label+"應沿用已發布版的旁白/音軌", "reuses", "")
				}
			} else if has {
				issue(&rep.TrackMismatch, c.kind, label+"舊表沒有、新表卻有旁白/音軌", "", short(t.Hash))
			}
		}
	}
	if e.live != nil {
		checkTracks(pubVer, pubOK, "已發布版", pubComps, nil)
	}
	if e.hasDraft {
		want := map[string]projTrack{}
		for kind, d := range e.draftComp {
			want[kind] = projTrack{content: d.Content}
		}
		reuse := map[string]bool{}
		if e.live != nil {
			for kind := range pubComps {
				reuse[kind] = true
			}
		}
		checkTracks(drVer, drOK, "草稿版", want, reuse)
	}

	// 旁白過期(資料問題):只比已發布內容
	if e.live != nil {
		scriptS := e.live.contentSentences()
		for _, c := range companionExts {
			w, ok := pubComps[c.kind]
			if !ok {
				continue
			}
			trackS := trackSentences(c.kind, w.content)
			miss, extra := diffSentences(scriptS, trackS)
			if len(miss) > 0 || len(extra) > 0 {
				rep.StaleTracks.add(ScriptCheckStale{
					Path: e.main, ScriptID: e.id, TrackKind: c.kind, TrackPath: w.path, Missing: len(miss), Extra: len(extra),
					MissingExamples: firstN(miss, 3), ExtraExamples: firstN(extra, 3),
				})
			}
		}
	}

	// 別名
	wantAlias := func(path, kind, source string) {
		a, ok := aliasKeys[path+"|"+e.id+"|"+kind]
		switch {
		case !ok:
			rep.AliasMissing.add(ScriptCheckIssue{Path: path, ScriptID: e.id, TrackKind: kind, Reason: "script_aliases 沒有對應", Expected: source})
		case a.Source != source:
			rep.AliasMissing.add(ScriptCheckIssue{Path: path, ScriptID: e.id, TrackKind: kind, Reason: "別名的來源不對", Expected: source, Actual: a.Source})
		}
	}
	if e.live != nil {
		wantAlias(e.main, "", e.live.source)
		for _, c := range companionExts {
			if cf, ok := p.companionFor(*e.live, c.kind); ok {
				wantAlias(cf.path, c.kind, cf.source)
			}
		}
	} else {
		wantAlias(e.main, "", "draft")
	}

	// 課的關聯與分組
	want := p.expectedLinks(e)
	got := linksByScript[e.id]
	var gotL, wantL []string
	for k := range got {
		if !want[k] {
			gotL = append(gotL, k)
		}
	}
	for k := range want {
		if !got[k] {
			wantL = append(wantL, k)
		}
	}
	if len(gotL) > 0 || len(wantL) > 0 {
		sort.Strings(gotL)
		sort.Strings(wantL)
		issue(&rep.LessonLinksMismatch, "", "課的歸屬與舊表推算不一致(expected 是缺少的、actual 是多出的)", strings.Join(wantL, "; "), strings.Join(gotL, "; "))
	}
}

func (f projFile) contentSentences() []string { return scriptSentences(f.content) }

// diffSentences 回傳 a 有 b 沒有的、b 有 a 沒有的(a、b 都已去重排序)。
func diffSentences(a, b []string) (onlyA, onlyB []string) {
	inA, inB := map[string]bool{}, map[string]bool{}
	for _, s := range a {
		inA[s] = true
	}
	for _, s := range b {
		inB[s] = true
	}
	for _, s := range a {
		if !inB[s] {
			onlyA = append(onlyA, s)
		}
	}
	for _, s := range b {
		if !inA[s] {
			onlyB = append(onlyB, s)
		}
	}
	return
}

func firstN(in []string, n int) []string {
	out := []string{}
	for i, s := range in {
		if i >= n {
			break
		}
		out = append(out, s)
	}
	return out
}

// expectedLinks 依舊表推算一支腳本在新表的歸屬(對照 projector.relink,但只算不寫):
// "lesson:課程|lesson_key|角色" 與 "collection:分組"。
func (p *projector) expectedLinks(e *expScript) map[string]bool {
	out := map[string]bool{}
	main, live, draft := e.main, e.live, e.draftRow
	type link struct{ course, key, role string }
	var links []link
	course, lesson := "", ""
	switch {
	case live != nil && live.source == ScriptSourceLesson:
		course, lesson = live.courseID, live.lessonID
	case live == nil && draft != nil:
		course, lesson = draft.CourseID, draft.LessonID
	}
	linked := false
	if course != "" {
		if lesson == "" {
			links = append(links, link{course, "", RoleIntro})
			linked = true
		} else if l, ok := p.lessons[[2]string{course, lesson}]; ok && l.key != "" {
			role := RoleExtra
			if l.script == main {
				role = RoleMain
			}
			links = append(links, link{course, l.key, role})
			linked = true
		}
	}
	if live == nil || live.source == ScriptSourceLesson || len(p.lessonSource(main)) == 0 {
		for _, r := range p.byPath[main] {
			links = append(links, link{r.course, r.key, RoleMain})
			linked = true
		}
	}
	for _, l := range links {
		out[fmt.Sprintf("lesson:%s|%s|%s", l.course, l.key, l.role)] = true
	}
	if !linked && (live == nil || live.source == ScriptSourceStudio) {
		out["collection:"+StudioCollectionID] = true
	}
	return out
}
