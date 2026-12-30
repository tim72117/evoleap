package store

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/tim72117/evoleap/internal/scriptcheck/scenespec"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// 場景組:scenery_sets 一組一列;scenery_set_versions 是只增不改的版本,腳本用 "id@版本" 引用。
// 內建的四組 id 就是名字、沒有擁有者、official;內容以 web/src/anim/data/sets 為種子(scenespec 內嵌),只能由種子改。
// 寫入在 scenerywrite.go。
//
// 刪除使用者:目前沒有刪帳號的功能。之後要做時,他的 private 場景組可以一起刪(發布的課程腳本只能引用 official,
// 見 scenerygate.go,所以不會弄壞公開內容;只有他自己的影片專案會找不到);official 的要保留(owner_id 清空或轉給別的管理員)。

const (
	ScenerySetPrivate  = "private"
	ScenerySetOfficial = "official"
	// ScenerySetSchemaVersion 是 content 的格式版本(同前端 SET_SCHEMA_VERSION)
	ScenerySetSchemaVersion = 1
)

type scenerySetRow struct {
	ID            string `gorm:"primaryKey;size:64"`
	OwnerID       string `gorm:"size:32;not null;default:'';index"` // 內建的是空字串
	Title         string `gorm:"size:100;not null"`
	Description   string `gorm:"size:500;not null;default:''"`
	Visibility    string `gorm:"size:16;not null"`
	LatestVersion int    `gorm:"not null"`
	ArchivedAt    *time.Time
	CreatedAt     time.Time
	UpdatedAt     time.Time
}

func (scenerySetRow) TableName() string { return "scenery_sets" }

type scenerySetVersionRow struct {
	SetID     string `gorm:"primaryKey;size:64"`
	Version   int    `gorm:"primaryKey;autoIncrement:false"`
	Content   string `gorm:"type:text;not null"`
	Hash      string `gorm:"size:64;not null"`
	CreatedBy string `gorm:"size:32;not null;default:''"`
	CreatedAt time.Time
}

func (scenerySetVersionRow) TableName() string { return "scenery_set_versions" }

// ScenerySet 是清單上的一組(不帶內容)。
type ScenerySet struct {
	ID            string `json:"id"`
	Title         string `json:"title"`
	Description   string `json:"description"`
	Visibility    string `json:"visibility"`
	LatestVersion int    `json:"latestVersion"`
	// Mine:查詢的人自己建的
	Mine bool `json:"mine"`
}

// ScenerySetVersion 是一個版本的內容。
type ScenerySetVersion struct {
	ID         string          `json:"id"`
	Version    int             `json:"version"`
	Hash       string          `json:"hash"`
	Content    json.RawMessage `json:"content"`
	Visibility string          `json:"visibility"`
}

var builtinSceneryTitles = map[string]string{"park": "公園", "classroom": "教室", "bobo-park": "波波公園", "bobo-home": "波波餐桌"}

// scenerySetContent 把一份 SetDef 整理成要存的 content:加上 schemaVersion、鍵排序(不轉義 <>&,不然 svg 會膨脹),回傳內容與雜湊。
// 這裡只整理格式,內容合不合規則由 checkScenerySet 驗。
func scenerySetContent(raw []byte) (string, string, error) {
	var m map[string]any
	d := json.NewDecoder(bytes.NewReader(raw))
	d.UseNumber()
	if err := d.Decode(&m); err != nil {
		return "", "", err
	}
	if m == nil {
		return "", "", errors.New("場景組要是 JSON 物件")
	}
	if _, has := m["schemaVersion"]; !has {
		m["schemaVersion"] = ScenerySetSchemaVersion
	}
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(m); err != nil {
		return "", "", err
	}
	out := bytes.TrimSuffix(buf.Bytes(), []byte("\n"))
	sum := sha256.Sum256(out)
	return string(out), hex.EncodeToString(sum[:]), nil
}

