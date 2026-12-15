package store

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"sort"
	"strings"

	"gorm.io/gorm"
)

// 腳本的共用輔助:路徑與旁白、音軌的對應、句子與雜湊、id、刪除。

// companionExts 是旁白清單、章節音軌清單的副檔名與種類
var companionExts = []struct{ ext, kind string }{{".voice.json", TrackVoice}, {".mix.json", TrackMix}}

// splitCompanion 回傳一個路徑的主腳本路徑與種類(主腳本本身種類是空的)。
func splitCompanion(p string) (main, kind string) {
	for _, c := range companionExts {
		if strings.HasSuffix(p, c.ext) {
			return strings.TrimSuffix(p, c.ext) + ".json", c.kind
		}
	}
	return p, ""
}

func companionPath(main, kind string) string {
	for _, c := range companionExts {
		if c.kind == kind {
			return strings.TrimSuffix(main, ".json") + c.ext
		}
	}
	return main
}

func shortHash(s string) string {
	sum := sha256.Sum256([]byte(s))
	return hex.EncodeToString(sum[:])[:12]
}

// setHash 是一組句子(去重排序後)的雜湊。
func setHash(sentences []string) string {
	return contentHash(strings.Join(sentences, "\n"))
}

func uniqSorted(in []string) []string {
	seen := map[string]bool{}
	var out []string
	for _, s := range in {
		if s != "" && !seen[s] {
			seen[s] = true
			out = append(out, s)
		}
	}
	sort.Strings(out)
	return out
}

// scriptSentences 回傳腳本裡要錄旁白的句子:steps[] 每一步的 narration 與 say(去重排序)。
// 階段 1 的近似:web/scripts/lib/narrationLines.mjs 另有老師開場、互動點回應等規則,階段 2 對齊;內容不是 JSON 物件時回空。
func scriptSentences(content string) []string {
	var doc struct {
		Steps []map[string]any `json:"steps"`
	}
	if json.Unmarshal([]byte(content), &doc) != nil {
		return nil
	}
	var out []string
	for _, s := range doc.Steps {
		for _, k := range []string{"narration", "say"} {
			if t, ok := s[k].(string); ok {
				out = append(out, t)
			}
		}
	}
	return uniqSorted(out)
}

// trackSentences 回傳旁白清單(clips 的 key)或音軌清單(各章 clips 的 text)裡的句子;內容不合格式時回空。
func trackSentences(kind, content string) []string {
	var out []string
	switch kind {
	case TrackVoice:
		var m struct {
			Clips map[string]json.RawMessage `json:"clips"`
		}
		if json.Unmarshal([]byte(content), &m) != nil {
			return nil
		}
		for k := range m.Clips {
			out = append(out, k)
		}
	case TrackMix:
		var m struct {
			Chapters []struct {
				Clips []struct {
					Text string `json:"text"`
				} `json:"clips"`
			} `json:"chapters"`
		}
		if json.Unmarshal([]byte(content), &m) != nil {
			return nil
		}
		for _, c := range m.Chapters {
			for _, cl := range c.Clips {
				out = append(out, cl.Text)
			}
		}
	}
	return uniqSorted(out)
}

func sentenceHashesJSON(sentences []string) string {
	hs := make([]string, len(sentences))
	for i, s := range sentences {
		hs[i] = shortHash(s)
	}
	sort.Strings(hs)
	b, _ := json.Marshal(hs)
	return string(b)
}

func newVersionID() string { return "sv" + newID()[:12] }
func newTrackID() string   { return "st" + newID()[:12] }

// deleteScriptCascade 刪掉一支腳本在新表的全部資料(依外鍵順序)。
func deleteScriptCascade(tx *gorm.DB, id string) error {
	if err := tx.Exec(`UPDATE scripts SET published_version_id = NULL, draft_version_id = NULL WHERE id = ?`, id).Error; err != nil {
		return err
	}
	if err := tx.Exec(`DELETE FROM script_tracks WHERE reuses_track_id IS NOT NULL AND script_version_id IN (SELECT id FROM script_versions WHERE script_id = ?)`, id).Error; err != nil {
		return err
	}
	if err := tx.Exec(`DELETE FROM script_tracks WHERE script_version_id IN (SELECT id FROM script_versions WHERE script_id = ?)`, id).Error; err != nil {
		return err
	}
	for _, m := range []any{&scriptVersionRow{}, &lessonScriptRow{}, &collectionScriptRow{}, &scriptAliasRow{}} {
		if err := tx.Where("script_id = ?", id).Delete(m).Error; err != nil {
			return err
		}
	}
	return tx.Where("id = ?", id).Delete(&scriptRow{}).Error
}
