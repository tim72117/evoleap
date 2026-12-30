package store

import (
	"errors"
	"testing"
)

func TestCheckStudySlots(t *testing.T) {
	ok := StudySlot{Day: 2, Time: "19:00", Minutes: 60, Course: "  課程  "}
	got, err := checkStudySlots([]StudySlot{{Day: 3, Time: "08:00", Minutes: 30}, ok, {Day: 2, Time: "20:00", Minutes: 30}})
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 3 || got[0].Day != 2 || got[0].Time != "19:00" || got[1].Time != "20:00" || got[2].Day != 3 {
		t.Fatalf("要依一週順序排好: %+v", got)
	}
	if got[0].Course != "課程" {
		t.Fatalf("文字要去掉頭尾空白: %q", got[0].Course)
	}

	bad := map[string][]StudySlot{
		"星期":     {{Day: 7, Time: "19:00", Minutes: 60}},
		"時間格式":   {{Day: 0, Time: "7pm", Minutes: 60}},
		"太短":     {{Day: 0, Time: "19:00", Minutes: 5}},
		"太長":     {{Day: 0, Time: "08:00", Minutes: 241}},
		"跨日":     {{Day: 0, Time: "23:30", Minutes: 60}},
		"重疊":     {{Day: 0, Time: "19:00", Minutes: 60}, {Day: 0, Time: "19:30", Minutes: 60}},
		"課程名稱太長": {{Day: 0, Time: "19:00", Minutes: 60, Course: string(make([]rune, MaxStudyCourse+1))}},
	}
	for name, slots := range bad {
		if _, err := checkStudySlots(slots); !errors.Is(err, ErrInvalidStudyPlan) {
			t.Errorf("%s 應該被擋下,得到 %v", name, err)
		}
	}
	// 首尾相接不算重疊;不同天不互相影響
	if _, err := checkStudySlots([]StudySlot{{Day: 0, Time: "19:00", Minutes: 60}, {Day: 0, Time: "20:00", Minutes: 60}, {Day: 1, Time: "19:30", Minutes: 60}}); err != nil {
		t.Errorf("首尾相接與不同天要通過: %v", err)
	}
	many := make([]StudySlot, MaxStudySlots+1)
	if _, err := checkStudySlots(many); !errors.Is(err, ErrInvalidStudyPlan) {
		t.Errorf("超過上限要擋下: %v", err)
	}
}
