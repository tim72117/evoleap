package api

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"github.com/tim72117/evoleap/internal/scriptcheck"
)

// 即時腳本寫入時的腳本檢查(scriptcheck):寫入當下就跑,不等頁面載入才發現錯。
//
// 規則:只擋「這次寫入新增的 error」——比對寫入前後的 error 集合(以 規則代號+訊息 計數,路徑因插入而位移也不會誤判),
// 寫入前就有的 error 不擋、列在 check.warnings(existing:true);warning 照寫、列在 check.warnings。
// 有新增 error:拒絕寫入(不加版本、不推送頁面),回 400 script_check_failed,訊息逐條列出規則名、路徑、說明與建議。
// 逃生口:skip_check=true(query 或 body)略過檢查,回應 check.skipped=true。
// 靜態檢查看不到的(site 素材是否存在、演員載入時的狀態、時間表)仍要靠頁面載入後的 live_wait_report。

// checkIssue 是一筆檢查結果;Existing 代表寫入前就有的問題(不是這次造成的)。
type checkIssue struct {
	scriptcheck.Issue
	Existing bool `json:"existing,omitempty"`
}

// liveCheck 是寫入回應的 check 欄位。
type liveCheck struct {
	Errors   []checkIssue `json:"errors"`
	Warnings []checkIssue `json:"warnings"`
	Skipped  bool         `json:"skipped,omitempty"`
	Note     string       `json:"note,omitempty"`
}

const checkSkippedNote = "已略過腳本檢查(skip_check);寫入的腳本沒有經過 scriptcheck,請自行確認或用 live_wait_report 看頁面載入結果"

// skipCheckQuery:query 的 skip_check 是否為 true。
func skipCheckQuery(r *http.Request) bool {
	b, _ := strconv.ParseBool(r.URL.Query().Get("skip_check"))
	return b
}

func runScriptCheck(script map[string]any, sets scriptcheck.SetResolver) []scriptcheck.Issue {
	data, err := json.Marshal(script)
	if err != nil {
		return nil
	}
	issues, err := scriptcheck.Run(data, scriptcheck.Options{Sets: sets})
	if err != nil {
		return nil
	}
	return issues
}

func issueKey(i scriptcheck.Issue) string { return i.Rule + "|" + i.Message }

// evalCheck 比對寫入前後:回傳報告(新增的 error 在 Errors,其餘在 Warnings)。
func evalCheck(before, after map[string]any, sets scriptcheck.SetResolver) *liveCheck {
	rep := &liveCheck{Errors: []checkIssue{}, Warnings: []checkIssue{}}
	issues := runScriptCheck(after, sets)
	var beforeCount map[string]int
	for _, is := range issues {
		if is.Severity != scriptcheck.SeverityError {
			rep.Warnings = append(rep.Warnings, checkIssue{Issue: is})
			continue
		}
		if beforeCount == nil {
			beforeCount = map[string]int{}
			for _, b := range runScriptCheck(before, sets) {
				if b.Severity == scriptcheck.SeverityError {
					beforeCount[issueKey(b)]++
				}
			}
		}
		if k := issueKey(is); beforeCount[k] > 0 {
			beforeCount[k]--
			rep.Warnings = append(rep.Warnings, checkIssue{Issue: is, Existing: true})
			continue
		}
		rep.Errors = append(rep.Errors, checkIssue{Issue: is})
	}
	return rep
}

// checkError 把新增的 error 組成可行動的錯誤訊息。
func checkError(rep *liveCheck) error {
	var b strings.Builder
	fmt.Fprintf(&b, "腳本檢查器(scriptcheck)擋下這次寫入:新增了 %d 個 error,沒有寫入(版本沒變、頁面沒更新)。", len(rep.Errors))
	for i, e := range rep.Errors {
		if i >= 20 {
			fmt.Fprintf(&b, "\n…還有 %d 個", len(rep.Errors)-i)
			break
		}
		fmt.Fprintf(&b, "\n- [%s] %s:%s", e.Rule, e.Path, e.Message)
		if e.Fix != "" {
			fmt.Fprintf(&b, "(建議:%s)", e.Fix)
		}
	}
	b.WriteString("\n修好後重送;腳本暫時不完整、要硬寫時加 skip_check:true 略過檢查。")
	return badLiveCode("script_check_failed", "%s", b.String())
}

func badLiveCode(code, format string, a ...any) error {
	return liveFail(http.StatusBadRequest, code, format, a...)
}
