package livetools

// 延遲載入:tools/list 平時只列「入口工具」,其餘編輯工具(展開組)等 AI 開始處理專案後才列(並推 notifications/tools/list_changed)。
// 展開時機:呼叫過 ExpandTriggers 之一。直接呼叫還沒展開的展開組工具照常放行(用戶端可能快取著舊清單),並順便展開。

var entryTools = map[string]bool{
	"live_list_projects": true, "live_create_project": true, "live_load_draft_script": true,
	"live_rename_project": true, "live_delete_project": true, "live_list_actors": true,
	"docs": true, "doc_save": true, // 課程編制文件,不屬於即時腳本專案,永遠列出
}

var expandTriggers = map[string]bool{
	"live_list_projects": true, "live_create_project": true, "live_load_draft_script": true,
}

// IsEntry 回報是不是永遠列出的入口工具。
func IsEntry(name string) bool { return entryTools[name] }

// Expands 回報呼叫這個工具會不會展開展開組。
func Expands(name string) bool { return expandTriggers[name] }

// Entry 取出入口工具(保持原順序)。
func Entry(all []Tool) []Tool {
	var out []Tool
	for _, t := range all {
		if entryTools[t.Name] {
			out = append(out, t)
		}
	}
	return out
}

// LazyNotice 附在總說明與入口工具描述:編輯工具要先展開。
const LazyNotice = "先 live_list_projects(或 live_create_project / live_load_draft_script);其餘編輯工具會在那之後出現在工具清單。"

// withLazyNotice 在會展開的入口工具描述後面註明「編輯工具在這之後出現」。
func withLazyNotice(tools []Tool) []Tool {
	for i, t := range tools {
		if expandTriggers[t.Name] {
			tools[i].Description += " 呼叫後,其餘編輯工具(腳本、步驟、場景、章節、局部讀寫、素材、截圖、播放控制等)才會出現在工具清單。"
		}
	}
	return tools
}

// IsLive 回報 name 是不是 live 裡的工具(stdio 版的工具清單混著 git 工具,git 工具不屬於展開組)。
func IsLive(live []Tool, name string) bool {
	for _, t := range live {
		if t.Name == name {
			return true
		}
	}
	return false
}
