package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"os"
	"strings"

	"github.com/tim72117/evoleap/internal/scriptcheck"
)

// script check:腳本靜態檢查(規則 + 標籤,見 internal/scriptcheck/README.md)。
// 只讀腳本,不開瀏覽器、不改任何資料。有 error 結束碼 1。

// listFlag 是可重複、也可用逗號分隔的旗標。
type listFlag []string

func (l *listFlag) String() string { return strings.Join(*l, ",") }
func (l *listFlag) Set(v string) error {
	for _, p := range strings.Split(v, ",") {
		if p = strings.TrimSpace(p); p != "" {
			*l = append(*l, p)
		}
	}
	return nil
}

// checkResult 是一份腳本的檢查結果。Error 是讀不到或不是腳本。
type checkResult struct {
	Source  string              `json:"source"`
	Issues  []scriptcheck.Issue `json:"issues"`
	Error   string              `json:"error,omitempty"`
	Skipped string              `json:"skipped,omitempty"`
}

type checkSummary struct {
	Scripts int `json:"scripts"`
	Errors  int `json:"errors"`
	Warns   int `json:"warns"`
	Failed  int `json:"failed"`
	Skipped int `json:"skipped"`
}

type checkSource struct {
	name  string
	load  func() ([]byte, error)
	quiet bool // -all:不是腳本的檔(例如音檔清單)略過,不算錯
}

func cmdScriptCheck(c *client, args []string) {
	fs := flag.NewFlagSet("script check", flag.ExitOnError)
	var paths, files, tags, skipTags, rules listFlag
	fs.Var(&paths, "path", "已發布腳本路徑,可重複或逗號分隔")
	fs.Var(&files, "file", "本機腳本檔,可重複或逗號分隔")
	all := fs.Bool("all", false, "正式站所有已發布腳本")
	draft := fs.Bool("draft", false, "-path 改讀草稿")
	fs.Var(&tags, "tags", "只跑這些標籤(逗號分隔);不給跑全部")
	fs.Var(&skipTags, "skip-tags", "排除這些標籤")
	fs.Var(&rules, "rules", "只跑這些規則 ID(逗號分隔)")
	list := fs.Bool("list", false, "列出所有規則與標籤")
	asJSON := fs.Bool("json", false, "機器可讀的 JSON 輸出")
	severity := fs.String("severity", "warn", "回報門檻:warn(全部)或 error(只報 error)")
	parse(fs, args)
	if *severity != "warn" && *severity != "error" {
		fatal("-severity 要是 error 或 warn")
	}
	if *list {
		listChecks(os.Stdout, *asJSON)
		return
	}
	opts := scriptcheck.Options{Tags: tags, SkipTags: skipTags, RuleIDs: rules, MinSeverity: scriptcheck.Severity(*severity)}
	if _, err := scriptcheck.Select(opts); err != nil {
		fatal("%v", err)
	}
	var sources []checkSource
	for _, f := range files {
		f := f
		sources = append(sources, checkSource{name: f, load: func() ([]byte, error) { return os.ReadFile(f) }})
	}
	for _, p := range paths {
		p := p
		target := "/api/scripts/" + escapePath(p)
		name := p
		if *draft {
			target = "/api/admin/script-drafts/" + escapePath(p)
			name = p + " (草稿)"
		}
		sources = append(sources, checkSource{name: name, load: func() ([]byte, error) { return c.raw("GET", target, nil) }})
	}
	if *all {
		var out struct {
			Paths []string `json:"paths"`
		}
		mustDo(c.do("GET", "/api/scripts", nil, &out))
		for _, p := range out.Paths {
			p := p
			sources = append(sources, checkSource{name: p, quiet: true, load: func() ([]byte, error) { return c.raw("GET", "/api/scripts/"+escapePath(p), nil) }})
		}
	}
	if len(sources) == 0 {
		fatal("要給 -path、-file 或 -all(-list 看規則與標籤)")
	}
	os.Exit(runScriptCheck(os.Stdout, sources, opts, *asJSON))
}

