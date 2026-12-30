package store

// 場景組的寫入:建立、改版(整份或依圖層/景物 id 局部改)、改名稱與能見度、封存。
// 權限:會員可以建 private(有配額:組數、版數,以及私人組全部版本的內容總位元組);建立與改版 official 只有管理員;內建的四組只由種子改。
// private 只有擁有者看得到(管理員也看不到別人的);official 不能改回 private(已發布的課程可能引用)。

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/tim72117/evoleap/internal/scriptcheck"
	"github.com/tim72117/evoleap/internal/scriptcheck/scenespec"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var (
	// ErrInvalidScenery 是內容或參數不合規則(400),訊息寫明原因。
	ErrInvalidScenery = errors.New("場景組不合規則")
	// ErrSceneryForbidden 是看得到但沒有權限改(403)。
	ErrSceneryForbidden = errors.New("沒有權限改這個場景組")
	// ErrSceneryConflict 是 baseVersion 和目前最新版對不上(409)。
	ErrSceneryConflict = errors.New("場景組已被更新,版本對不上")
	// ErrSceneryQuota 是超過配額(409)。
	ErrSceneryQuota = errors.New("超過場景組配額")
)

func badScenery(format string, a ...any) error {
	return fmt.Errorf("%w:"+format, append([]any{ErrInvalidScenery}, a...)...)
}

// SceneryActor 是做寫入的人。
type SceneryActor struct {
	ID    string
	Admin bool
}

// SceneryNew 是建立一組的內容;Visibility 空字串是 private。
type SceneryNew struct {
	Title       string
	Description string
	Visibility  string
	Content     []byte
}

// SceneryMeta 是改名稱、說明、能見度、封存;nil 的不動。
type SceneryMeta struct {
	Title       *string
	Description *string
	Visibility  *string
	Archived    *bool
}

// checkScenerySet 整理並驗證一份內容(所有寫入都經過這裡),回傳要存的字串與雜湊。
func checkScenerySet(raw []byte) (string, string, error) {
	// 先擋大小,免得整理一份超大的輸入
	if len(raw) > 2*scenespec.Data.Limits.SetBytes {
		return "", "", badScenery("場景組超過 %d KB", scenespec.Data.Limits.SetBytes/1024)
	}
	content, hash, err := scenerySetContent(raw)
	if err != nil {
		return "", "", badScenery("%v", err)
	}
	if problems := scriptcheck.CheckSetDef([]byte(content)); len(problems) > 0 {
		return "", "", badScenery("%s", strings.Join(problems, ";"))
	}
	return content, hash, nil
}

func checkSceneryText(title, description string) error {
	l := scenespec.Data.Limits
	if title == "" || utf8.RuneCountInString(title) > l.TitleChars {
		return badScenery("title 要有,最多 %d 字", l.TitleChars)
	}
	if utf8.RuneCountInString(description) > l.DescriptionChars {
		return badScenery("description 最多 %d 字", l.DescriptionChars)
	}
	return nil
}

// lockSceneryOwner 鎖住使用者那一列,同一個人的建立與解封存排隊,配額才算得準(SQLite 忽略鎖,本來就只有一個寫入者)。
func lockSceneryOwner(tx *gorm.DB, id string) error {
	var rows []userRow
	return tx.Clauses(clause.Locking{Strength: "UPDATE"}).Select("id").Where("id = ?", id).Find(&rows).Error
}

// checkSceneryQuota 檢查再多一組(沒封存的)行不行;管理員不限。
func checkSceneryQuota(tx *gorm.DB, actor SceneryActor, creating bool) error {
	if actor.Admin {
		return nil
	}
	l := scenespec.Data.Limits
	var active, total int64
	if err := tx.Model(&scenerySetRow{}).Where("owner_id = ? AND archived_at IS NULL", actor.ID).Count(&active).Error; err != nil {
		return err
	}
	if active >= int64(l.SetsPerMember) {
		return fmt.Errorf("%w:每人最多 %d 組(可以先封存不用的)", ErrSceneryQuota, l.SetsPerMember)
	}
	if !creating {
		return nil
	}
	if err := tx.Model(&scenerySetRow{}).Where("owner_id = ?", actor.ID).Count(&total).Error; err != nil {
		return err
	}
	if total >= int64(l.ArchivedSetsPerMember) {
		return fmt.Errorf("%w:含封存的最多 %d 組", ErrSceneryQuota, l.ArchivedSetsPerMember)
	}
	return nil
}

