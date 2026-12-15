package store

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"path"
	"sort"
	"strings"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// 舊表(lesson_files、studio_files、script_drafts)→ 新表(scripts…)的投影,雙寫與遷移共用同一個函式(見 omixor DOC-38)。
// projectScripts 讀這些路徑「現在」在舊表的狀態,冪等地寫成新表;不修改任何舊表。

// companionExts 是旁白清單、章節音軌清單的副檔名與種類
var companionExts = []struct{ ext, kind string }{{".voice.json", TrackVoice}, {".mix.json", TrackMix}}

// splitCompanion 回傳一個路徑的主腳本路徑與種類(主腳本本身種類是空的)。
func splitCompanion(p string) (main, kind string) {
	for _, c := range companionExts {
		if strings.HasSuffix(p, c.ext) {
			return strings.TrimSuffix(p, c.ext) + ".json", c.kind
		}
	}
	return p, ""
}

func companionPath(main, kind string) string {
	for _, c := range companionExts {
		if c.kind == kind {
			return strings.TrimSuffix(main, ".json") + c.ext
		}
	}
	return main
}

func shortHash(s string) string {
	sum := sha256.Sum256([]byte(s))
	return hex.EncodeToString(sum[:])[:12]
}

// setHash 是一組句子(去重排序後)的雜湊。
func setHash(sentences []string) string {
	return contentHash(strings.Join(sentences, "\n"))
}

func uniqSorted(in []string) []string {
	seen := map[string]bool{}
	var out []string
	for _, s := range in {
		if s != "" && !seen[s] {
			seen[s] = true
			out = append(out, s)
		}
	}
	sort.Strings(out)
	return out
}

// scriptSentences 回傳腳本裡要錄旁白的句子:steps[] 每一步的 narration 與 say(去重排序)。
// 階段 1 的近似:web/scripts/lib/narrationLines.mjs 另有老師開場、互動點回應等規則,階段 2 對齊;內容不是 JSON 物件時回空。
func scriptSentences(content string) []string {
	var doc struct {
		Steps []map[string]any `json:"steps"`
	}
	if json.Unmarshal([]byte(content), &doc) != nil {
		return nil
	}
	var out []string
	for _, s := range doc.Steps {
		for _, k := range []string{"narration", "say"} {
			if t, ok := s[k].(string); ok {
				out = append(out, t)
			}
		}
	}
	return uniqSorted(out)
}

// trackSentences 回傳旁白清單(clips 的 key)或音軌清單(各章 clips 的 text)裡的句子;內容不合格式時回空。
func trackSentences(kind, content string) []string {
	var out []string
	switch kind {
	case TrackVoice:
		var m struct {
			Clips map[string]json.RawMessage `json:"clips"`
		}
		if json.Unmarshal([]byte(content), &m) != nil {
			return nil
		}
		for k := range m.Clips {
			out = append(out, k)
		}
	case TrackMix:
		var m struct {
			Chapters []struct {
				Clips []struct {
					Text string `json:"text"`
				} `json:"clips"`
			} `json:"chapters"`
		}
		if json.Unmarshal([]byte(content), &m) != nil {
			return nil
		}
		for _, c := range m.Chapters {
			for _, cl := range c.Clips {
				out = append(out, cl.Text)
			}
		}
	}
	return uniqSorted(out)
}

func sentenceHashesJSON(sentences []string) string {
	hs := make([]string, len(sentences))
	for i, s := range sentences {
		hs[i] = shortHash(s)
	}
	sort.Strings(hs)
	b, _ := json.Marshal(hs)
	return string(b)
}

// projFile 是舊表裡的一份已發布檔
type projFile struct {
	source   string
	path     string
	scriptID string
	courseID string
	lessonID string
	content  string
}

type projLesson struct{ key, script string }

