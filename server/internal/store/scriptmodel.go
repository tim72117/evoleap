package store

import (
	"time"

	"gorm.io/gorm"
)

// 腳本 ID 化的新資料表(DOC-37 階段 1 步驟 1,設計見 omixor DOC-38)。
// 步驟 1 只有「遷移指令寫、對帳指令讀」:lesson_files、studio_files、script_drafts 仍是唯一的讀寫來源,
// 舊的寫入與讀取行為完全不變;新表只由 MigrateScripts(scriptproject.go,evoleap script migrate)寫入。
// 這幾張表之間有外鍵(一律 RESTRICT),但不對舊表(courses、lessons…)建外鍵。
// 回退:evoleap script model-reset 清空新表;最後手段 DROP TABLE script_aliases, collection_scripts, collections, lesson_scripts, script_tracks, script_versions, scripts。

// 版本狀態
const (
	VersionDraft     = "draft"
	VersionPublished = "published"
)

// 旁白與音軌的種類、預設語言
const (
	TrackVoice  = "voice"
	TrackMix    = "mix"
	DefaultLang = "zh-Hant"
)

// 腳本在課裡的角色
const (
	RoleMain  = "main"  // 課的主腳本(lessons.script)
	RoleIntro = "intro" // 課程簡介影片(lesson_key 是空的)
	RoleExtra = "extra" // 掛在這一課底下、但不是主腳本(子腳本、開場、試做)
)

// StudioCollectionID 是預設的「研發基地」分組:所有不屬於任何一課的腳本。
const StudioCollectionID = "studio"

// maxDraftVersions 是每個腳本最多保留幾個草稿版本(含目前的草稿)
const maxDraftVersions = 5

// scriptRow 是一支腳本:不可變的唯一 id(沿用舊檔的 script_id),內容在 script_versions。
type scriptRow struct {
	ID    string `gorm:"primaryKey;size:16"`
	Kind  string `gorm:"size:16;not null;default:stage"`
	Title string `gorm:"size:200;not null;default:''"`
	// Slug 選填、唯一、可改名;階段 1 不填(NULL)
	Slug *string `gorm:"size:200;uniqueIndex:idx_scripts_slug"`
	// 兩個指標指向 script_versions,不建外鍵(和 script_versions.script_id 循環),由對帳檢查
	PublishedVersionID *string `gorm:"size:32"`
	DraftVersionID     *string `gorm:"size:32"`
	ArchivedAt         *time.Time
	CreatedAt          time.Time `gorm:"not null"`
}

func (scriptRow) TableName() string { return "scripts" }

// scriptVersionRow 是腳本的一個版本;已發布版本只增不改。
type scriptVersionRow struct {
	ID       string    `gorm:"primaryKey;size:32"`
	ScriptID string    `gorm:"size:16;not null;uniqueIndex:idx_script_versions_number"`
	Script   scriptRow `gorm:"foreignKey:ScriptID;references:ID;constraint:OnDelete:RESTRICT"`
	Number   int       `gorm:"not null;uniqueIndex:idx_script_versions_number"`
	Content  string    `gorm:"type:text;not null"`
	// Hash 是內容的 SHA-256(同 contentHash)
	Hash string `gorm:"size:64;not null;index:idx_script_versions_hash"`
	// SentenceHashes 是旁白句子各自雜湊(前 12 碼)排序後的 JSON 陣列,見 scriptSentences
	SentenceHashes string    `gorm:"type:text;not null"`
	Status         string    `gorm:"size:16;not null"`
	BaseVersionID  *string   `gorm:"size:32"`
	CreatedBy      string    `gorm:"size:255;not null;default:''"`
	CreatedAt      time.Time `gorm:"not null"`
	PublishedAt    *time.Time
}

func (scriptVersionRow) TableName() string { return "script_versions" }

