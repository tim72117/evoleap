package store

import (
	"encoding/json"
	"fmt"
	"slices"
	"strings"
)

// 課程資訊的多語系:課程、單元、課、主題的原表只存繁體中文的原文,譯文放在資料庫的 i18n_translations(見 i18n_db.go,一個欄位一列),
// 查詢時由資料庫組成一個語言包(LangPack)套到回應上;沒翻的欄位、沒翻的課照原文(中文)。目前只有英文(en)。
// 譯文只在資料庫(隨課程資訊一起備份,見 catalog.go),程式裡沒有任何內嵌的譯文備援。

// 語言代碼;空字串與不認得的語言都當成原文。
const LangEN = "en"

// NormalizeLang 把 ?lang= 或 Accept-Language 的值整理成支援的語言代碼;不支援的回空字串(原文)。
func NormalizeLang(s string) string {
	if l := strings.ToLower(s); l == "en" || strings.HasPrefix(l, "en-") {
		return LangEN
	}
	return ""
}

type i18nCourse struct {
	Title       string   `json:"title"`
	Summary     string   `json:"summary"`
	About       []string `json:"about"`
	SEOTitle    string   `json:"seoTitle"`
	Description string   `json:"description"`
}

type i18nUnit struct {
	Title    string `json:"title"`
	Subtitle string `json:"subtitle"`
	Label    string `json:"label"`
}

type i18nLesson struct {
	Title   string `json:"title"`
	Summary string `json:"summary"`
}

type i18nTopic struct {
	Name        string `json:"name"`
	Slogan      string `json:"slogan"`
	SEOTitle    string `json:"seoTitle"`
	Description string `json:"description"`
	// Fields 是內容的單一值欄位:lede、tag、intro、learnTitle、startLabel、previewIntro、sampleCaption
	Fields map[string]string `json:"fields,omitempty"`
}

type i18nTopicItem struct {
	Text  string `json:"text"`
	Level string `json:"level,omitempty"`
}

// LangPack 是一種語言的翻譯(由資料庫已發布的譯文組成,見 Store.LangPack)。units、lessons 的鍵是「課程id/單元id」「課程id/課id」。
// nil 的語言包代表原文,Localize 系列函式不改任何東西。
type LangPack struct {
	Courses map[string]i18nCourse `json:"courses"`
	Units   map[string]i18nUnit   `json:"units"`
	Lessons map[string]i18nLesson `json:"lessons"`
	Topics  map[string]i18nTopic  `json:"topics"`
	// TopicItems、TopicSections 的鍵是「主題id/項目id」「主題id/段落名稱」
	TopicItems    map[string]i18nTopicItem `json:"topicItems,omitempty"`
	TopicSections map[string]string        `json:"topicSections,omitempty"`
	// PageSections、PageBlocks 是主題頁區塊與項目的譯文:鍵「主題id/區塊id」「主題id/項目id」→ 欄位 → 譯文
	PageSections map[string]map[string]string `json:"pageSections,omitempty"`
	PageBlocks   map[string]map[string]string `json:"pageBlocks,omitempty"`
}

// parseI18n 解析測試用的譯文資料(格式是 LangPack 的 JSON,見 fixture.I18nEN)。
func parseI18n(seed []byte) (*LangPack, error) {
	var b LangPack
	if err := json.Unmarshal(seed, &b); err != nil {
		return nil, fmt.Errorf("parse i18n: %w", err)
	}
	return &b, nil
}

func pick(dst *string, v string) {
	if v != "" {
		*dst = v
	}
}

