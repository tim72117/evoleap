package store

import (
	"context"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// 課程編制文件:管理員寫教案、任務單、課程企劃用的 Markdown 文件(移植自 omixor 的文件功能,先做最小版:
// 編號 DOC-n、標題、內文、標籤、版本;不含頁籤分類與範本渲染)。公開的讀取路徑一律不用這張表。

// ErrDocConflict 是帶了 base_version、但文件已被別人改過(版本對不上),或同時有人寫入。
var ErrDocConflict = errors.New("文件已被更新,版本對不上")

// ErrDocInvalid 是文件內容不合規定(標題、標籤太長,或內文超過上限);訊息可以直接給使用者看。
var ErrDocInvalid = errors.New("文件內容不合規定")

const (
	CourseDocBodyMax  = 512 * 1024 // 內文上限(位元組)
	courseDocTitleMax = 300
	courseDocTagsMax  = 600
)

func docInvalid(format string, a ...any) error {
	return fmt.Errorf("%w:%s", ErrDocInvalid, fmt.Sprintf(format, a...))
}

func checkDoc(title, body, tags string) error {
	switch {
	case title == "":
		return docInvalid("標題不能是空的")
	case utf8.RuneCountInString(title) > courseDocTitleMax:
		return docInvalid("標題最多 %d 字", courseDocTitleMax)
	case utf8.RuneCountInString(tags) > courseDocTagsMax:
		return docInvalid("標籤太多(合計最多 %d 字)", courseDocTagsMax)
	case len(body) > CourseDocBodyMax:
		return docInvalid("文件太大(上限 %d KB)", CourseDocBodyMax/1024)
	}
	return nil
}

type courseDocRow struct {
	ID        uint   `gorm:"primaryKey;autoIncrement"`
	Title     string `gorm:"size:300;not null"`
	Body      string `gorm:"type:text;not null"`
	Tags      string `gorm:"size:600;not null;default:''"` // 以逗號分隔
	Rev       int    `gorm:"not null;default:1"`           // 每次成功寫入加 1:版本號與同時寫入的防護用
	UpdatedBy string `gorm:"size:200;not null;default:''"`
	CreatedAt time.Time
	UpdatedAt time.Time
}

func (courseDocRow) TableName() string { return "course_docs" }

// CourseDoc 是對外的文件。
type CourseDoc struct {
	ID        string    `json:"id"` // DOC-3
	Title     string    `json:"title"`
	Body      string    `json:"body,omitempty"`
	Tags      []string  `json:"tags"`
	Version   string    `json:"version"`
	Chars     int       `json:"chars"`
	UpdatedBy string    `json:"updatedBy"`
	UpdatedAt time.Time `json:"updatedAt"`
}

// CourseDocID 把 "DOC-3" 轉成數字;格式不對回 false。
func CourseDocID(id string) (uint, bool) {
	rest, ok := strings.CutPrefix(strings.ToUpper(strings.TrimSpace(id)), "DOC-")
	if !ok {
		return 0, false
	}
	n, err := strconv.ParseUint(rest, 10, 32)
	return uint(n), err == nil && n > 0
}

func splitTags(s string) []string {
	out := []string{}
	for _, t := range strings.Split(s, ",") {
		if t = strings.TrimSpace(t); t != "" {
			out = append(out, t)
		}
	}
	return out
}

func joinTags(tags []string) string {
	clean := make([]string, 0, len(tags))
	for _, t := range tags {
		if t = strings.TrimSpace(strings.ReplaceAll(t, ",", " ")); t != "" {
			clean = append(clean, t)
		}
	}
	return strings.Join(clean, ",")
}

func (r courseDocRow) public(withBody bool) CourseDoc {
	d := CourseDoc{ID: "DOC-" + strconv.FormatUint(uint64(r.ID), 10), Title: r.Title, Tags: splitTags(r.Tags),
		Version: "r" + strconv.Itoa(r.Rev), Chars: len([]rune(r.Body)), UpdatedBy: r.UpdatedBy, UpdatedAt: r.UpdatedAt}
	if withBody {
		d.Body = r.Body
	}
	return d
}

// CourseDocCreate 建立一份文件。
func (s *Store) CourseDocCreate(ctx context.Context, title, body string, tags []string, by string) (CourseDoc, error) {
	row := courseDocRow{Title: strings.TrimSpace(title), Body: body, Tags: joinTags(tags), UpdatedBy: by, Rev: 1}
	if err := checkDoc(row.Title, row.Body, row.Tags); err != nil {
		return CourseDoc{}, err
	}
	if err := s.db.WithContext(ctx).Create(&row).Error; err != nil {
		return CourseDoc{}, err
	}
	return row.public(true), nil
}

// CourseDocGet 讀一份文件(含內文);沒有回 ErrNotFound。
func (s *Store) CourseDocGet(ctx context.Context, id string) (CourseDoc, error) {
	n, ok := CourseDocID(id)
	if !ok {
		return CourseDoc{}, ErrNotFound
	}
	var row courseDocRow
	if err := s.db.WithContext(ctx).First(&row, n).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return CourseDoc{}, ErrNotFound
		}
		return CourseDoc{}, err
	}
	return row.public(true), nil
}