type projector struct {
	tx      *gorm.DB
	files   map[string][]projFile      // 路徑 → 已發布檔(課程的在前,研發基地的在後)
	drafts  map[string]scriptDraftRow  // 路徑 → 草稿
	lessons map[[2]string]projLesson   // (course, lesson) → key、script
	byPath  map[string][]projLessonRef // 主腳本路徑 → 把它當 lessons.script 的課
	keep    map[string]bool            // 這一輪確定存在的 script id(全量時用來清掉其餘的)
	studio  bool
	now     time.Time
}

type projLessonRef struct{ course, key string }

// projectScripts 把這些路徑(旁白、音軌路徑會換算成主腳本)的舊表狀態投影成新表;paths 是 nil 代表全部。
// 在呼叫端的交易裡執行;舊表一個字都不改。
func projectScripts(tx *gorm.DB, paths []string) error {
	p := &projector{tx: tx, keep: map[string]bool{}, now: now()}
	full := paths == nil
	mains := map[string]bool{}
	var want []string // 要從舊表讀的所有路徑(主腳本加它的旁白、音軌)
	add := func(raw string) {
		m, _ := splitCompanion(raw)
		if mains[m] {
			return
		}
		mains[m] = true
		want = append(want, m, companionPath(m, TrackVoice), companionPath(m, TrackMix))
	}
	if full {
		for _, q := range []struct {
			table string
		}{{"lesson_files"}, {"studio_files"}, {"script_drafts"}, {"script_aliases"}} {
			var ps []string
			if err := tx.Table(q.table).Pluck("path", &ps).Error; err != nil {
				return err
			}
			for _, x := range ps {
				add(x)
			}
		}
	} else {
		for _, x := range paths {
			add(x)
		}
	}
	if len(want) == 0 {
		return nil
	}
	if err := p.load(want, full); err != nil {
		return err
	}
	order := make([]string, 0, len(mains))
	for m := range mains {
		order = append(order, m)
	}
	sort.Strings(order)
	for _, m := range order {
		if err := p.projectOne(m); err != nil {
			return err
		}
	}
	if full {
		var ids []string
		if err := tx.Model(&scriptRow{}).Pluck("id", &ids).Error; err != nil {
			return err
		}
		for _, id := range ids {
			if !p.keep[id] {
				if err := deleteScriptCascade(tx, id); err != nil {
					return err
				}
			}
		}
	}
	return nil
}

func (p *projector) load(want []string, full bool) error {
	p.files = map[string][]projFile{}
	p.drafts = map[string]scriptDraftRow{}
	p.lessons = map[[2]string]projLesson{}
	p.byPath = map[string][]projLessonRef{}
	where := func(q *gorm.DB) *gorm.DB {
		if full {
			return q
		}
		return q.Where("path IN ?", want)
	}
	var lf []lessonFileRow
	if err := where(p.tx).Order("path").Find(&lf).Error; err != nil {
		return err
	}
	for _, r := range lf {
		p.files[r.Path] = append(p.files[r.Path], projFile{ScriptSourceLesson, r.Path, r.ScriptID, r.CourseID, r.LessonID, r.Content})
	}
	var sf []studioFileRow
	if err := where(p.tx).Order("path").Find(&sf).Error; err != nil {
		return err
	}
	for _, r := range sf {
		p.files[r.Path] = append(p.files[r.Path], projFile{source: ScriptSourceStudio, path: r.Path, scriptID: r.ScriptID, content: r.Content})
	}
	var ds []scriptDraftRow
	if err := where(p.tx).Find(&ds).Error; err != nil {
		return err
	}
	for _, d := range ds {
		p.drafts[d.Path] = d
	}
	var ls []lessonRow
	if err := p.tx.Select("course_id", "id", "lesson_key", "script").Find(&ls).Error; err != nil {
		return err
	}
	for _, l := range ls {
		p.lessons[[2]string{l.CourseID, l.ID}] = projLesson{l.Key, l.Script}
		if l.Script != "" && l.Key != "" {
			p.byPath[l.Script] = append(p.byPath[l.Script], projLessonRef{l.CourseID, l.Key})
		}
	}
	return nil
}

