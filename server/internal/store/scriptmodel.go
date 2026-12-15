package store

import (
	"time"

	"gorm.io/gorm"
)

// 腳本資料表(DOC-37、DOC-38):scripts 一支腳本、script_versions 版本(已發布不可變)、script_tracks 旁白與音軌、
// lesson_scripts 腳本掛在哪一課(沒有關聯的是未歸屬腳本)、collections 與 collection_scripts 素材分組、script_aliases 路徑對應。
// 腳本檔與草稿的讀寫一律走這幾張表(見 scriptbackend.go)。表之間有外鍵(一律 RESTRICT),但不對 courses、lessons 建外鍵。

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
	// IsDraftMain:草稿版本的主腳本內容是不是真的有送草稿(只送旁白草稿時,草稿版本的內容只是已發布內容的副本,不算主腳本草稿)
	IsDraftMain bool `gorm:"not null;default:false"`
	// BaseHash:主腳本草稿建立時已發布內容的 SHA-256(空字串是當時還沒有已發布版本,"stale" 是從別處匯入時已經過時)
	BaseHash string `gorm:"size:64;not null;default:''"`
	// DraftCourseID、DraftLessonKey:草稿指定的掛載目標(PutScriptDraft 帶的課);空的就用擁有者(getDrafts 優先回傳這裡)
	DraftCourseID  string `gorm:"size:64;not null;default:''"`
	DraftLessonKey string `gorm:"size:64;not null;default:''"`
	// FlagsBackfilled:舊版(只寫投影、不認得上面幾個草稿欄位)寫出的草稿版本,啟動時補一次(backfillScriptDraftFlags);
	// 新版建立的草稿版本一律是 true,所以補欄位只會處理一次、不會動到新版的草稿
	FlagsBackfilled bool `gorm:"not null;default:false"`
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
	// LegacyScriptID 是旁白、音軌檔(X.voice.json)自己的 script id,對外的 script id 就是它
	LegacyScriptID *string `gorm:"size:16;uniqueIndex:idx_script_tracks_legacy"`
	LegacyPath     string  `gorm:"size:200;not null;default:''"`
	// ReusesTrackID:草稿版沒有自己的旁白檔時,沿用已發布版的(內容留空)
	ReusesTrackID *string         `gorm:"size:32"`
	Reuses        *scriptTrackRow `gorm:"foreignKey:ReusesTrackID;references:ID;constraint:OnDelete:RESTRICT"`
	// 草稿版本的軌:這份旁白/音軌草稿建立時已發布內容的 SHA-256(同 script_versions.base_hash)與誰、何時改的
	BaseHash  string `gorm:"size:64;not null;default:''"`
	UpdatedBy string `gorm:"size:255;not null;default:''"`
	UpdatedAt *time.Time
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
	// Source 是已發布的檔("lesson",其他值一律視同已發布)或草稿專屬的腳本("draft")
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