// checkSceneryBytes 檢查再存 add 位元組行不行:擁有者全部私人組(含封存)所有版本的內容總量有上限;官方組與管理員不限。
// 呼叫端要先 lockSceneryOwner,同一個人的寫入排隊,併發才超不過去。
func checkSceneryBytes(tx *gorm.DB, actor SceneryActor, add int) error {
	if actor.Admin {
		return nil
	}
	// LENGTH 對文字回字元數,要位元組數
	size := "LENGTH(CAST(scenery_set_versions.content AS BLOB))"
	if tx.Dialector.Name() == "postgres" {
		size = "OCTET_LENGTH(scenery_set_versions.content)"
	}
	var used int64
	err := tx.Model(&scenerySetVersionRow{}).
		Joins("JOIN scenery_sets ON scenery_sets.id = scenery_set_versions.set_id").
		Where("scenery_sets.owner_id = ? AND scenery_sets.visibility = ?", actor.ID, ScenerySetPrivate).
		Select("COALESCE(SUM(" + size + "), 0)").Scan(&used).Error
	if err != nil {
		return err
	}
	if limit := int64(scenespec.Data.Limits.BytesPerMember); used+int64(add) > limit {
		mb := func(n int64) float64 { return float64(n) / (1 << 20) }
		return fmt.Errorf("%w:私人場景組(含舊版本與封存的)總量上限 %.3g MB,目前已用 %.2f MB,這次要再存 %d KB", ErrSceneryQuota, mb(limit), mb(used), (add+1023)/1024)
	}
	return nil
}

// CreateScenerySet 建立一組(第 1 版),id 由伺服器給。
func (s *Store) CreateScenerySet(ctx context.Context, actor SceneryActor, in SceneryNew) (ScenerySetVersion, error) {
	var out ScenerySetVersion
	if actor.ID == "" {
		return out, ErrSceneryForbidden
	}
	if in.Visibility == "" {
		in.Visibility = ScenerySetPrivate
	}
	switch {
	case in.Visibility != ScenerySetPrivate && in.Visibility != ScenerySetOfficial:
		return out, badScenery("visibility 只能是 private 或 official")
	case in.Visibility == ScenerySetOfficial && !actor.Admin:
		return out, ErrSceneryForbidden
	}
	in.Title, in.Description = strings.TrimSpace(in.Title), strings.TrimSpace(in.Description)
	if err := checkSceneryText(in.Title, in.Description); err != nil {
		return out, err
	}
	content, hash, err := checkScenerySet(in.Content)
	if err != nil {
		return out, err
	}
	id := "ss" + newID()[:12]
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := lockSceneryOwner(tx, actor.ID); err != nil {
			return err
		}
		if err := checkSceneryQuota(tx, actor, true); err != nil {
			return err
		}
		if in.Visibility == ScenerySetPrivate {
			if err := checkSceneryBytes(tx, actor, len(content)); err != nil {
				return err
			}
		}
		if err := tx.Create(&scenerySetRow{ID: id, OwnerID: actor.ID, Title: in.Title, Description: in.Description, Visibility: in.Visibility, LatestVersion: 1}).Error; err != nil {
			return err
		}
		return tx.Create(&scenerySetVersionRow{SetID: id, Version: 1, Content: content, Hash: hash, CreatedBy: actor.ID}).Error
	})
	if err != nil {
		return out, err
	}
	return ScenerySetVersion{ID: id, Version: 1, Hash: hash, Content: json.RawMessage(content), Visibility: in.Visibility}, nil
}

// writableScenerySet 讀一組要改的:看不到是 ErrNotFound,看得到但不能改是 ErrSceneryForbidden。
func writableScenerySet(tx *gorm.DB, actor SceneryActor, id string) (scenerySetRow, error) {
	var set scenerySetRow
	if actor.ID == "" {
		return set, ErrSceneryForbidden
	}
	// 鎖住這一列(SQLite 忽略):改版與改能見度、封存同時發生時排隊,看到的是對方寫完的狀態。
	// 鎖的順序固定是「使用者 → 場景組」(呼叫端先 lockSceneryOwner),不會互相卡死
	if err := sceneryReadable(tx.Clauses(clause.Locking{Strength: "UPDATE"}), actor.ID).Where("id = ?", id).Take(&set).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			err = ErrNotFound
		}
		return set, err
	}
	switch {
	case slices.Contains(scenespec.Data.BuiltinSets, set.ID):
		return set, fmt.Errorf("%w:內建場景組只能改 repo 裡的種子", ErrSceneryForbidden)
	case set.Visibility == ScenerySetOfficial && !actor.Admin:
		return set, ErrSceneryForbidden
	case set.Visibility != ScenerySetOfficial && set.OwnerID != actor.ID:
		return set, ErrNotFound
	}
	return set, nil
}