// scriptTrackRow 是綁在某個腳本版本上的旁白清單(voice)或章節音軌清單(mix)。
type scriptTrackRow struct {
	ID              string           `gorm:"primaryKey;size:32"`
	ScriptVersionID string           `gorm:"size:32;not null;uniqueIndex:idx_script_tracks_unique"`
	Version         scriptVersionRow `gorm:"foreignKey:ScriptVersionID;references:ID;constraint:OnDelete:RESTRICT"`
	Kind            string           `gorm:"size:8;not null;uniqueIndex:idx_script_tracks_unique"`
	Lang            string           `gorm:"size:16;not null;uniqueIndex:idx_script_tracks_unique"`
	Content         string           `gorm:"type:text;not null"`
	Hash            string           `gorm:"size:64;not null"`
	// SourceHash 是錄製時腳本句子集合的雜湊;和版本現在的句子集合不同就是「旁白過期」
	SourceHash string `gorm:"size:64;not null"`
	// LegacyScriptID 是舊檔(X.voice.json)自己的 script_id,保留不作廢
	LegacyScriptID *string `gorm:"size:16;uniqueIndex:idx_script_tracks_legacy"`
	LegacyPath     string  `gorm:"size:200;not null;default:''"`
	// ReusesTrackID:草稿版沒有自己的旁白檔時,沿用已發布版的(內容留空)
	ReusesTrackID *string         `gorm:"size:32"`
	Reuses        *scriptTrackRow `gorm:"foreignKey:ReusesTrackID;references:ID;constraint:OnDelete:RESTRICT"`
}

func (scriptTrackRow) TableName() string { return "script_tracks" }

// lessonScriptRow 是課與腳本的關聯。用 lesson_key(課號會改、key 不變);LessonKey 空的是課程層級(簡介影片)。
// 不對 lessons 建外鍵(階段 4 再補)。
type lessonScriptRow struct {
	ID        uint      `gorm:"primaryKey;autoIncrement"`
	ScriptID  string    `gorm:"size:16;not null;uniqueIndex:idx_lesson_scripts_unique"`
	Script    scriptRow `gorm:"foreignKey:ScriptID;references:ID;constraint:OnDelete:RESTRICT"`
	CourseID  string    `gorm:"size:64;not null;uniqueIndex:idx_lesson_scripts_unique"`
	LessonKey string    `gorm:"size:16;not null;default:'';uniqueIndex:idx_lesson_scripts_unique"`
	Role      string    `gorm:"size:16;not null;uniqueIndex:idx_lesson_scripts_unique"`
	Position  int       `gorm:"not null;default:0"`
}

func (lessonScriptRow) TableName() string { return "lesson_scripts" }

// collectionRow 是不屬於任何一課的素材分組。
type collectionRow struct {
	ID          string    `gorm:"primaryKey;size:32"`
	Name        string    `gorm:"size:100;not null;uniqueIndex:idx_collections_name"`
	Description string    `gorm:"size:500;not null;default:''"`
	CreatedAt   time.Time `gorm:"not null"`
}

func (collectionRow) TableName() string { return "collections" }

type collectionScriptRow struct {
	CollectionID string        `gorm:"primaryKey;size:32"`
	Collection   collectionRow `gorm:"foreignKey:CollectionID;references:ID;constraint:OnDelete:RESTRICT"`
	ScriptID     string        `gorm:"primaryKey;size:16"`
	Script       scriptRow     `gorm:"foreignKey:ScriptID;references:ID;constraint:OnDelete:RESTRICT"`
	Position     int           `gorm:"not null;default:0"`
}

func (collectionScriptRow) TableName() string { return "collection_scripts" }

// scriptAliasRow 讓舊路徑解析得到腳本:TrackKind 空的是主腳本的路徑,voice/mix 是旁白、音軌的路徑。
type scriptAliasRow struct {
	Path      string    `gorm:"primaryKey;size:200"`
	ScriptID  string    `gorm:"primaryKey;size:16"`
	Script    scriptRow `gorm:"foreignKey:ScriptID;references:ID;constraint:OnDelete:RESTRICT"`
	TrackKind string    `gorm:"primaryKey;size:8;default:''"`
	// Source 是這個路徑現在在舊表的哪裡:lesson、studio、draft
	Source string `gorm:"size:8;not null"`
}

func (scriptAliasRow) TableName() string { return "script_aliases" }

// scriptModels 依外鍵順序列出(被指的在前),AutoMigrate 與清除都用。
func scriptModels() []any {
	return []any{&scriptRow{}, &scriptVersionRow{}, &scriptTrackRow{}, &lessonScriptRow{}, &collectionRow{}, &collectionScriptRow{}, &scriptAliasRow{}}
}

// clearScriptTables 清空新表(外鍵順序反過來刪);db pull 全換、測試用。
func clearScriptTables(tx *gorm.DB) error {
	models := scriptModels()
	for i := len(models) - 1; i >= 0; i-- {
		if m, ok := models[i].(*scriptTrackRow); ok {
			// 自己指自己:先清掉沿用的指標
			if err := tx.Model(m).Where("1 = 1").Update("reuses_track_id", nil).Error; err != nil {
				return err
			}
		}
		if err := tx.Where("1 = 1").Delete(models[i]).Error; err != nil {
			return err
		}
	}
	return nil
}