// CourseDocList 列出文件(不含內文),新的在前;query 比對標題、內文、標籤;最多 limit 筆(預設 50)。
func (s *Store) CourseDocList(ctx context.Context, query string, limit int) ([]CourseDoc, error) {
	if limit <= 0 || limit > 200 {
		limit = 50
	}
	q := s.db.WithContext(ctx).Order("updated_at DESC, id DESC").Limit(limit)
	if query = strings.TrimSpace(query); query != "" {
		like := "%" + strings.NewReplacer(`\`, `\\`, "%", `\%`, "_", `\_`).Replace(query) + "%"
		q = q.Where(`title LIKE ? ESCAPE '\' OR body LIKE ? ESCAPE '\' OR tags LIKE ? ESCAPE '\'`, like, like, like)
	}
	var rows []courseDocRow
	if err := q.Find(&rows).Error; err != nil {
		return nil, err
	}
	out := make([]CourseDoc, len(rows))
	for i, r := range rows {
		out[i] = r.public(false)
	}
	return out, nil
}

// CourseDocUpdate 改一份文件。title、body、tags 傳 nil 就不動;baseVersion 非空而版本對不上回 ErrDocConflict(什麼都不寫)。
// mutate 不為 nil 時,在交易裡拿最新的內文算出新內文(局部編輯用,版本對不上時改在最新內文上重做),回錯誤就整個取消。
func (s *Store) CourseDocUpdate(ctx context.Context, id string, title, body *string, tags *[]string, baseVersion string, mutate func(cur string) (string, error), by string) (CourseDoc, error) {
	n, ok := CourseDocID(id)
	if !ok {
		return CourseDoc{}, ErrNotFound
	}
	var out CourseDoc
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var row courseDocRow
		// 鎖住這一列(Postgres 的 FOR UPDATE;SQLite 沒有列鎖,下面的「版本相同才更新」擋同時寫入)
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&row, n).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrNotFound
			}
			return err
		}
		if baseVersion != "" && baseVersion != "r"+strconv.Itoa(row.Rev) && mutate == nil {
			return ErrDocConflict
		}
		if title != nil {
			row.Title = strings.TrimSpace(*title)
		}
		if body != nil {
			row.Body = *body
		}
		if mutate != nil {
			nb, err := mutate(row.Body)
			if err != nil {
				return err
			}
			row.Body = nb
		}
		if tags != nil {
			row.Tags = joinTags(*tags)
		}
		if err := checkDoc(row.Title, row.Body, row.Tags); err != nil {
			return err
		}
		prev := row.Rev
		row.Rev, row.UpdatedBy, row.UpdatedAt = prev+1, by, time.Now()
		res := tx.Model(&courseDocRow{}).Where("id = ? AND rev = ?", row.ID, prev).
			Select("title", "body", "tags", "rev", "updated_by", "updated_at").Updates(&row)
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected == 0 {
			return ErrDocConflict // 同一時間有別人寫入
		}
		out = row.public(true)
		return nil
	})
	return out, err
}
