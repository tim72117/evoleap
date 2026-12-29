package scriptcheck

import "testing"

func TestLessonPageRule(t *testing.T) {
	for src, want := range map[string]int{
		`{"steps":[]}`: 0,
		`{"page":{"title":"t","intro":"i","stages":[{"v":"1","title":"a","text":"b","changes":["c"]}],"upcoming":["x"],"videos":[{"title":"y"}]}}`: 0,
		`{"page":[]}`: 1,
		`{"page":{"title":"t"},"download":{"label":"d","url":"http://x"}}`:                                      2,
		`{"page":{"title":"t","intro":"i","stages":[{"v":"1"}],"videos":[{"title":"y","url":"javascript:1"}]}}`: 2,
	} {
		s, err := Parse([]byte(src))
		if err != nil {
			t.Fatal(err)
		}
		if got := checkLessonPage(s); len(got) != want {
			t.Errorf("%s: %+v", src, got)
		}
	}
}