// projFileOf 回傳 path 的已發布檔裡 script_id 是空的以外的那些
func (p *projector) filesOf(path string) []projFile {
	var out []projFile
	for _, f := range p.files[path] {
		if f.scriptID != "" {
			out = append(out, f)
		}
	}
	return out
}

func (p *projector) projectOne(main string) error {
	tx := p.tx
	mains := p.filesOf(main)
	draft, hasDraft := p.drafts[main]
	// 草稿專屬的腳本(沒有任何已發布檔):找舊的別名,沒有就新發 id
	draftOnlyID := ""
	// 只有旁白、音軌的草稿(沒有主腳本草稿)不算腳本:和孤兒旁白一樣,只有對帳報告列出
	if len(mains) == 0 && hasDraft {
		var ids []string
		if err := tx.Model(&scriptAliasRow{}).Where("path = ? AND track_kind = '' AND source = ?", main, "draft").Pluck("script_id", &ids).Error; err != nil {
			return err
		}
		if len(ids) > 0 {
			draftOnlyID = ids[0]
		} else {
			draftOnlyID = newScriptID()
		}
	}
	// 舊的別名裡不再對應的 script id 先清掉(搬走、刪掉的)
	expected := map[string]bool{}
	for _, f := range mains {
		expected[f.scriptID] = true
	}
	if draftOnlyID != "" {
		expected[draftOnlyID] = true
	}
	var oldIDs []string
	if err := tx.Model(&scriptAliasRow{}).Where("path = ? AND track_kind = ''", main).Pluck("script_id", &oldIDs).Error; err != nil {
		return err
	}
	for _, id := range oldIDs {
		if !expected[id] {
			if err := deleteScriptCascade(tx, id); err != nil {
				return err
			}
		}
	}
	for id := range expected {
		p.keep[id] = true
	}

	for _, f := range mains {
		if err := p.projectScript(f.scriptID, main, &f, nil); err != nil {
			return err
		}
	}
	if draftOnlyID != "" {
		if err := p.projectScript(draftOnlyID, main, nil, &draft); err != nil {
			return err
		}
	}
	return nil
}

func (p *projector) hasCompanionDraft(main string) bool {
	for _, c := range companionExts {
		if _, ok := p.drafts[companionPath(main, c.kind)]; ok {
			return true
		}
	}
	return false
}

// companionFor 回傳掛在這份主腳本上的旁白(kind)檔:同一張表的優先,其次另一張表的。
func (p *projector) companionFor(f projFile, kind string) (projFile, bool) {
	var other *projFile
	for _, c := range p.filesOf(companionPath(f.path, kind)) {
		if c.source == f.source {
			return c, true
		}
		if other == nil {
			c := c
			other = &c
		}
	}
	if other != nil {
		return *other, true
	}
	return projFile{}, false
}