// seedScenerySets 啟動時把內建場景組補進資料庫。可重複執行、多個實例同時啟動也安全。
func seedScenerySets(db *gorm.DB) error {
	for _, name := range scenespec.SetNames() {
		raw, err := scenespec.Seed(name)
		if err != nil {
			return fmt.Errorf("%s: %w", name, err)
		}
		if err := seedScenerySet(db, name, raw); err != nil {
			return fmt.Errorf("%s: %w", name, err)
		}
	}
	return nil
}

// seedScenerySet:沒有這組就建第 1 版;內容和任何一版都不同就加一版(已有的版本永遠不改,裸名固定指第 1 版)。
// 比對所有版本而不是只比最新版:新舊兩版伺服器輪流啟動才不會一直加版本。
func seedScenerySet(db *gorm.DB, id string, raw []byte) error {
	content, hash, err := scenerySetContent(raw)
	if err != nil {
		return err
	}
	return db.Transaction(func(tx *gorm.DB) error {
		set := scenerySetRow{ID: id, Title: builtinSceneryTitles[id], Visibility: ScenerySetOfficial}
		if set.Title == "" {
			set.Title = id
		}
		if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&set).Error; err != nil {
			return err
		}
		var same int64
		if err := tx.Model(&scenerySetVersionRow{}).Where("set_id = ? AND hash = ?", id, hash).Count(&same).Error; err != nil || same > 0 {
			return err
		}
		var latest int
		if err := tx.Model(&scenerySetVersionRow{}).Where("set_id = ?", id).Select("COALESCE(MAX(version), 0)").Scan(&latest).Error; err != nil {
			return err
		}
		res := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&scenerySetVersionRow{SetID: id, Version: latest + 1, Content: content, Hash: hash})
		if res.Error != nil || res.RowsAffected == 0 {
			return res.Error
		}
		return tx.Model(&scenerySetRow{}).Where("id = ?", id).Update("latest_version", latest+1).Error
	})
}

// sceneryReadable:official 誰都能讀,private 只有擁有者。viewerID 是空字串代表訪客。
// 之後「發布的課程腳本只能引用 official」的檢查用 viewerID = "" 查就是同一條規則。
func sceneryReadable(tx *gorm.DB, viewerID string) *gorm.DB {
	if viewerID == "" {
		return tx.Where("visibility = ?", ScenerySetOfficial)
	}
	return tx.Where("visibility = ? OR owner_id = ?", ScenerySetOfficial, viewerID)
}

// ScenerySets 列出 viewerID 看得到、沒封存的場景組。
func (s *Store) ScenerySets(ctx context.Context, viewerID string) ([]ScenerySet, error) {
	var rows []scenerySetRow
	if err := sceneryReadable(s.db.WithContext(ctx), viewerID).Where("archived_at IS NULL").Order("id").Find(&rows).Error; err != nil {
		return nil, err
	}
	out := make([]ScenerySet, len(rows))
	for i, r := range rows {
		out[i] = ScenerySet{ID: r.ID, Title: r.Title, Description: r.Description, Visibility: r.Visibility, LatestVersion: r.LatestVersion, Mine: viewerID != "" && r.OwnerID == viewerID}
	}
	return out, nil
}

// ScenerySetVersionOf 讀一個版本;沒有或看不到都是 ErrNotFound。封存的仍讀得到(已經引用它的腳本要能播)。
func (s *Store) ScenerySetVersionOf(ctx context.Context, id string, version int, viewerID string) (ScenerySetVersion, error) {
	db := s.db.WithContext(ctx)
	var set scenerySetRow
	if err := sceneryReadable(db, viewerID).Where("id = ?", id).Take(&set).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			err = ErrNotFound
		}
		return ScenerySetVersion{}, err
	}
	var v scenerySetVersionRow
	if err := db.Where("set_id = ? AND version = ?", id, version).Take(&v).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			err = ErrNotFound
		}
		return ScenerySetVersion{}, err
	}
	return ScenerySetVersion{ID: id, Version: v.Version, Hash: v.Hash, Content: json.RawMessage(v.Content), Visibility: set.Visibility}, nil
}
