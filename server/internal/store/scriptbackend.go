package store

import (
	"errors"
	"log"
	"path"
	"sort"
	"strings"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// 腳本檔的儲存層:所有腳本檔與草稿的存取都經過 sb,落在 scripts、script_versions、script_tracks、lesson_scripts、
// collection_scripts、script_aliases(見 scriptmodel.go)。邏輯(規則檢查、修改紀錄、旁白草稿一起發布…)在呼叫端,這裡只管存取。

// fileRow 是一個已發布的腳本檔(主腳本、旁白清單 .voice.json、章節音軌清單 .mix.json 各是一個檔)。
// CourseID 空的是未歸屬腳本(沒有掛在任何一課底下);有 CourseID 而 LessonID 空的是課程層級的簡介影片。
type fileRow struct {
	Path     string
	ScriptID string
	CourseID string
	LessonID string
	Content  string
}

// fileFilter 是查詢條件,欄位空的不限。Paths 不是 nil 時限定在這些路徑(空切片代表什麼都不要)。
type fileFilter struct {
	Path     string
	Paths    []string
	ScriptID string
	CourseID string
	// Lesson 不是 nil 時限定課號;指向空字串是課程層級(簡介影片)的檔
	Lesson *string
	// Owned 只要有歸屬(掛在某門課底下)的檔;Unowned 只要未歸屬的檔
	Owned   bool
	Unowned bool
	// Light 只要路徑與 script id(不要內容、也不查歸屬):列路徑清單用;帶了歸屬條件(CourseID、Lesson、Owned、Unowned)時照樣查歸屬
	Light bool
}

// scriptBackend 是腳本檔儲存層的實作,規格見 omixor DOC-38。語意:
//   - 一個檔由路徑決定,路徑唯一;檔可以有歸屬(某門課或某一課)或未歸屬(CourseID 空)。
//   - getFiles 回傳依路徑排序。
//   - putFile:路徑已經有就只換內容(歸屬、script id 不變);沒有就新增,ScriptID 空的補發。回傳寫入後的列。
//   - setFileOwner:把檔改掛到另一課(只改歸屬);課程、課號都給空字串是解除歸屬(腳本保留、變成未歸屬)。
//   - deleteFiles:依條件刪;回傳刪了幾個檔。
//   - 草稿以路徑為單位:一個路徑一份,putDraft 整份取代;主腳本與它的旁白、音軌草稿各是一份。
//
// 對應方式:
//   - 一個「檔」= 路徑;主腳本 = scripts 一列加已發布版本,X.voice.json / X.mix.json = 該已發布版本上的軌(lang 固定 zh-Hant)。
//   - 歸屬看關聯:有 lesson_scripts 擁有者列 = 掛在課程底下的檔(課程層級的簡介影片 lesson_key 是空的),沒有就是未歸屬的腳本。
//     script_aliases 記路徑(track_kind 空 = 主腳本)與來源(aliasPublished 已發布、draft 草稿專屬;其他值一律視同已發布),getFiles 以它找檔。
//   - 課號用 lessons.lesson_key 對應;lessons 表查不到的課(腳本表對 lessons 沒有外鍵,測試常先寫檔後才有課),lesson_key 存成 "?" + 課號,讀出時去掉 "?"。
//   - 已發布版本不可變:內容改了就新增版本(軌複製過去,舊版本的軌不動);旁白、音軌檔只在最新版本還沒有該種軌時直接加上。
//   - 草稿:每個腳本最多一個草稿版本,原地更新;沒有已發布版本的草稿是「草稿專屬」腳本(別名 source=draft)。
type scriptBackend struct{}

// nbUnknownPrefix 是 lessons 表查不到的課在 lesson_key 的前綴
const nbUnknownPrefix = "?"

type nbOwner struct{ course, key string }

// nbFile 是一個檔(主腳本或旁白、音軌),帶著它屬於哪支腳本與種類
type nbFile struct {
	fileRow
	kind   string // 空的是主腳本
	script string // scripts.id
}

type nbTrackSpec struct {
	content  string
	path     string
	legacyID string
}

func nbEach(ids []string, fn func([]string) error) error {
	for i := 0; i < len(ids); i += 300 {
		if err := fn(ids[i:min(i+300, len(ids))]); err != nil {
			return err
		}
	}
	return nil
}

// 別名的來源:已發布的檔(其他值一律視同已發布)或草稿專屬的腳本
const (
	aliasPublished = "lesson"
	aliasDraft     = "draft"
)

func nbSourceRank(s string) int {
	if s == aliasDraft {
		return 1
	}
	return 0
}

// ---- 課號與歸屬 ----

// nbLessonKey 回傳一課的 lesson_key;課號空的是課程層級(簡介影片),lessons 表查不到的存成 "?課號"。
func nbLessonKey(tx *gorm.DB, course, lesson string) (string, error) {
	if lesson == "" {
		return "", nil
	}
	var keys []string
	if err := tx.Model(&lessonRow{}).Where("course_id = ? AND id = ?", course, lesson).Pluck("COALESCE(lesson_key, '')", &keys).Error; err != nil {
		return "", err
	}
	if len(keys) > 0 && keys[0] != "" {
		return keys[0], nil
	}
	return nbUnknownPrefix + lesson, nil
}

func nbLessonIDs(tx *gorm.DB) (map[[2]string]string, error) {
	var ls []lessonRow
	if err := tx.Select("course_id", "id", "lesson_key").Find(&ls).Error; err != nil {
		return nil, err
	}
	m := map[[2]string]string{}
	for _, l := range ls {
		if l.Key != "" {
			m[[2]string{l.CourseID, l.Key}] = l.ID
		}
	}
	return m, nil
}

// nbLessonIDsFor 回傳這些 (課程, lesson_key) 對應的課號(給 nbLessonID 用):只查需要的課,不整張 lessons 讀;涉及的課程很多(整批列表)才整張讀。
func nbLessonIDsFor(tx *gorm.DB, want [][2]string) (map[[2]string]string, error) {
	byCourse := map[string][]string{}
	seen := map[[2]string]bool{}
	for _, w := range want {
		if w[1] == "" || strings.HasPrefix(w[1], nbUnknownPrefix) || seen[w] {
			continue
		}
		seen[w] = true
		byCourse[w[0]] = append(byCourse[w[0]], w[1])
	}
	if len(byCourse) == 0 {
		return map[[2]string]string{}, nil
	}
	if len(byCourse) > 20 {
		return nbLessonIDs(tx)
	}
	m := map[[2]string]string{}
	for course, keys := range byCourse {
		err := nbEach(keys, func(c []string) error {
			var ls []lessonRow
			if err := tx.Select("course_id", "id", "lesson_key").Where("course_id = ? AND lesson_key IN ?", course, c).Find(&ls).Error; err != nil {
				return err
			}
			for _, l := range ls {
				m[[2]string{l.CourseID, l.Key}] = l.ID
			}
			return nil
		})
		if err != nil {
			return nil, err
		}
	}
	return m, nil
}

func nbLessonID(m map[[2]string]string, course, key string) string {
	if key == "" {
		return ""
	}
	if strings.HasPrefix(key, nbUnknownPrefix) {
		return strings.TrimPrefix(key, nbUnknownPrefix)
	}
	if id, ok := m[[2]string{course, key}]; ok {
		return id
	}
	return key
}

// nbRole 是這支腳本(主腳本路徑 mainPath)在這一課的角色
func nbRole(tx *gorm.DB, course, lesson, mainPath string) (string, error) {
	if lesson == "" {
		return RoleIntro, nil
	}
	var scripts []string
	if err := tx.Model(&lessonRow{}).Where("course_id = ? AND id = ?", course, lesson).Pluck("COALESCE(script, '')", &scripts).Error; err != nil {
		return "", err
	}
	if len(scripts) > 0 && scripts[0] == mainPath {
		return RoleMain, nil
	}
	return RoleExtra, nil
}

// nbOwners 回傳各腳本的擁有者(lesson_scripts 最早的一列;別的課共用的列在後面)
func nbOwners(tx *gorm.DB, ids []string) (map[string]nbOwner, error) {
	out := map[string]nbOwner{}
	err := nbEach(ids, func(c []string) error {
		var rows []lessonScriptRow
		if err := tx.Where("script_id IN ?", c).Order("id").Find(&rows).Error; err != nil {
			return err
		}
		for _, r := range rows {
			if _, ok := out[r.ScriptID]; !ok {
				out[r.ScriptID] = nbOwner{r.CourseID, r.LessonKey}
			}
		}
		return nil
	})
	return out, err
}

// nbSetOwner 把腳本的歸屬換成這門課這一課;course 給空字串是解除歸屬(腳本保留、變成未歸屬)
func nbSetOwner(tx *gorm.DB, scriptID, course, lesson, mainPath string) error {
	for _, m := range []any{&lessonScriptRow{}, &collectionScriptRow{}} {
		if err := tx.Where("script_id = ?", scriptID).Delete(m).Error; err != nil {
			return err
		}
	}
	if course == "" {
		return nil
	}
	key, err := nbLessonKey(tx, course, lesson)
	if err != nil {
		return err
	}
	role, err := nbRole(tx, course, lesson, mainPath)
	if err != nil {
		return err
	}
	return tx.Omit(clause.Associations).Create(&lessonScriptRow{ScriptID: scriptID, CourseID: course, LessonKey: key, Role: role}).Error
}

// ---- 版本與軌 ----

func nbNewVersion(tx *gorm.DB, scriptID, content, status, by string, base *string, at time.Time) (scriptVersionRow, error) {
	// 發布閘(scenerygate.go)
	if status == VersionPublished {
		if err := checkPublishedScenery(tx, content); err != nil {
			return scriptVersionRow{}, err
		}
	}
	var maxN int
	if err := tx.Model(&scriptVersionRow{}).Where("script_id = ?", scriptID).Select("COALESCE(MAX(number), 0)").Scan(&maxN).Error; err != nil {
		return scriptVersionRow{}, err
	}
	v := scriptVersionRow{
		ID: newVersionID(), ScriptID: scriptID, Number: maxN + 1, Content: content, Hash: contentHash(content),
		SentenceHashes: sentenceHashesJSON(scriptSentences(content)), Status: status, BaseVersionID: base, CreatedBy: by, CreatedAt: at,
	}
	if status == VersionPublished {
		t := at
		v.PublishedAt = &t
	} else {
		// 新版建立的草稿版本不需要補欄位(見 backfillScriptDraftFlags)
		v.FlagsBackfilled = true
	}
	return v, tx.Omit(clause.Associations).Create(&v).Error
}

func nbTrackRow(versionID, kind string, c nbTrackSpec) scriptTrackRow {
	t := scriptTrackRow{
		ID: newTrackID(), ScriptVersionID: versionID, Kind: kind, Lang: DefaultLang, Content: c.content,
		Hash: contentHash(c.content), SourceHash: setHash(trackSentences(kind, c.content)), LegacyPath: c.path,
	}
	if c.legacyID != "" {
		id := c.legacyID
		t.LegacyScriptID = &id
	}
	return t
}

// nbPublish 新增一個已發布版本(內容 content),指標前移,並把上一版的軌複製過去(舊版本的軌不動、只把 legacy_script_id 交給新版)。
// changeKind 這一種軌:ch 不是 nil 就換成 ch 的內容(沿用原本的 id),是 nil 就不複製(刪掉)。
func nbPublish(tx *gorm.DB, scriptID, content, changeKind string, ch *nbTrackSpec) error {
	var sc scriptRow
	if err := tx.First(&sc, "id = ?", scriptID).Error; err != nil {
		return err
	}
	var prev []scriptTrackRow
	if sc.PublishedVersionID != nil {
		if err := tx.Where("script_version_id = ?", *sc.PublishedVersionID).Order("kind").Find(&prev).Error; err != nil {
			return err
		}
	}
	v, err := nbNewVersion(tx, scriptID, content, VersionPublished, "", sc.PublishedVersionID, now())
	if err != nil {
		return err
	}
	// 草稿版本不是主腳本草稿(只送了旁白草稿)時,它的內容只是已發布內容的副本:跟著新的已發布內容走
	if sc.DraftVersionID != nil && content != "" {
		if err := tx.Model(&scriptVersionRow{}).Where("id = ? AND is_draft_main = ?", *sc.DraftVersionID, false).Updates(map[string]any{
			"content": content, "hash": contentHash(content), "sentence_hashes": sentenceHashesJSON(scriptSentences(content)),
		}).Error; err != nil {
			return err
		}
	}
	for _, t := range prev {
		if t.ReusesTrackID != nil {
			continue
		}
		legacy := t.LegacyScriptID
		if legacy != nil {
			if err := tx.Model(&scriptTrackRow{}).Where("id = ?", t.ID).Update("legacy_script_id", nil).Error; err != nil {
				return err
			}
		}
		var n scriptTrackRow
		if t.Kind == changeKind && t.Lang == DefaultLang {
			if ch == nil {
				continue
			}
			n = nbTrackRow(v.ID, t.Kind, *ch)
			if legacy != nil && ch.legacyID == "" {
				n.LegacyScriptID = legacy
			}
		} else {
			n = scriptTrackRow{ID: newTrackID(), ScriptVersionID: v.ID, Kind: t.Kind, Lang: t.Lang, Content: t.Content, Hash: t.Hash,
				SourceHash: t.SourceHash, LegacyScriptID: legacy, LegacyPath: t.LegacyPath}
		}
		if err := tx.Omit(clause.Associations).Create(&n).Error; err != nil {
			return err
		}
	}
	return tx.Model(&scriptRow{}).Where("id = ?", scriptID).Update("published_version_id", v.ID).Error
}

// nbIDTaken 回傳這個 id 是不是已被腳本或舊檔的 id 用掉
func nbIDTaken(tx *gorm.DB, id string) (bool, error) {
	var n int64
	if err := tx.Model(&scriptRow{}).Where("id = ?", id).Count(&n).Error; err != nil || n > 0 {
		return n > 0, err
	}
	err := tx.Model(&scriptTrackRow{}).Where("legacy_script_id = ?", id).Count(&n).Error
	return n > 0, err
}

// ---- 路徑解析 ----

type nbMain struct {
	sc     scriptRow
	source string
}

// nbMains 回傳這個主腳本路徑的所有腳本(別名 track_kind 空),已發布的在前、草稿專屬的在後
func nbMains(tx *gorm.DB, p string) ([]nbMain, error) {
	var as []scriptAliasRow
	if err := tx.Where("path = ? AND track_kind = ''", p).Find(&as).Error; err != nil || len(as) == 0 {
		return nil, err
	}
	ids := make([]string, len(as))
	src := map[string]string{}
	for i, a := range as {
		ids[i] = a.ScriptID
		src[a.ScriptID] = a.Source
	}
	var scs []scriptRow
	if err := tx.Where("id IN ?", ids).Find(&scs).Error; err != nil {
		return nil, err
	}
	out := make([]nbMain, len(scs))
	for i, s := range scs {
		out[i] = nbMain{s, src[s.ID]}
	}
	sort.Slice(out, func(i, j int) bool {
		if ri, rj := nbSourceRank(out[i].source), nbSourceRank(out[j].source); ri != rj {
			return ri < rj
		}
		return out[i].sc.ID < out[j].sc.ID
	})
	return out, nil
}

// ---- getFiles ----

func (nb scriptBackend) files(tx *gorm.DB, f fileFilter) ([]nbFile, error) {
	if f.Paths != nil && len(f.Paths) == 0 {
		return nil, nil
	}
	q := tx.Where("source <> ?", aliasDraft)
	if f.Path != "" {
		q = q.Where("path = ?", f.Path)
	}
	if f.Paths != nil {
		q = q.Where("path IN ?", f.Paths)
	}
	var aliases []scriptAliasRow
	if err := q.Find(&aliases).Error; err != nil || len(aliases) == 0 {
		return nil, err
	}
	seen := map[string]bool{}
	var ids []string
	hasMain, hasTrack := false, false
	for _, a := range aliases {
		if !seen[a.ScriptID] {
			seen[a.ScriptID] = true
			ids = append(ids, a.ScriptID)
		}
		if a.TrackKind == "" {
			hasMain = true
		} else {
			hasTrack = true
		}
	}
	wantOwner := !f.Light || f.CourseID != "" || f.Lesson != nil || f.Owned || f.Unowned
	wantContent := !f.Light
	scripts := map[string]scriptRow{}
	var vids []string
	err := nbEach(ids, func(c []string) error {
		var rows []scriptRow
		if err := tx.Select("id", "published_version_id").Where("id IN ?", c).Find(&rows).Error; err != nil {
			return err
		}
		for _, r := range rows {
			scripts[r.ID] = r
			if r.PublishedVersionID != nil {
				vids = append(vids, *r.PublishedVersionID)
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	contents := map[string]string{}
	tracks := map[[2]string]scriptTrackRow{}
	err = nbEach(vids, func(c []string) error {
		// 版本內容只有主腳本要;軌只有旁白、音軌檔要(單檔取用時各只多一個查詢)
		if hasMain && wantContent {
			var vs []scriptVersionRow
			if err := tx.Select("id", "content").Where("id IN ?", c).Find(&vs).Error; err != nil {
				return err
			}
			for _, v := range vs {
				contents[v.ID] = v.Content
			}
		}
		if hasTrack {
			var ts []scriptTrackRow
			qt := tx.Where("script_version_id IN ? AND lang = ?", c, DefaultLang)
			if !wantContent {
				qt = qt.Select("id", "script_version_id", "kind", "lang", "legacy_script_id", "reuses_track_id")
			}
			if err := qt.Find(&ts).Error; err != nil {
				return err
			}
			for _, t := range ts {
				tracks[[2]string{t.ScriptVersionID, t.Kind}] = t
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	var owners map[string]nbOwner
	var lids map[[2]string]string
	if wantOwner {
		if owners, err = nbOwners(tx, ids); err != nil {
			return nil, err
		}
		var want [][2]string
		for _, o := range owners {
			want = append(want, [2]string{o.course, o.key})
		}
		if lids, err = nbLessonIDsFor(tx, want); err != nil {
			return nil, err
		}
	}
	var out []nbFile
	for _, a := range aliases {
		sc, ok := scripts[a.ScriptID]
		if !ok || sc.PublishedVersionID == nil {
			continue
		}
		vid := *sc.PublishedVersionID
		r := nbFile{kind: a.TrackKind, script: sc.ID, fileRow: fileRow{Path: a.Path}}
		if a.TrackKind == "" {
			r.ScriptID, r.Content = sc.ID, contents[vid]
		} else {
			t, ok := tracks[[2]string{vid, a.TrackKind}]
			if !ok || t.ReusesTrackID != nil || t.LegacyScriptID == nil {
				continue
			}
			r.ScriptID, r.Content = *t.LegacyScriptID, t.Content
		}
		if o, ok := owners[sc.ID]; ok {
			r.CourseID, r.LessonID = o.course, nbLessonID(lids, o.course, o.key)
		}
		switch {
		case f.ScriptID != "" && r.ScriptID != f.ScriptID:
		case f.CourseID != "" && r.CourseID != f.CourseID:
		case f.Lesson != nil && r.LessonID != *f.Lesson:
		case f.Owned && r.CourseID == "":
		case f.Unowned && r.CourseID != "":
		default:
			out = append(out, r)
		}
	}
	sort.SliceStable(out, func(i, j int) bool {
		return out[i].Path < out[j].Path
	})
	return out, nil
}

func (nb scriptBackend) getFiles(tx *gorm.DB, f fileFilter) ([]fileRow, error) {
	fs, err := nb.files(tx, f)
	if err != nil {
		return nil, err
	}
	var out []fileRow
	for _, x := range fs {
		out = append(out, x.fileRow)
	}
	return out, nil
}

// ---- putFile ----

func (nb scriptBackend) putFile(tx *gorm.DB, f fileRow) (fileRow, error) {
	main, kind := splitCompanion(f.Path)
	var id string
	var err error
	if kind == "" {
		id, err = nb.putMain(tx, f, main)
	} else {
		id, err = nb.putCompanion(tx, f, main, kind)
	}
	if err != nil {
		return fileRow{}, err
	}
	got, err := nb.getFiles(tx, fileFilter{Path: f.Path, ScriptID: id})
	if err != nil || len(got) == 0 {
		return fileRow{}, err
	}
	return got[0], nil
}

func (nb scriptBackend) setMainContent(tx *gorm.DB, sc scriptRow, content string) error {
	var cur scriptVersionRow
	if err := tx.Select("id", "hash").First(&cur, "id = ?", *sc.PublishedVersionID).Error; err != nil {
		return err
	}
	if cur.Hash == contentHash(content) {
		return nil
	}
	return nbPublish(tx, sc.ID, content, "", nil)
}

func (nb scriptBackend) putMain(tx *gorm.DB, f fileRow, main string) (string, error) {
	mains, err := nbMains(tx, main)
	if err != nil {
		return "", err
	}
	for _, m := range mains {
		if m.source != aliasDraft && m.sc.PublishedVersionID != nil {
			return m.sc.ID, nb.setMainContent(tx, m.sc, f.Content)
		}
	}
	// 草稿專屬的腳本(只有草稿)第一次發布:原地把草稿版本升為已發布,script id、版本歷史、別名、課關聯都保留
	// (匯入帶了別的 script id 時不用,照備份的 id 另建)
	for _, m := range mains {
		if m.source == aliasDraft && m.sc.PublishedVersionID == nil && m.sc.DraftVersionID != nil && (f.ScriptID == "" || f.ScriptID == m.sc.ID) {
			return m.sc.ID, nb.promoteDraft(tx, m.sc, f, main)
		}
	}
	// 指到另一個路徑的檔:改掛到這裡並換內容
	if f.ScriptID != "" {
		var found []scriptRow
		if err := tx.Where("id = ?", f.ScriptID).Limit(1).Find(&found).Error; err != nil {
			return "", err
		}
		var al []scriptAliasRow
		if len(found) > 0 && found[0].PublishedVersionID != nil {
			if err := tx.Where("script_id = ? AND track_kind = ''", f.ScriptID).Limit(1).Find(&al).Error; err != nil {
				return "", err
			}
		}
		if len(al) > 0 {
			sc := found[0]
			if err := nb.setMainContent(tx, sc, f.Content); err != nil {
				return "", err
			}
			if al[0].Path != main {
				if err := tx.Model(&scriptAliasRow{}).Where("script_id = ? AND track_kind = '' AND path = ?", sc.ID, al[0].Path).Update("path", main).Error; err != nil {
					return "", err
				}
				for _, c := range companionExts {
					if err := tx.Model(&scriptAliasRow{}).Where("script_id = ? AND track_kind = ?", sc.ID, c.kind).Update("path", companionPath(main, c.kind)).Error; err != nil {
						return "", err
					}
				}
			}
			if err := tx.Model(&scriptAliasRow{}).Where("script_id = ?", sc.ID).Update("source", aliasPublished).Error; err != nil {
				return "", err
			}
			return sc.ID, nbSetOwner(tx, sc.ID, f.CourseID, f.LessonID, main)
		}
	}
	// 新增
	id := f.ScriptID
	if id != "" {
		if taken, err := nbIDTaken(tx, id); err != nil {
			return "", err
		} else if taken {
			id = ""
		}
	}
	if id == "" {
		id = newScriptID()
	}
	t := now()
	if err := tx.Omit(clause.Associations).Create(&scriptRow{ID: id, Kind: "stage", Title: path.Base(main), CreatedAt: t}).Error; err != nil {
		return "", err
	}
	v, err := nbNewVersion(tx, id, f.Content, VersionPublished, "", nil, t)
	if err != nil {
		return "", err
	}
	if err := tx.Model(&scriptRow{}).Where("id = ?", id).Update("published_version_id", v.ID).Error; err != nil {
		return "", err
	}
	if err := tx.Omit(clause.Associations).Create(&scriptAliasRow{Path: main, ScriptID: id, Source: aliasPublished}).Error; err != nil {
		return "", err
	}
	return id, nbSetOwner(tx, id, f.CourseID, f.LessonID, main)
}

// promoteDraft 把草稿專屬腳本的草稿版本原地升為已發布版本(內容換成 f.Content):草稿版本上的旁白、音軌草稿一起變成已發布的軌並補上別名,
// 草稿指定的課清掉,歸屬照 f(沒給就是未歸屬)。
func (nb scriptBackend) promoteDraft(tx *gorm.DB, sc scriptRow, f fileRow, main string) error {
	var dv scriptVersionRow
	if err := tx.First(&dv, "id = ?", *sc.DraftVersionID).Error; err != nil {
		return err
	}
	if err := checkPublishedScenery(tx, f.Content); err != nil {
		return err
	}
	if err := tx.Model(&scriptVersionRow{}).Where("id = ?", dv.ID).Updates(map[string]any{
		"content": f.Content, "hash": contentHash(f.Content), "sentence_hashes": sentenceHashesJSON(scriptSentences(f.Content)),
		"status": VersionPublished, "published_at": now(),
		"is_draft_main": false, "base_hash": "", "draft_course_id": "", "draft_lesson_key": "",
	}).Error; err != nil {
		return err
	}
	if err := tx.Model(&scriptRow{}).Where("id = ?", sc.ID).Updates(map[string]any{"published_version_id": dv.ID, "draft_version_id": nil}).Error; err != nil {
		return err
	}
	if err := tx.Model(&scriptAliasRow{}).Where("script_id = ?", sc.ID).Update("source", aliasPublished).Error; err != nil {
		return err
	}
	var ts []scriptTrackRow
	if err := tx.Where("script_version_id = ? AND reuses_track_id IS NULL", dv.ID).Find(&ts).Error; err != nil {
		return err
	}
	for _, t := range ts {
		if t.Lang != DefaultLang {
			continue
		}
		if t.LegacyScriptID == nil {
			id := newScriptID()
			if err := tx.Model(&scriptTrackRow{}).Where("id = ?", t.ID).Update("legacy_script_id", id).Error; err != nil {
				return err
			}
		}
		p := t.LegacyPath
		if p == "" {
			p = companionPath(main, t.Kind)
		}
		if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Omit(clause.Associations).
			Create(&scriptAliasRow{Path: p, ScriptID: sc.ID, TrackKind: t.Kind, Source: aliasPublished}).Error; err != nil {
			return err
		}
	}
	return nbSetOwner(tx, sc.ID, f.CourseID, f.LessonID, main)
}

func (nb scriptBackend) putCompanion(tx *gorm.DB, f fileRow, main, kind string) (string, error) {
	mains, err := nbMains(tx, main)
	if err != nil {
		return "", err
	}
	var pick *nbMain
	for i := range mains {
		if mains[i].sc.PublishedVersionID != nil && mains[i].source != aliasDraft {
			pick = &mains[i]
			break
		}
	}
	if pick == nil {
		// 主腳本還只有草稿(草稿專屬的腳本):旁白、音軌先存在草稿版本的軌上,主腳本發布時一起升為已發布;連草稿都沒有的孤兒旁白才拒絕
		for i := range mains {
			if mains[i].sc.PublishedVersionID == nil && mains[i].sc.DraftVersionID != nil {
				return mains[i].sc.ID, nb.putDraft(tx, scriptDraftRow{Path: f.Path, Content: f.Content, UpdatedAt: now()})
			}
		}
		return "", invalid("請先上傳主腳本 %s,再上傳 %s", main, f.Path)
	}
	sc := pick.sc
	var cur []scriptTrackRow
	if err := tx.Where("script_version_id = ? AND kind = ? AND lang = ?", *sc.PublishedVersionID, kind, DefaultLang).Limit(1).Find(&cur).Error; err != nil {
		return "", err
	}
	spec := nbTrackSpec{content: f.Content, path: f.Path}
	if len(cur) > 0 {
		t := cur[0]
		id := ""
		if t.LegacyScriptID != nil {
			id = *t.LegacyScriptID
		} else {
			id = newScriptID()
			if err := tx.Model(&scriptTrackRow{}).Where("id = ?", t.ID).Update("legacy_script_id", id).Error; err != nil {
				return "", err
			}
		}
		if t.Hash != contentHash(f.Content) {
			var v scriptVersionRow
			if err := tx.Select("id", "content").First(&v, "id = ?", *sc.PublishedVersionID).Error; err != nil {
				return "", err
			}
			spec.legacyID = id
			if err := nbPublish(tx, sc.ID, v.Content, kind, &spec); err != nil {
				return "", err
			}
		}
		return id, tx.Clauses(clause.OnConflict{DoNothing: true}).Omit(clause.Associations).
			Create(&scriptAliasRow{Path: f.Path, ScriptID: sc.ID, TrackKind: kind, Source: aliasPublished}).Error
	}
	// 最新版本還沒有這一種軌:直接加上
	id := f.ScriptID
	if id != "" {
		if taken, err := nbIDTaken(tx, id); err != nil {
			return "", err
		} else if taken {
			id = ""
		}
	}
	if id == "" {
		id = newScriptID()
	}
	spec.legacyID = id
	n := nbTrackRow(*sc.PublishedVersionID, kind, spec)
	if err := tx.Omit(clause.Associations).Create(&n).Error; err != nil {
		return "", err
	}
	return id, tx.Clauses(clause.OnConflict{DoNothing: true}).Omit(clause.Associations).
		Create(&scriptAliasRow{Path: f.Path, ScriptID: sc.ID, TrackKind: kind, Source: aliasPublished}).Error
}

// ---- setFileOwner、deleteFiles ----

func (nb scriptBackend) setFileOwner(tx *gorm.DB, p, courseID, lessonID string) error {
	main, _ := splitCompanion(p)
	mains, err := nbMains(tx, main)
	if err != nil {
		return err
	}
	for _, m := range mains {
		if m.source == aliasDraft || m.sc.PublishedVersionID == nil {
			continue
		}
		if courseID == "" && lessonID == "" {
			// 解除歸屬:腳本保留,只拿掉和課的關聯
			if err := nbSetOwner(tx, m.sc.ID, "", "", main); err != nil {
				return err
			}
			continue
		}
		key, err := nbLessonKey(tx, courseID, lessonID)
		if err != nil {
			return err
		}
		role, err := nbRole(tx, courseID, lessonID, main)
		if err != nil {
			return err
		}
		var owner []lessonScriptRow
		if err := tx.Where("script_id = ?", m.sc.ID).Order("id").Limit(1).Find(&owner).Error; err != nil {
			return err
		}
		if len(owner) == 0 {
			if err := tx.Omit(clause.Associations).Create(&lessonScriptRow{ScriptID: m.sc.ID, CourseID: courseID, LessonKey: key, Role: role}).Error; err != nil {
				return err
			}
			continue
		}
		if err := tx.Model(&lessonScriptRow{}).Where("id = ?", owner[0].ID).Updates(map[string]any{"course_id": courseID, "lesson_key": key, "role": role}).Error; err != nil {
			return err
		}
	}
	return nil
}

func (nb scriptBackend) deleteFiles(tx *gorm.DB, f fileFilter) (int, error) {
	files, err := nb.files(tx, f)
	if err != nil || len(files) == 0 {
		return 0, err
	}
	// 主腳本先刪(整支腳本連旁白、音軌),再處理旁白、音軌檔
	sort.SliceStable(files, func(i, j int) bool { return files[i].kind == "" && files[j].kind != "" })
	for _, r := range files {
		var found []scriptRow
		if err := tx.Where("id = ?", r.script).Limit(1).Find(&found).Error; err != nil {
			return 0, err
		}
		if len(found) == 0 || found[0].PublishedVersionID == nil {
			continue
		}
		sc := found[0]
		if r.kind == "" {
			if err := nbDeletePublished(tx, sc); err != nil {
				return 0, err
			}
			continue
		}
		var v scriptVersionRow
		if err := tx.Select("id", "content").First(&v, "id = ?", *sc.PublishedVersionID).Error; err != nil {
			return 0, err
		}
		if err := nbPublish(tx, sc.ID, v.Content, r.kind, nil); err != nil {
			return 0, err
		}
		if err := tx.Where("path = ? AND script_id = ? AND track_kind = ?", r.Path, sc.ID, r.kind).Delete(&scriptAliasRow{}).Error; err != nil {
			return 0, err
		}
	}
	return len(files), nil
}

// nbDeletePublished 刪掉腳本的已發布部分:有草稿版本時保留成草稿專屬的腳本,否則整支刪掉。
func nbDeletePublished(tx *gorm.DB, sc scriptRow) error {
	if sc.DraftVersionID == nil {
		return deleteScriptCascade(tx, sc.ID)
	}
	var pubIDs []string
	if err := tx.Model(&scriptVersionRow{}).Where("script_id = ? AND status = ?", sc.ID, VersionPublished).Pluck("id", &pubIDs).Error; err != nil {
		return err
	}
	if err := tx.Model(&scriptRow{}).Where("id = ?", sc.ID).Update("published_version_id", nil).Error; err != nil {
		return err
	}
	if len(pubIDs) > 0 {
		sub := `SELECT id FROM script_tracks WHERE script_version_id IN ?`
		if err := tx.Exec(`UPDATE script_tracks SET reuses_track_id = NULL WHERE reuses_track_id IN (`+sub+`)`, pubIDs).Error; err != nil {
			return err
		}
		if err := tx.Where("script_version_id IN ?", pubIDs).Delete(&scriptTrackRow{}).Error; err != nil {
			return err
		}
		if err := tx.Where("id IN ?", pubIDs).Delete(&scriptVersionRow{}).Error; err != nil {
			return err
		}
	}
	if err := tx.Where("script_id = ? AND track_kind <> ''", sc.ID).Delete(&scriptAliasRow{}).Error; err != nil {
		return err
	}
	// 沒有已發布版本之後,草稿版本就是腳本唯一的內容(算主腳本草稿)
	if err := tx.Model(&scriptVersionRow{}).Where("id = ?", *sc.DraftVersionID).Updates(map[string]any{"is_draft_main": true, "base_hash": ""}).Error; err != nil {
		return err
	}
	return tx.Model(&scriptAliasRow{}).Where("script_id = ?", sc.ID).Update("source", aliasDraft).Error
}

// ---- 草稿 ----

// nbDraftScript 回傳這個主腳本路徑「有草稿」的腳本(草稿專屬的優先,其次已發布的);沒有回 nil。
func nbDraftScript(tx *gorm.DB, main string) (*scriptRow, error) {
	mains, err := nbMains(tx, main)
	if err != nil {
		return nil, err
	}
	for _, only := range []bool{true, false} {
		for i := range mains {
			if mains[i].sc.DraftVersionID != nil && (mains[i].sc.PublishedVersionID == nil) == only {
				return &mains[i].sc, nil
			}
		}
	}
	return nil, nil
}

func (nb scriptBackend) getDrafts(tx *gorm.DB, paths []string) ([]scriptDraftRow, error) {
	if paths != nil && len(paths) == 0 {
		return nil, nil
	}
	var scs []scriptRow
	if err := tx.Where("draft_version_id IS NOT NULL").Find(&scs).Error; err != nil || len(scs) == 0 {
		return nil, err
	}
	// 草稿專屬的腳本優先(同路徑時它是草稿的主人),其次依 id
	sort.Slice(scs, func(i, j int) bool {
		if a, b := scs[i].PublishedVersionID == nil, scs[j].PublishedVersionID == nil; a != b {
			return a
		}
		return scs[i].ID < scs[j].ID
	})
	ids := make([]string, len(scs))
	var dvIDs []string
	for i, s := range scs {
		ids[i] = s.ID
		dvIDs = append(dvIDs, *s.DraftVersionID)
	}
	versions := map[string]scriptVersionRow{}
	tracks := map[string][]scriptTrackRow{}
	if err := nbEach(dvIDs, func(c []string) error {
		var vs []scriptVersionRow
		if err := tx.Where("id IN ?", c).Find(&vs).Error; err != nil {
			return err
		}
		for _, v := range vs {
			versions[v.ID] = v
		}
		var ts []scriptTrackRow
		if err := tx.Where("script_version_id IN ? AND lang = ?", c, DefaultLang).Order("kind").Find(&ts).Error; err != nil {
			return err
		}
		for _, t := range ts {
			if t.ReusesTrackID == nil {
				tracks[t.ScriptVersionID] = append(tracks[t.ScriptVersionID], t)
			}
		}
		return nil
	}); err != nil {
		return nil, err
	}
	mainPath := map[string]string{}
	if err := nbEach(ids, func(c []string) error {
		var as []scriptAliasRow
		if err := tx.Where("script_id IN ? AND track_kind = ''", c).Order("path").Find(&as).Error; err != nil {
			return err
		}
		for _, a := range as {
			if _, ok := mainPath[a.ScriptID]; !ok {
				mainPath[a.ScriptID] = a.Path
			}
		}
		return nil
	}); err != nil {
		return nil, err
	}
	owners, err := nbOwners(tx, ids)
	if err != nil {
		return nil, err
	}
	var wantKeys [][2]string
	for _, o := range owners {
		wantKeys = append(wantKeys, [2]string{o.course, o.key})
	}
	for _, v := range versions {
		wantKeys = append(wantKeys, [2]string{v.DraftCourseID, v.DraftLessonKey})
	}
	lids, err := nbLessonIDsFor(tx, wantKeys)
	if err != nil {
		return nil, err
	}
	want := map[string]bool{}
	for _, p := range paths {
		want[p] = true
	}
	got := map[string]scriptDraftRow{}
	add := func(r scriptDraftRow) {
		if paths != nil && !want[r.Path] {
			return
		}
		if _, ok := got[r.Path]; !ok {
			got[r.Path] = r
		}
	}
	for _, s := range scs {
		main, ok := mainPath[s.ID]
		v, vok := versions[*s.DraftVersionID]
		if !ok || !vok {
			continue
		}
		course, lesson := "", ""
		if o, ok := owners[s.ID]; ok {
			course, lesson = o.course, nbLessonID(lids, o.course, o.key)
		}
		if v.DraftCourseID != "" || v.DraftLessonKey != "" {
			course, lesson = v.DraftCourseID, nbLessonID(lids, v.DraftCourseID, v.DraftLessonKey)
		}
		if v.IsDraftMain {
			add(scriptDraftRow{ScriptID: s.ID, Title: s.Title, Path: main, CourseID: course, LessonID: lesson, Content: v.Content, BaseHash: v.BaseHash, UpdatedBy: v.CreatedBy, UpdatedAt: v.CreatedAt})
		}
		for _, t := range tracks[v.ID] {
			r := scriptDraftRow{ScriptID: s.ID, Title: s.Title, Path: companionPath(main, t.Kind), CourseID: course, LessonID: lesson, Content: t.Content, BaseHash: t.BaseHash, UpdatedBy: t.UpdatedBy}
			if t.UpdatedAt != nil {
				r.UpdatedAt = *t.UpdatedAt
			}
			add(r)
		}
	}
	out := make([]scriptDraftRow, 0, len(got))
	for _, r := range got {
		out = append(out, r)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Path < out[j].Path })
	return out, nil
}

func (nb scriptBackend) putDraft(tx *gorm.DB, d scriptDraftRow) error {
	main, kind := splitCompanion(d.Path)
	at := d.UpdatedAt
	if at.IsZero() {
		at = now()
	}
	// 草稿的主人:已經有草稿的腳本,否則這個路徑的已發布檔(課程的優先),否則新建草稿專屬的腳本
	sc, err := nbDraftScript(tx, main)
	if err != nil {
		return err
	}
	if sc == nil {
		mains, err := nbMains(tx, main)
		if err != nil {
			return err
		}
		for i := range mains {
			if sc == nil && mains[i].sc.PublishedVersionID != nil {
				sc = &mains[i].sc
			}
		}
		if sc == nil && len(mains) > 0 {
			sc = &mains[0].sc
		}
	}
	if sc == nil {
		id := newScriptID()
		row := scriptRow{ID: id, Kind: "stage", Title: path.Base(main), CreatedAt: now()}
		if err := tx.Omit(clause.Associations).Create(&row).Error; err != nil {
			return err
		}
		if err := tx.Omit(clause.Associations).Create(&scriptAliasRow{Path: main, ScriptID: id, Source: aliasDraft}).Error; err != nil {
			return err
		}
		if err := nbSetOwner(tx, id, d.CourseID, d.LessonID, main); err != nil {
			return err
		}
		sc = &row
	} else if sc.PublishedVersionID == nil && kind == "" {
		// 草稿專屬的腳本:草稿指定的課就是它的歸屬(整份取代)
		if err := nbSetOwner(tx, sc.ID, d.CourseID, d.LessonID, main); err != nil {
			return err
		}
	}
	pubContent := ""
	if sc.PublishedVersionID != nil {
		var pv scriptVersionRow
		if err := tx.Select("id", "content").First(&pv, "id = ?", *sc.PublishedVersionID).Error; err != nil {
			return err
		}
		pubContent = pv.Content
	}
	var dv scriptVersionRow
	if sc.DraftVersionID != nil {
		if err := tx.First(&dv, "id = ?", *sc.DraftVersionID).Error; err != nil {
			return err
		}
	} else {
		dv, err = nbNewVersion(tx, sc.ID, pubContent, VersionDraft, d.UpdatedBy, sc.PublishedVersionID, at)
		if err != nil {
			return err
		}
		if err := tx.Model(&scriptRow{}).Where("id = ?", sc.ID).Update("draft_version_id", dv.ID).Error; err != nil {
			return err
		}
	}
	// 草稿指定的課:存在草稿版本上,getDrafts 優先回傳(沒指定才用擁有者)
	if kind == "" || d.CourseID != "" {
		key, err := nbLessonKey(tx, d.CourseID, d.LessonID)
		if err != nil {
			return err
		}
		if d.CourseID == "" {
			key = ""
		}
		if err := tx.Model(&scriptVersionRow{}).Where("id = ?", dv.ID).Updates(map[string]any{"draft_course_id": d.CourseID, "draft_lesson_key": key}).Error; err != nil {
			return err
		}
	}
	if kind == "" {
		return tx.Model(&scriptVersionRow{}).Where("id = ?", dv.ID).Updates(map[string]any{
			"content": d.Content, "hash": contentHash(d.Content), "sentence_hashes": sentenceHashesJSON(scriptSentences(d.Content)),
			"is_draft_main": true, "base_hash": d.BaseHash, "created_by": d.UpdatedBy, "created_at": at,
		}).Error
	}
	var cur []scriptTrackRow
	if err := tx.Where("script_version_id = ? AND kind = ? AND lang = ?", dv.ID, kind, DefaultLang).Limit(1).Find(&cur).Error; err != nil {
		return err
	}
	if len(cur) > 0 {
		return tx.Model(&scriptTrackRow{}).Where("id = ?", cur[0].ID).Updates(map[string]any{
			"content": d.Content, "hash": contentHash(d.Content), "source_hash": setHash(trackSentences(kind, d.Content)),
			"legacy_path": d.Path, "reuses_track_id": nil, "base_hash": d.BaseHash, "updated_by": d.UpdatedBy, "updated_at": at,
		}).Error
	}
	t := nbTrackRow(dv.ID, kind, nbTrackSpec{content: d.Content, path: d.Path})
	t.BaseHash, t.UpdatedBy, t.UpdatedAt = d.BaseHash, d.UpdatedBy, &at
	return tx.Omit(clause.Associations).Create(&t).Error
}

func (nb scriptBackend) deleteDrafts(tx *gorm.DB, paths []string) (int, error) {
	if paths != nil && len(paths) == 0 {
		return 0, nil
	}
	if paths == nil {
		rows, err := nb.getDrafts(tx, nil)
		if err != nil {
			return 0, err
		}
		for _, r := range rows {
			paths = append(paths, r.Path)
		}
	}
	n := 0
	for _, p := range paths {
		ok, err := nb.deleteDraft(tx, p)
		if err != nil {
			return 0, err
		}
		if ok {
			n++
		}
	}
	return n, nil
}

// deleteDraft 刪一個路徑的草稿;草稿版本沒有東西了就整個拿掉,草稿專屬的腳本連同別名、歸屬一起刪。
func (nb scriptBackend) deleteDraft(tx *gorm.DB, p string) (bool, error) {
	main, kind := splitCompanion(p)
	sc, err := nbDraftScript(tx, main)
	if err != nil || sc == nil {
		return false, err
	}
	var dv scriptVersionRow
	if err := tx.First(&dv, "id = ?", *sc.DraftVersionID).Error; err != nil {
		return false, err
	}
	isMain := dv.IsDraftMain
	if kind == "" {
		if !dv.IsDraftMain {
			return false, nil
		}
		isMain = false
		pubContent := ""
		if sc.PublishedVersionID != nil {
			var pv scriptVersionRow
			if err := tx.Select("id", "content").First(&pv, "id = ?", *sc.PublishedVersionID).Error; err != nil {
				return false, err
			}
			pubContent = pv.Content
		}
		if err := tx.Model(&scriptVersionRow{}).Where("id = ?", dv.ID).Updates(map[string]any{
			"content": pubContent, "hash": contentHash(pubContent), "sentence_hashes": sentenceHashesJSON(scriptSentences(pubContent)),
			"is_draft_main": false, "base_hash": "", "draft_course_id": "", "draft_lesson_key": "",
		}).Error; err != nil {
			return false, err
		}
	} else {
		res := tx.Where("script_version_id = ? AND kind = ? AND lang = ?", dv.ID, kind, DefaultLang).Delete(&scriptTrackRow{})
		if res.Error != nil {
			return false, res.Error
		}
		if res.RowsAffected == 0 {
			return false, nil
		}
	}
	// 剩下的草稿旁白、音軌(沿用已發布版軌的不算,那不是草稿內容)
	var left int64
	if err := tx.Model(&scriptTrackRow{}).Where("script_version_id = ? AND reuses_track_id IS NULL", dv.ID).Count(&left).Error; err != nil {
		return false, err
	}
	if isMain || left > 0 {
		return true, nil
	}
	if err := tx.Model(&scriptRow{}).Where("id = ?", sc.ID).Update("draft_version_id", nil).Error; err != nil {
		return false, err
	}
	// 沿用其他軌的列(內容是空的)跟著草稿版本一起拿掉
	if err := tx.Where("script_version_id = ?", dv.ID).Delete(&scriptTrackRow{}).Error; err != nil {
		return false, err
	}
	if err := tx.Where("id = ?", dv.ID).Delete(&scriptVersionRow{}).Error; err != nil {
		return false, err
	}
	if sc.PublishedVersionID == nil {
		return true, deleteScriptCascade(tx, sc.ID)
	}
	return true, nil
}

// retargetLesson:檔與草稿掛的是 lesson_key,課號改名不用動;只有 lessons 表查不到、暫存成 "?課號" 的要跟著改(歸屬與草稿指定的課都是)。
func (nb scriptBackend) retargetLesson(tx *gorm.DB, courseID, oldLesson, newLesson string) error {
	key, err := nbLessonKey(tx, courseID, newLesson)
	if err != nil {
		return err
	}
	if err := tx.Model(&scriptVersionRow{}).Where("draft_course_id = ? AND draft_lesson_key = ?", courseID, nbUnknownPrefix+oldLesson).Update("draft_lesson_key", key).Error; err != nil {
		return err
	}
	return tx.Model(&lessonScriptRow{}).Where("course_id = ? AND lesson_key = ?", courseID, nbUnknownPrefix+oldLesson).Update("lesson_key", key).Error
}

// dropLessonTargets 在一課被刪掉時清掉草稿指定的目標(草稿版本的 draft_course_id、draft_lesson_key),
// 以及只有草稿的腳本掛在這一課的歸屬(已發布的檔另外由 setFileOwner 解除);草稿本身保留。
func (nb scriptBackend) dropLessonTargets(tx *gorm.DB, courseID, lessonID, lessonKey string) error {
	keys := []string{nbUnknownPrefix + lessonID}
	if lessonKey != "" {
		keys = append(keys, lessonKey)
	}
	if err := tx.Model(&scriptVersionRow{}).Where("draft_course_id = ? AND draft_lesson_key IN ?", courseID, keys).
		Updates(map[string]any{"draft_course_id": "", "draft_lesson_key": ""}).Error; err != nil {
		return err
	}
	return tx.Where("course_id = ? AND lesson_key IN ? AND script_id IN (SELECT id FROM scripts WHERE published_version_id IS NULL)", courseID, keys).
		Delete(&lessonScriptRow{}).Error
}

func (nb scriptBackend) clearAll(tx *gorm.DB) error { return clearScriptTables(tx) }

// sortMainFirst 把主腳本排在旁白、音軌檔前面(穩定排序,其餘順序不變):
// 旁白、音軌綁在主腳本的已發布版本上,一次寫入多個檔時主腳本要先寫。
func sortMainFirst(rows []fileRow) {
	sort.SliceStable(rows, func(i, j int) bool {
		_, ki := splitCompanion(rows[i].Path)
		_, kj := splitCompanion(rows[j].Path)
		return ki == "" && kj != ""
	})
}

// putFileBatch 是批次寫入(匯入、種子、備份還原)用的 putFile:旁白、音軌檔的主腳本不在時(不允許孤兒旁白)略過、記 log 並把路徑加進 skipped
// (呼叫端要回報給使用者,不默默略過),不讓整批失敗;其他錯誤照常回傳。
func putFileBatch(tx *gorm.DB, f fileRow, skipped *[]string) error {
	_, err := sb.putFile(tx, f)
	if err != nil && errors.Is(err, ErrInvalidCourseData) {
		if _, kind := splitCompanion(f.Path); kind != "" {
			log.Printf("略過沒有主腳本的旁白/音軌檔 %s:%v", f.Path, err)
			if skipped != nil {
				*skipped = append(*skipped, f.Path)
			}
			return nil
		}
	}
	return err
}

// sb 是腳本檔的儲存層(無狀態,整個行程共用)。
var sb = scriptBackend{}
