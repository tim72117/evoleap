package store

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// 學習計畫(行事曆):學員替自己排每週固定的學習時段,一位會員一份(study_plans),整份讀、整份換。
// 時段的星期沿用兒童模式的 Slot 慣例(0 是週一 … 6 是週日,時間 "HH:MM"),時區不另外存:時段就是學員自己看到的「每週幾點」。
// 還沒接上:API 完成時,把 &studyPlanRow{} 加進 schema_check.go 的 models(),前端 member/plannerModel.ts 再改成讀寫這裡。
// 只是學員自己的規劃,不會限制他能不能上課(兒童模式的時段才會鎖課)。

// MaxStudySlots 是每週最多排幾個時段
const MaxStudySlots = 21

// 時段長度的範圍(分鐘)
const (
	MinStudyMinutes = 15
	MaxStudyMinutes = 240
)

// 文字欄位的長度上限(字數)
const (
	MaxStudyCourse = 80
	MaxStudyNote   = 200
)

// ErrInvalidStudyPlan 是學習計畫不合規則(400)
var ErrInvalidStudyPlan = errors.New("學習計畫不合規則")

// StudySlot 是每週的一個學習時段。
type StudySlot struct {
	// Day:0 是週一 … 6 是週日
	Day int `json:"day"`
	// Time:開始時間 "HH:MM"
	Time string `json:"time"`
	// Minutes:這個時段多長
	Minutes int `json:"minutes"`
	// Course:要學什麼(課程名稱或自己寫的主題,可以空)
	Course string `json:"course"`
	// Note:備註(可以空)
	Note string `json:"note"`
}

// StudyPlan 是一位會員的每週學習計畫。
type StudyPlan struct {
	Slots     []StudySlot `json:"slots"`
	UpdatedAt *time.Time  `json:"updatedAt,omitempty"`
}

type studyPlanRow struct {
	UserID string `gorm:"primaryKey;size:32"`
	// Slots 是 []StudySlot 的 JSON
	Slots     string `gorm:"type:text;not null"`
	UpdatedAt time.Time
}

func (studyPlanRow) TableName() string { return "study_plans" }

func invalidStudyPlan(format string, a ...any) error {
	return fmt.Errorf("%w:%s", ErrInvalidStudyPlan, fmt.Sprintf(format, a...))
}

// minuteOfDay 把 "HH:MM" 換成當天第幾分鐘;格式不對回 -1。
func minuteOfDay(s string) int {
	if len(s) != 5 {
		return -1
	}
	t, err := time.Parse("15:04", s)
	if err != nil {
		return -1
	}
	return t.Hour()*60 + t.Minute()
}

// checkStudySlots 檢查並整理時段:最多 MaxStudySlots 個、星期 0–6、時間 HH:MM、長度在範圍內、
// 同一天不能重疊、時段不能跨到隔天;文字去掉頭尾空白並限制長度。回傳依一週順序排好的時段。
func checkStudySlots(slots []StudySlot) ([]StudySlot, error) {
	if len(slots) > MaxStudySlots {
		return nil, invalidStudyPlan("每週最多排 %d 個時段", MaxStudySlots)
	}
	out := make([]StudySlot, 0, len(slots))
	for _, s := range slots {
		if s.Day < 0 || s.Day > 6 {
			return nil, invalidStudyPlan("星期要是 0(週一)到 6(週日)")
		}
		start := minuteOfDay(s.Time)
		if start < 0 {
			return nil, invalidStudyPlan("時間要寫成 HH:MM,例如 19:30")
		}
		if s.Minutes < MinStudyMinutes || s.Minutes > MaxStudyMinutes {
			return nil, invalidStudyPlan("每個時段要 %d 到 %d 分鐘", MinStudyMinutes, MaxStudyMinutes)
		}
		if start+s.Minutes > 24*60 {
			return nil, invalidStudyPlan("時段不能跨到隔天,請拆成兩段")
		}
		s.Course = strings.TrimSpace(s.Course)
		s.Note = strings.TrimSpace(s.Note)
		if utf8.RuneCountInString(s.Course) > MaxStudyCourse {
			return nil, invalidStudyPlan("課程名稱最多 %d 個字", MaxStudyCourse)
		}
		if utf8.RuneCountInString(s.Note) > MaxStudyNote {
			return nil, invalidStudyPlan("備註最多 %d 個字", MaxStudyNote)
		}
		out = append(out, s)
	}
	for i := 1; i < len(out); i++ {
		for j := i; j > 0 && studyBefore(out[j], out[j-1]); j-- {
			out[j], out[j-1] = out[j-1], out[j]
		}
	}
	for i := 1; i < len(out); i++ {
		a, b := out[i-1], out[i]
		if a.Day == b.Day && minuteOfDay(a.Time)+a.Minutes > minuteOfDay(b.Time) {
			return nil, invalidStudyPlan("同一天的時段不能重疊(%s 和 %s)", a.Time, b.Time)
		}
	}
	return out, nil
}

func studyBefore(a, b StudySlot) bool {
	if a.Day != b.Day {
		return a.Day < b.Day
	}
	return minuteOfDay(a.Time) < minuteOfDay(b.Time)
}

// StudyPlanOf 回傳會員的學習計畫;還沒排過回空的時段。
func (s *Store) StudyPlanOf(ctx context.Context, userID string) (StudyPlan, error) {
	var row studyPlanRow
	err := s.db.WithContext(ctx).Where("user_id = ?", userID).First(&row).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return StudyPlan{Slots: []StudySlot{}}, nil
	}
	if err != nil {
		return StudyPlan{}, err
	}
	plan := StudyPlan{Slots: []StudySlot{}, UpdatedAt: &row.UpdatedAt}
	if err := json.Unmarshal([]byte(row.Slots), &plan.Slots); err != nil || plan.Slots == nil {
		plan.Slots = []StudySlot{}
	}
	return plan, nil
}

// SaveStudyPlan 整份換掉會員的學習計畫(檢查規則見 checkStudySlots),回傳存好的內容。
func (s *Store) SaveStudyPlan(ctx context.Context, userID string, slots []StudySlot) (StudyPlan, error) {
	clean, err := checkStudySlots(slots)
	if err != nil {
		return StudyPlan{}, err
	}
	raw, err := json.Marshal(clean)
	if err != nil {
		return StudyPlan{}, err
	}
	t := now()
	row := studyPlanRow{UserID: userID, Slots: string(raw), UpdatedAt: t}
	err = s.db.WithContext(ctx).Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "user_id"}},
		DoUpdates: clause.AssignmentColumns([]string{"slots", "updated_at"}),
	}).Create(&row).Error
	if err != nil {
		return StudyPlan{}, err
	}
	return StudyPlan{Slots: clean, UpdatedAt: &t}, nil
}