// UpdateScenerySet 加一版。content(整份)和 patch(局部)擇一;baseVersion 要等於目前最新版。
// 內容沒變就不加版本,回傳目前這版。
// 套用與驗證在交易外做(版本只增不改,baseVersion 的內容不會變),交易裡只重新確認權限、版本與配額,鎖不會被驗證占住。
func (s *Store) UpdateScenerySet(ctx context.Context, actor SceneryActor, id string, baseVersion int, content, patch []byte) (ScenerySetVersion, error) {
	var out ScenerySetVersion
	if (content == nil) == (patch == nil) {
		return out, badScenery("content(整份)和 patch(局部)要給其中一個")
	}
	// current 讀這一組並確認能改、版本對得上
	current := func(tx *gorm.DB) (scenerySetRow, error) {
		set, err := writableScenerySet(tx, actor, id)
		switch {
		case err != nil:
			return set, err
		case set.ArchivedAt != nil:
			return set, badScenery("封存的場景組要先解除封存才能改")
		case set.LatestVersion != baseVersion:
			return set, fmt.Errorf("%w(目前是第 %d 版)", ErrSceneryConflict, set.LatestVersion)
		}
		return set, nil
	}
	db := s.db.WithContext(ctx)
	if _, err := current(db); err != nil {
		return out, err
	}
	var cur scenerySetVersionRow
	if err := db.Where("set_id = ? AND version = ?", id, baseVersion).Take(&cur).Error; err != nil {
		return out, err
	}
	next := content
	if patch != nil {
		var err error
		if next, err = patchScenerySet([]byte(cur.Content), patch); err != nil {
			return out, err
		}
	}
	text, hash, err := checkScenerySet(next)
	if err != nil {
		return out, err
	}
	err = db.Transaction(func(tx *gorm.DB) error {
		// 總量配額是跨組的:不同組的同時改版也要排隊
		if err := lockSceneryOwner(tx, actor.ID); err != nil {
			return err
		}
		// 先搶最新版:同時寫入的另一方在這裡等,之後看到版本對不上(SQLite 沒有列鎖,靠這一筆寫入)
		if err := tx.Model(&scenerySetRow{}).Where("id = ? AND latest_version = ? AND (owner_id = ? OR visibility = ?)", id, baseVersion, actor.ID, ScenerySetOfficial).
			Update("updated_at", now()).Error; err != nil {
			return err
		}
		set, err := current(tx)
		if err != nil {
			return err
		}
		if hash == cur.Hash {
			out = ScenerySetVersion{ID: id, Version: cur.Version, Hash: cur.Hash, Content: json.RawMessage(cur.Content), Visibility: set.Visibility}
			return nil
		}
		if baseVersion >= scenespec.Data.Limits.VersionsPerSet {
			return fmt.Errorf("%w:每組最多 %d 版", ErrSceneryQuota, scenespec.Data.Limits.VersionsPerSet)
		}
		if set.Visibility == ScenerySetPrivate {
			if err := checkSceneryBytes(tx, actor, len(text)); err != nil {
				return err
			}
		}
		if err := tx.Create(&scenerySetVersionRow{SetID: id, Version: baseVersion + 1, Content: text, Hash: hash, CreatedBy: actor.ID}).Error; err != nil {
			return err
		}
		out = ScenerySetVersion{ID: id, Version: baseVersion + 1, Hash: hash, Content: json.RawMessage(text), Visibility: set.Visibility}
		return tx.Model(&scenerySetRow{}).Where("id = ?", id).Update("latest_version", baseVersion+1).Error
	})
	return out, err
}