// runScriptCheck 逐份檢查並輸出,回傳結束碼(有 error 或讀取失敗 = 1)。
func runScriptCheck(w io.Writer, sources []checkSource, opts scriptcheck.Options, asJSON bool) int {
	var results []checkResult
	var sum checkSummary
	for _, src := range sources {
		r := checkResult{Source: src.name, Issues: []scriptcheck.Issue{}}
		data, err := src.load()
		if err == nil {
			var top map[string]json.RawMessage
			switch jerr := json.Unmarshal(data, &top); {
			case jerr != nil && src.quiet, jerr == nil && src.quiet && top["steps"] == nil && top["chapters"] == nil:
				r.Skipped = "不是腳本(沒有 steps)"
			case jerr != nil:
				err = fmt.Errorf("不是 JSON 物件:%v", jerr)
			default:
				var issues []scriptcheck.Issue
				if issues, err = scriptcheck.Run(data, opts); err == nil {
					r.Issues = issues
				}
			}
		}
		switch {
		case err != nil:
			r.Error = err.Error()
			sum.Failed++
		case r.Skipped != "":
			sum.Skipped++
		default:
			sum.Scripts++
			for _, is := range r.Issues {
				if is.Severity == scriptcheck.SeverityError {
					sum.Errors++
				} else {
					sum.Warns++
				}
			}
		}
		results = append(results, r)
	}
	if asJSON {
		enc := json.NewEncoder(w)
		enc.SetEscapeHTML(false)
		enc.SetIndent("", "  ")
		_ = enc.Encode(map[string]any{"results": results, "summary": sum})
	} else {
		for _, r := range results {
			switch {
			case r.Error != "":
				fmt.Fprintf(w, "✗ %s  讀取失敗:%s\n", r.Source, r.Error)
			case r.Skipped != "":
				continue
			case len(r.Issues) == 0:
				fmt.Fprintf(w, "✓ %s\n", r.Source)
			default:
				fmt.Fprintf(w, "✗ %s\n", r.Source)
				for _, is := range r.Issues {
					fmt.Fprintf(w, "  [%s] %s  %s\n      %s\n", is.Severity, is.Rule, is.Path, is.Message)
					if is.Fix != "" {
						fmt.Fprintf(w, "      修法:%s\n", is.Fix)
					}
				}
			}
		}
		fmt.Fprintf(w, "共 %d 份腳本:%d 個 error、%d 個 warn", sum.Scripts, sum.Errors, sum.Warns)
		if sum.Failed > 0 {
			fmt.Fprintf(w, "、%d 份讀取失敗", sum.Failed)
		}
		if sum.Skipped > 0 {
			fmt.Fprintf(w, "(略過 %d 個非腳本檔)", sum.Skipped)
		}
		fmt.Fprintln(w)
	}
	if sum.Errors > 0 || sum.Failed > 0 {
		return 1
	}
	return 0
}

func listChecks(w io.Writer, asJSON bool) {
	type ruleInfo struct {
		ID       string               `json:"id"`
		Doc      string               `json:"doc"`
		Tags     []string             `json:"tags"`
		Severity scriptcheck.Severity `json:"severity"`
	}
	var rs []ruleInfo
	for _, r := range scriptcheck.Rules() {
		rs = append(rs, ruleInfo{r.ID, r.Doc, r.Tags, r.Severity})
	}
	if asJSON {
		enc := json.NewEncoder(w)
		enc.SetEscapeHTML(false)
		enc.SetIndent("", "  ")
		_ = enc.Encode(map[string]any{"rules": rs, "tags": scriptcheck.Tags()})
		return
	}
	fmt.Fprintln(w, "規則:")
	for _, r := range rs {
		fmt.Fprintf(w, "  %-32s [%s] (%s)  %s\n", r.ID, r.Severity, strings.Join(r.Tags, ","), r.Doc)
	}
	fmt.Fprintln(w, "標籤(面向):")
	for _, t := range scriptcheck.Tags() {
		fmt.Fprintf(w, "  %-12s %s(%d 條規則)\n", t.Name, t.Doc, len(t.Rules))
	}
}