// projectScript 投影一支腳本。live 是已發布檔(草稿專屬的腳本沒有);draftRow 只給草稿專屬的腳本用,
// 有已發布檔的腳本從 p.drafts 取自己路徑的草稿(兩份已發布檔時只有第一份拿到草稿)。
func (p *projector) projectScript(id, main string, live *projFile, draftRow *scriptDraftRow) error {
	tx := p.tx
	// 這一份是不是草稿的目標:同路徑有兩份已發布檔時只有第一份(課程的)
	var draft *scriptDraftRow
	if draftRow != nil {
		draft = draftRow
	} else if d, ok := p.drafts[main]; ok && live != nil && p.filesOf(main)[0].scriptID == id {
		draft = &d
	}
	var sc scriptRow
	err := tx.First(&sc, "id = ?", id).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		sc = scriptRow{ID: id, Kind: "stage", Title: path.Base(main), CreatedAt: p.now}
		if err := tx.Omit(clause.Associations).Create(&sc).Error; err != nil {
			return err
		}
	} else if err != nil {
		return err
	}

	// 草稿的旁白檔:草稿專屬的腳本只看草稿;有已發布檔的腳本,草稿和已發布各自找
	draftComp := map[string]scriptDraftRow{}
	if draft != nil || p.hasCompanionDraft(main) {
		if live == nil || p.filesOf(main)[0].scriptID == id {
			for _, c := range companionExts {
				if d, ok := p.drafts[companionPath(main, c.kind)]; ok {
					draftComp[c.kind] = d
				}
			}
		}
	}

	// 清掉沿用其他軌的旁白,等一下重建(免得刪被沿用的軌時違反外鍵)
	if err := tx.Exec(`DELETE FROM script_tracks WHERE reuses_track_id IS NOT NULL AND script_version_id IN (SELECT id FROM script_versions WHERE script_id = ?)`, id).Error; err != nil {
		return err
	}

	// 草稿內容:有主腳本草稿用它;只有旁白草稿時,草稿版的腳本內容同已發布版
	var draftContent string
	hasDraftVersion := false
	switch {
	case draft != nil:
		draftContent, hasDraftVersion = draft.Content, true
	case len(draftComp) > 0 && live != nil:
		draftContent, hasDraftVersion = live.content, true
	}

	var publishedID string
	if live != nil {
		dh := ""
		if hasDraftVersion {
			dh = contentHash(draftContent)
		}
		v, err := p.publishedVersion(id, live.content, dh, p.companionsOf(live), sc.PublishedVersionID)
		if err != nil {
			return err
		}
		publishedID = v.ID
		if err := p.syncTracks(v, p.companionsOf(live), ""); err != nil {
			return err
		}
	} else if sc.PublishedVersionID != nil {
		// 已發布檔沒有了(草稿專屬)
		if err := tx.Model(&scriptRow{}).Where("id = ?", id).Update("published_version_id", nil).Error; err != nil {
			return err
		}
	}

	if hasDraftVersion {
		by, at := "", p.now
		if draft != nil {
			by, at = draft.UpdatedBy, draft.UpdatedAt
		} else {
			for _, d := range draftComp {
				by, at = d.UpdatedBy, d.UpdatedAt
			}
		}
		dv, err := p.draftVersion(id, draftContent, publishedID, by, at)
		if err != nil {
			return err
		}
		comps := map[string]projTrack{}
		for kind, d := range draftComp {
			comps[kind] = projTrack{content: d.Content, path: companionPath(main, kind)}
		}
		if err := p.syncTracks(dv, comps, publishedID); err != nil {
			return err
		}
	} else if err := tx.Model(&scriptRow{}).Where("id = ?", id).Update("draft_version_id", nil).Error; err != nil {
		return err
	}
	if err := p.pruneDrafts(id); err != nil {
		return err
	}
	return p.relink(id, main, live, draft)
}

type projTrack struct {
	content  string
	path     string
	legacyID string
}

func (p *projector) companionsOf(f *projFile) map[string]projTrack {
	out := map[string]projTrack{}
	for _, c := range companionExts {
		if cf, ok := p.companionFor(*f, c.kind); ok {
			out[c.kind] = projTrack{content: cf.content, path: cf.path, legacyID: cf.scriptID}
		}
	}
	return out
}

func newVersionID() string { return "sv" + newID()[:12] }
func newTrackID() string   { return "st" + newID()[:12] }