// patchScenerySet 套用局部修改:layers、props 依 id 合併({"id":…,"remove":true} 刪掉,沒有的 id 接在最後);
// 其他欄位深度合併,陣列整個取代,null 刪鍵。
func patchScenerySet(content, patch []byte) ([]byte, error) {
	var base, p map[string]any
	if err := json.Unmarshal(content, &base); err != nil {
		return nil, err
	}
	if err := json.Unmarshal(patch, &p); err != nil || p == nil {
		return nil, badScenery("patch 要是 JSON 物件")
	}
	for key, v := range p {
		if key != "layers" && key != "props" {
			mergeInto(base, map[string]any{key: v})
			continue
		}
		changes, ok := v.([]any)
		if !ok {
			return nil, badScenery("patch.%s 要是陣列(每項帶 id)", key)
		}
		if len(changes) > 100 {
			return nil, badScenery("patch.%s 一次最多 100 項", key)
		}
		items, _ := base[key].([]any)
		for _, raw := range changes {
			change, _ := raw.(map[string]any)
			id, _ := change["id"].(string)
			if id == "" {
				return nil, badScenery("patch.%s 每項要有 id", key)
			}
			at := slices.IndexFunc(items, func(x any) bool {
				m, _ := x.(map[string]any)
				return m["id"] == id
			})
			remove := change["remove"] == true
			delete(change, "remove")
			switch {
			case remove && at < 0:
				return nil, badScenery("patch.%s:沒有 id「%s」可以刪", key, id)
			case remove:
				items = slices.Delete(items, at, at+1)
			case at < 0:
				item := map[string]any{}
				mergeInto(item, change)
				items = append(items, item)
			default:
				mergeInto(items[at].(map[string]any), change)
			}
		}
		base[key] = items
	}
	return json.Marshal(base)
}

func mergeInto(to, from map[string]any) {
	for k, v := range from {
		switch x := v.(type) {
		case nil:
			delete(to, k)
		case map[string]any:
			at, _ := to[k].(map[string]any)
			if at == nil {
				at = map[string]any{}
				to[k] = at
			}
			mergeInto(at, x)
		default:
			to[k] = v
		}
	}
}

// SetScenerySetMeta 改名稱、說明、能見度、封存。
func (s *Store) SetScenerySetMeta(ctx context.Context, actor SceneryActor, id string, meta SceneryMeta) (ScenerySet, error) {
	var out ScenerySet
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := lockSceneryOwner(tx, actor.ID); err != nil {
			return err
		}
		set, err := writableScenerySet(tx, actor, id)
		if err != nil {
			return err
		}
		if meta.Title != nil {
			set.Title = strings.TrimSpace(*meta.Title)
		}
		if meta.Description != nil {
			set.Description = strings.TrimSpace(*meta.Description)
		}
		if err := checkSceneryText(set.Title, set.Description); err != nil {
			return err
		}
		if v := meta.Visibility; v != nil && *v != set.Visibility {
			switch {
			case *v == ScenerySetPrivate:
				return badScenery("official 不能改回 private(已發布的課程可能引用);不用的話封存")
			case *v != ScenerySetOfficial:
				return badScenery("visibility 只能是 private 或 official")
			case !actor.Admin:
				return ErrSceneryForbidden
			}
			set.Visibility = *v
		}
		if a := meta.Archived; a != nil && *a != (set.ArchivedAt != nil) {
			if *a {
				at := time.Now()
				set.ArchivedAt = &at
			} else {
				if set.OwnerID == actor.ID {
					if err := checkSceneryQuota(tx, actor, false); err != nil {
						return err
					}
				}
				set.ArchivedAt = nil
			}
		}
		out = ScenerySet{ID: set.ID, Title: set.Title, Description: set.Description, Visibility: set.Visibility, LatestVersion: set.LatestVersion, Mine: set.OwnerID == actor.ID}
		// 只寫有給的欄位,別的請求同時改的不會被舊值蓋掉
		changes := map[string]any{"updated_at": now()}
		if meta.Title != nil {
			changes["title"] = set.Title
		}
		if meta.Description != nil {
			changes["description"] = set.Description
		}
		if meta.Visibility != nil {
			changes["visibility"] = set.Visibility
		}
		if meta.Archived != nil {
			changes["archived_at"] = set.ArchivedAt
		}
		return tx.Model(&scenerySetRow{}).Where("id = ?", id).Updates(changes).Error
	})
	return out, err
}

// SceneryResolver 是給 scriptcheck 查場景組用的:viewerID 看得到的才算有。
func (s *Store) SceneryResolver(ctx context.Context, viewerID string) scriptcheck.SetResolver {
	return func(id string, version int) ([]byte, bool, error) {
		v, err := s.ScenerySetVersionOf(ctx, id, version, viewerID)
		if errors.Is(err, ErrNotFound) {
			return nil, false, nil
		}
		return v.Content, err == nil, err
	}
}