// Localize 把課程地圖換成指定語言(原地修改);沒翻的欄位保留原文。
func (m *CourseMap) Localize(b *LangPack) {
	if b == nil {
		return
	}
	if c, ok := b.Courses[m.ID]; ok {
		pick(&m.Title, c.Title)
		pick(&m.Summary, c.Summary)
		pick(&m.SEOTitle, c.SEOTitle)
		pick(&m.Description, c.Description)
		// 搜尋標題、描述沒翻時清掉,讓顯示端退回已翻好的課名、簡介,不把中文放進英文頁
		if c.Title != "" && c.SEOTitle == "" {
			m.SEOTitle = ""
		}
		if c.Summary != "" && c.Description == "" {
			m.Description = ""
		}
		if len(c.About) > 0 {
			// 段數取原文與譯文較多的;第 i 段有譯文用譯文,否則用原文第 i 段(都沒有的空段略過)
			n := max(len(m.About), len(c.About))
			about := make([]string, 0, n)
			for i := 0; i < n; i++ {
				switch {
				case i < len(c.About) && c.About[i] != "":
					about = append(about, c.About[i])
				case i < len(m.About):
					about = append(about, m.About[i])
				}
			}
			m.About = about
		}
	}
	if t, ok := b.Topics[m.TopicID]; ok {
		pick(&m.Topic, t.Name)
		pick(&m.TopicSlogan, t.Slogan)
	}
	for i := range m.Units {
		u := &m.Units[i]
		if tu, ok := b.Units[m.ID+"/"+u.ID]; ok {
			pick(&u.Title, tu.Title)
			pick(&u.Subtitle, tu.Subtitle)
			pick(&u.Label, tu.Label)
		}
		for j := range u.Lessons {
			l := &u.Lessons[j]
			if tl, ok := b.Lessons[m.ID+"/"+l.ID]; ok {
				pick(&l.Title, tl.Title)
				pick(&l.Summary, tl.Summary)
				// 單課的搜尋標題不翻譯;課名翻了就清掉,不把中文放進英文版
				if tl.Title != "" {
					l.SEOTitle = ""
				}
			}
		}
	}
}

// LocalizeCourses 把全部課程頁的課程清單換成指定語言。
func LocalizeCourses(cs []ListedCourse, b *LangPack) {
	if b == nil {
		return
	}
	for i := range cs {
		c := &cs[i]
		if t, ok := b.Courses[c.ID]; ok {
			pick(&c.Title, t.Title)
			pick(&c.Summary, t.Summary)
		}
		if t, ok := b.Topics[c.TopicID]; ok {
			pick(&c.Topic, t.Name)
			pick(&c.TopicSlogan, t.Slogan)
		}
	}
}

// over 只覆蓋有原文的欄位:中文清掉後,留著的舊譯文不能再出現。
func over(dst *string, v string) {
	if *dst != "" {
		pick(dst, v)
	}
}

// LocalizeTopicPage 把一個主題頁的區塊換成指定語言(原地修改);沒翻的欄位保留原文。
func LocalizeTopicPage(topicID string, sections []PageSection, b *LangPack) {
	if b == nil {
		return
	}
	var blocks func(list []PageBlock)
	blocks = func(list []PageBlock) {
		for i := range list {
			x := &list[i]
			tr := b.PageBlocks[topicID+"/"+x.ID]
			over(&x.Title, tr["title"])
			over(&x.Text, tr["text"])
			over(&x.Note, tr["note"])
			over(&x.Label, tr["label"])
			blocks(x.Children)
		}
	}
	for i := range sections {
		s := &sections[i]
		tr := b.PageSections[topicID+"/"+s.ID]
		over(&s.Eyebrow, tr["eyebrow"])
		over(&s.Title, tr["title"])
		over(&s.Lead, tr["lead"])
		blocks(s.Blocks)
	}
}

// LocalizeTopics 把主題清單換成指定語言,內容逐欄、逐項套用(沒翻的保留原文)。
func LocalizeTopics(ts []Topic, b *LangPack) {
	if b == nil {
		return
	}
	for i := range ts {
		t := &ts[i]
		tt := b.Topics[t.ID]
		over(&t.Name, tt.Name)
		over(&t.Slogan, tt.Slogan)
		over(&t.SEOTitle, tt.SEOTitle)
		over(&t.Description, tt.Description)
		if t.parts == nil {
			continue
		}
		p := topicParts{f: t.parts.f, items: slices.Clone(t.parts.items), sections: slices.Clone(t.parts.sections)}
		for path, dst := range map[string]*string{
			"lede": &p.f.Lede, "tag": &p.f.Tag, "intro": &p.f.Intro, "learnTitle": &p.f.LearnTitle,
			"startLabel": &p.f.StartLabel, "previewIntro": &p.f.PreviewIntro, "sampleCaption": &p.f.SampleCaption,
		} {
			over(dst, tt.Fields[path])
		}
		for j := range p.items {
			tr := b.TopicItems[t.ID+"/"+p.items[j].ID]
			over(&p.items[j].Text, tr.Text)
			over(&p.items[j].Level, tr.Level)
		}
		for j := range p.sections {
			over(&p.sections[j].Note, b.TopicSections[t.ID+"/"+p.sections[j].Name])
		}
		t.Content = p.content()
	}
}