// publishedVersion 找(或新增、或把草稿版升格成)內容是 content 的已發布版本,並把腳本的指標指過去。
// draftHash 是目前草稿內容的雜湊:草稿還在而且內容相同時,不把草稿版升格(草稿還要用)。
func (p *projector) publishedVersion(id, content, draftHash string, want map[string]projTrack, current *string) (scriptVersionRow, error) {
	tx := p.tx
	h := contentHash(content)
	var v scriptVersionRow
	err := tx.Where("script_id = ? AND hash = ? AND status = ?", id, h, VersionPublished).Order("number DESC").Limit(1).Take(&v).Error
	// 內容改回舊版本(指標要移到別的既有版本)時,已發布版本只增不改:旁白、音軌和現在的檔不同就新增一個版本,不改寫舊版本的軌
	if err == nil && (current == nil || *current != v.ID) {
		match, merr := p.tracksMatch(v.ID, want)
		if merr != nil {
			return v, merr
		}
		if !match {
			if v, err = p.newVersion(id, content, VersionPublished, "", nil); err != nil {
				return v, err
			}
			if err := tx.Model(&scriptRow{}).Where("id = ?", id).Update("published_version_id", v.ID).Error; err != nil {
				return v, err
			}
			return v, nil
		}
	}
	if errors.Is(err, gorm.ErrRecordNotFound) {
		var d scriptVersionRow
		derr := gorm.ErrRecordNotFound
		if draftHash != h {
			derr = tx.Where("script_id = ? AND hash = ? AND status = ?", id, h, VersionDraft).Order("number DESC").Limit(1).Take(&d).Error
		}
		if derr == nil {
			t := p.now
			if err := tx.Model(&scriptVersionRow{}).Where("id = ?", d.ID).Updates(map[string]any{"status": VersionPublished, "published_at": t}).Error; err != nil {
				return v, err
			}
			d.Status, d.PublishedAt = VersionPublished, &t
			v = d
		} else if errors.Is(derr, gorm.ErrRecordNotFound) {
			v, err = p.newVersion(id, content, VersionPublished, "", nil)
			if err != nil {
				return v, err
			}
		} else {
			return v, derr
		}
	} else if err != nil {
		return v, err
	}
	if err := tx.Model(&scriptRow{}).Where("id = ?", id).Update("published_version_id", v.ID).Error; err != nil {
		return v, err
	}
	return v, nil
}

func (p *projector) draftVersion(id, content, publishedID, by string, at time.Time) (scriptVersionRow, error) {
	tx := p.tx
	h := contentHash(content)
	var v scriptVersionRow
	err := tx.Where("script_id = ? AND hash = ? AND status = ?", id, h, VersionDraft).Order("number DESC").Limit(1).Take(&v).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		var base *string
		if publishedID != "" {
			base = &publishedID
		}
		v, err = p.newVersion(id, content, VersionDraft, by, base)
		if err == nil && !at.IsZero() {
			err = tx.Model(&scriptVersionRow{}).Where("id = ?", v.ID).Update("created_at", at).Error
		}
	}
	if err != nil {
		return v, err
	}
	return v, tx.Model(&scriptRow{}).Where("id = ?", id).Update("draft_version_id", v.ID).Error
}

func (p *projector) newVersion(id, content, status, by string, base *string) (scriptVersionRow, error) {
	var maxN int
	if err := p.tx.Model(&scriptVersionRow{}).Where("script_id = ?", id).Select("COALESCE(MAX(number), 0)").Scan(&maxN).Error; err != nil {
		return scriptVersionRow{}, err
	}
	v := scriptVersionRow{
		ID: newVersionID(), ScriptID: id, Number: maxN + 1, Content: content, Hash: contentHash(content),
		SentenceHashes: sentenceHashesJSON(scriptSentences(content)), Status: status, BaseVersionID: base, CreatedBy: by, CreatedAt: p.now,
	}
	if status == VersionPublished {
		t := p.now
		v.PublishedAt = &t
	}
	return v, p.tx.Omit(clause.Associations).Create(&v).Error
}

// syncTracks 讓這個版本的旁白、音軌和 want 一致;want 沒有的種類:reuseFrom(已發布版本 id)有就沿用,否則刪掉。
func (p *projector) syncTracks(v scriptVersionRow, want map[string]projTrack, reuseFrom string) error {
	tx := p.tx
	for _, c := range companionExts {
		var cur []scriptTrackRow
		if err := tx.Where("script_version_id = ? AND kind = ? AND lang = ?", v.ID, c.kind, DefaultLang).Find(&cur).Error; err != nil {
			return err
		}
		w, ok := want[c.kind]
		if ok {
			h := contentHash(w.content)
			src := setHash(trackSentences(c.kind, w.content))
			if len(cur) == 0 {
				cur = []scriptTrackRow{{ID: newTrackID(), ScriptVersionID: v.ID, Kind: c.kind, Lang: DefaultLang}}
			}
			t := cur[0]
			t.Content, t.Hash, t.SourceHash, t.LegacyPath, t.ReusesTrackID = w.content, h, src, w.path, nil
			if w.legacyID != "" {
				// 舊檔的 id 只留在最新那個版本的軌上
				if err := tx.Model(&scriptTrackRow{}).Where("legacy_script_id = ? AND id <> ?", w.legacyID, t.ID).Update("legacy_script_id", nil).Error; err != nil {
					return err
				}
				lid := w.legacyID
				t.LegacyScriptID = &lid
			}
			if err := tx.Omit(clause.Associations).Save(&t).Error; err != nil {
				return err
			}
			continue
		}
		if reuseFrom != "" {
			var base scriptTrackRow
			err := tx.Where("script_version_id = ? AND kind = ? AND lang = ?", reuseFrom, c.kind, DefaultLang).Take(&base).Error
			if err == nil {
				if len(cur) == 0 {
					cur = []scriptTrackRow{{ID: newTrackID(), ScriptVersionID: v.ID, Kind: c.kind, Lang: DefaultLang}}
				}
				t := cur[0]
				t.Content, t.Hash, t.SourceHash, t.LegacyPath, t.LegacyScriptID = "", "", base.SourceHash, "", nil
				t.ReusesTrackID = &base.ID
				if err := tx.Omit(clause.Associations).Save(&t).Error; err != nil {
					return err
				}
				continue
			} else if !errors.Is(err, gorm.ErrRecordNotFound) {
				return err
			}
		}
		if len(cur) > 0 {
			if err := tx.Where("id = ?", cur[0].ID).Delete(&scriptTrackRow{}).Error; err != nil {
				return err
			}
		}
	}
	return nil
}

// pruneDrafts 只留最近 maxDraftVersions 個草稿版本(目前的草稿一定留)。
func (p *projector) pruneDrafts(id string) error {
	tx := p.tx
	var sc scriptRow
	if err := tx.First(&sc, "id = ?", id).Error; err != nil {
		return err
	}
	var vs []scriptVersionRow
	if err := tx.Select("id", "number").Where("script_id = ? AND status = ?", id, VersionDraft).Order("number DESC").Find(&vs).Error; err != nil {
		return err
	}
	kept := 0
	for _, v := range vs {
		if sc.DraftVersionID != nil && *sc.DraftVersionID == v.ID {
			kept++
			continue
		}
		if kept < maxDraftVersions {
			kept++
			continue
		}
		if err := tx.Where("script_version_id = ?", v.ID).Delete(&scriptTrackRow{}).Error; err != nil {
			return err
		}
		if err := tx.Where("id = ?", v.ID).Delete(&scriptVersionRow{}).Error; err != nil {
			return err
		}
	}
	return nil
}

// relink 重建這支腳本的歸屬(lesson_scripts、collection_scripts)與別名。
func (p *projector) relink(id, main string, live *projFile, draft *scriptDraftRow) error {
	tx := p.tx
	for _, m := range []any{&lessonScriptRow{}, &collectionScriptRow{}, &scriptAliasRow{}} {
		if err := tx.Where("script_id = ?", id).Delete(m).Error; err != nil {
			return err
		}
	}
	source := "draft"
	if live != nil {
		source = live.source
	}
	if err := tx.Omit(clause.Associations).Create(&scriptAliasRow{Path: main, ScriptID: id, Source: source}).Error; err != nil {
		return err
	}
	if live != nil {
		for _, c := range companionExts {
			if cf, ok := p.companionFor(*live, c.kind); ok {
				if err := tx.Omit(clause.Associations).Create(&scriptAliasRow{Path: cf.path, ScriptID: id, TrackKind: c.kind, Source: cf.source}).Error; err != nil {
					return err
				}
			}
		}
	}
	// 歸屬:已發布檔看 lesson_files 的課;草稿專屬的看草稿指定的課;其餘進研發基地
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
	// 別的課把這個檔當 lessons.script 共用(例如 3.3 直接用 1.1 的);只掛在課程那份(沒有就第一份)
	if live == nil || live.source == ScriptSourceLesson || len(p.lessonSource(main)) == 0 {
		for _, r := range p.byPath[main] {
			links = append(links, link{r.course, r.key, RoleMain})
			linked = true
		}
	}
	seen := map[link]bool{}
	for _, l := range links {
		if seen[l] {
			continue
		}
		seen[l] = true
		if err := tx.Omit(clause.Associations).Create(&lessonScriptRow{ScriptID: id, CourseID: l.course, LessonKey: l.key, Role: l.role}).Error; err != nil {
			return err
		}
	}
	if !linked && (live == nil || live.source == ScriptSourceStudio) {
		if err := p.ensureStudioCollection(); err != nil {
			return err
		}
		return tx.Omit(clause.Associations).Create(&collectionScriptRow{CollectionID: StudioCollectionID, ScriptID: id}).Error
	}
	return nil
}

func (p *projector) lessonSource(main string) []projFile {
	var out []projFile
	for _, f := range p.filesOf(main) {
		if f.source == ScriptSourceLesson {
			out = append(out, f)
		}
	}
	return out
}

func (p *projector) ensureStudioCollection() error {
	if p.studio {
		return nil
	}
	err := p.tx.Omit(clause.Associations).Clauses(clause.OnConflict{DoNothing: true}).
		Create(&collectionRow{ID: StudioCollectionID, Name: "研發基地", Description: "不屬於任何一課的腳本(研發素材、未掛課的草稿)", CreatedAt: p.now}).Error
	p.studio = err == nil
	return err
}

// deleteScriptCascade 刪掉一支腳本在新表的全部資料(依外鍵順序)。
func deleteScriptCascade(tx *gorm.DB, id string) error {
	if err := tx.Exec(`UPDATE scripts SET published_version_id = NULL, draft_version_id = NULL WHERE id = ?`, id).Error; err != nil {
		return err
	}
	if err := tx.Exec(`DELETE FROM script_tracks WHERE reuses_track_id IS NOT NULL AND script_version_id IN (SELECT id FROM script_versions WHERE script_id = ?)`, id).Error; err != nil {
		return err
	}
	if err := tx.Exec(`DELETE FROM script_tracks WHERE script_version_id IN (SELECT id FROM script_versions WHERE script_id = ?)`, id).Error; err != nil {
		return err
	}
	for _, m := range []any{&scriptVersionRow{}, &lessonScriptRow{}, &collectionScriptRow{}, &scriptAliasRow{}} {
		if err := tx.Where("script_id = ?", id).Delete(m).Error; err != nil {
			return err
		}
	}
	return tx.Where("id = ?", id).Delete(&scriptRow{}).Error
}

// MigrateScripts 重跑全量投影(POST /api/admin/script-migrate);冪等,可重複執行。
func (s *Store) MigrateScripts(ctx context.Context) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error { return projectScripts(tx, nil) })
}

// ResetScriptModel 清空新表(只動新表,舊表一個字不改);回退用,之後可以再 MigrateScripts。
func (s *Store) ResetScriptModel(ctx context.Context) error {
	return s.db.WithContext(ctx).Transaction(clearScriptTables)
}

// tracksMatch 回傳這個版本現有的旁白、音軌(只看自己的內容、不含沿用)是否和 want 完全相同。
func (p *projector) tracksMatch(versionID string, want map[string]projTrack) (bool, error) {
	for _, c := range companionExts {
		var cur []scriptTrackRow
		if err := p.tx.Where("script_version_id = ? AND kind = ? AND lang = ?", versionID, c.kind, DefaultLang).Find(&cur).Error; err != nil {
			return false, err
		}
		w, ok := want[c.kind]
		switch {
		case ok != (len(cur) > 0):
			return false, nil
		case ok && cur[0].Hash != contentHash(w.content):
			return false, nil
		}
	}
	return true, nil
}
