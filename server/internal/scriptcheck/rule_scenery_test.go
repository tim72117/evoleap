package scriptcheck

import (
	"bytes"
	"encoding/json"
	"os"
	"os/exec"
	"slices"
	"strings"
	"testing"
)

// sceneryCases:ok 是預期通過;其餘要報錯。和前端比對的測試用同一批。
var sceneryCases = []struct {
	spec string
	ok   bool
}{
	{`{"set":"park"}`, true},
	{`{"set":"park@1"}`, true},
	{`{"set":"bobo-home@1","mood":"evening"}`, true},
	{`{"set":"park@01"}`, false},
	{`{"set":"classroom","mood":"night","fade":0,"blur":0}`, true},
	{`{"set":"park","mood":null,"fade":null,"blur":20,"objects":null,"scatter":null}`, true},
	{`{"objects":{"leaf":{"svg":"<circle r=\"4\"/>","motion":[{"do":"fall","speed":80}]}},"scatter":[{"object":"leaf","count":3,"y":[0,"ground"]}]}`, true},
	{`{"objects":{"leaf":{"svg":"<rect fill=\"url(#g)\"/>"}},"scatter":[{"object":["leaf"],"every":200,"depth":[0,100],"scale":1,"jitter":0.5,"seed":3,"flip":true}]}`, true},
	{`null`, false},
	{`"park"`, false},
	{`["park"]`, false},
	{`{}`, false},
	{`{"set":"prak"}`, false},
	{`{"set":null}`, false},
	{`{"set":"park","mood":"noon"}`, false},
	{`{"set":"park","opacity":1}`, false},
	{`{"set":"park","fade":2,"blur":-1}`, false},
	{`{"set":"park","fade":"0.5"}`, false},
	{`{"scatter":[]}`, false},
	{`{"scatter":[{"object":"x","count":1}]}`, false},
	{`{"set":"park","scatter":[{"object":"nothing","count":1}]}`, false},
	{`{"set":"park","scatter":[{"count":1}]}`, false},
	{`{"set":"park","scatter":[{"object":[],"count":0}]}`, false},
	{`{"objects":{"a":{"svg":"<g/>"}},"scatter":[{"object":"a"}]}`, false},
	{`{"objects":{"a":{"svg":"<g/>"}},"scatter":[{"object":"a","count":1,"every":100}]}`, false},
	{`{"objects":{"a":{"svg":"<g/>"}},"scatter":[{"object":"a","count":201}]}`, false},
	{`{"objects":{"a":{"svg":"<g/>"}},"scatter":[{"object":"a","count":1.5}]}`, false},
	{`{"objects":{"a":{"svg":"<g/>"}},"scatter":[{"object":"a","every":5}]}`, false},
	{`{"objects":{"a":{"svg":"<g/>"}},"scatter":[{"object":"a","count":1,"x":[5,5],"depth":-100000,"scale":0,"jitter":2,"seed":0.5,"speed":1}]}`, false},
	{`{"objects":{"a":{"svg":"<g/>"}},"scatter":[{"object":"a","count":1,"y":[0,"ground"]}]}`, false},
	{`{"objects":{"a":{"svg":"<g/>"}},"scatter":[{"object":"a","count":1,"y":[9,1]}]}`, false},
	{`{"objects":{"a":{"svg":"<g/>","motion":[{"do":"fall"}]}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"","width":-1,"color":"red"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<g/>","motion":[{"do":"spin"},{"do":"drift"},{"do":"sway","period":0},{"do":"bob","amp":"big","angle":1}]}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<g/>","motion":[{"do":"drift","speed":[5,1]},{}]}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<image href=\"a.png\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<script>1</script>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<g/onclick=x>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<rect fill=\"url(https://a/b)\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<rect fill=\"url('#g')\"/>"}},"scatter":[{"object":"a","count":1}]}`, true},
	{`{"objects":{"a":{"svg":"<rect fill='url(\"#g\")'/>"}},"scatter":[{"object":"a","count":1}]}`, true},
	{`{"objects":{"a":{"svg":"<rect fill=\"url(\"#g\")\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<rect fill=\"url( '#g' )\"/>"}},"scatter":[{"object":"a","count":1}]}`, true},
	{`{"objects":{"a":{"svg":"<rect fill=\"url('https://a/b')\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<rect fill=\"url(\"//a/b\")\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<rect fill=\"url(a.png#g)\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<rect fill=\"url(#g) url(x)\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"set":"park","objects":"x"}`, false},
	{`{"set":"park","objects":["x"]}`, false},
	{`{"set":"park","scatter":"x"}`, false},
	{`{"set":"park","scatter":[null,1]}`, false},
	{`{"objects":{"a":null},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<g/>","motion":{"do":"fall"}}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<g/>","motion":"fall"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<g/>","motion":[null,"x",{"do":"toString"}]}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<g/>"}},"scatter":[{"object":5,"count":1},{"object":"toString","count":1}]}`, false},
	{`{"set":"park","objects":{"a":{"svg":"<foreignObject/>"}}}`, false},
	{`{"objects":{"a":{"svg":"<rect style=\"fill:url&#40;https://a/b)\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<rect style=\"fill:url&lpar;https://a/b)\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<rect style=\"mask-image:&#117;rl(https://a/b)\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<rect fill=\"url&#40;https://a/b)\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<rect style=\"fill:u\\72l(https://a/b)\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<rect mask=\"u\\72l(https://a/b)\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<rect style=\"mask:image-set('a.png' 1x)\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<rect style=\"fill:url(/**/https://a/b)\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<rect style=\"position:fixed\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<rect class=\"x\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<g data-t=\"x\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<rect x=\"1\"y=\"2\"/>"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<rect x=\"1\""}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<!--a-->"}},"scatter":[{"object":"a","count":1}]}`, false},
	{`{"objects":{"a":{"svg":"<linearGradient id=\"g\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" stop-color=\"rgb(1,2,3)\"/></linearGradient><path d=\"M0 0\" fill=\"url(#g)\" transform=\"translate (1 2) rotate(3)\" style=\"opacity:.5; filter: blur(2px);\"/><text x=\"0\" y=\"0\">a &lt; b (c)</text>"}},"scatter":[{"object":"a","count":1}]}`, true},
}

func TestScenery(t *testing.T) {
	for _, c := range sceneryCases {
		got := runRule(t, []byte(`{"scenery":`+c.spec+`,"cast":{},"steps":[]}`), "scenery-valid")
		if c.ok != (len(got) == 0) {
			t.Errorf("%s:預期通過=%v,結果 %v", c.spec, c.ok, got)
		}
	}
	if got := runRule(t, []byte(`{"cast":{},"steps":[]}`), "scenery-valid"); len(got) != 0 {
		t.Errorf("沒寫 scenery 不該有結果:%v", got)
	}
}

// 同一批案例交給前端的 resolveScenery,錯誤訊息要一樣(順序不比)。沒有 web/、node,或 node 太舊(不能 import .ts)時略過。
// 括號很多、函式名和括號間有空白:兩邊要同一個結果(badSVGValue 只往回看函式名)。
func init() {
	for _, v := range []struct {
		value string
		ok    bool
	}{
		{strings.Repeat("scale(1)", 300), false},
		{strings.Repeat("scale (1) ", 256), true},
		{"evil (1)", false},
		{"(1)", false},
	} {
		spec, _ := json.Marshal(map[string]any{"objects": map[string]any{"a": map[string]any{"svg": `<rect transform="` + v.value + `"/>`}}, "scatter": []any{map[string]any{"object": "a", "count": 1}}})
		sceneryCases = append(sceneryCases, struct {
			spec string
			ok   bool
		}{string(spec), v.ok})
	}
}

func TestSceneryMatchesFrontend(t *testing.T) {
	script := "../../../web/scripts/scenery-errors.mjs"
	if _, err := os.Stat(script); err != nil {
		t.Skip("沒有 web/ 目錄,略過前後端比對")
	}
	node, err := exec.LookPath("node")
	if err != nil {
		t.Skip("沒有 node,略過前後端比對")
	}
	specs := make([]json.RawMessage, len(sceneryCases))
	for i, c := range sceneryCases {
		specs[i] = json.RawMessage(c.spec)
	}
	in, err := json.Marshal(specs)
	if err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command(node, script)
	var out, stderr bytes.Buffer
	cmd.Stdin, cmd.Stdout, cmd.Stderr = bytes.NewReader(in), &out, &stderr
	if err := cmd.Run(); err != nil {
		if strings.Contains(stderr.String(), "ERR_UNKNOWN_FILE_EXTENSION") {
			t.Skip("node 版本不能直接 import .ts,略過前後端比對")
		}
		t.Fatalf("前端檢查失敗:%v\n%s", err, stderr.String())
	}
	var front []string
	if err := json.Unmarshal(out.Bytes(), &front); err != nil || len(front) != len(sceneryCases) {
		t.Fatalf("前端輸出不對:%v %s", err, out.String())
	}
	parts := func(s string) []string {
		p := strings.Split(strings.TrimPrefix(s, "腳本的 scenery:"), ";")
		slices.Sort(p)
		return p
	}
	for i, c := range sceneryCases {
		var v any
		if err := json.Unmarshal([]byte(c.spec), &v); err != nil {
			t.Fatal(err)
		}
		if a, b := parts(strings.Join(sceneryErrors(v, (&Script{}).sceneSet), ";")), parts(front[i]); !slices.Equal(a, b) {
			t.Errorf("%s\n  後端:%q\n  前端:%q", c.spec, a, b)
		}
	}
}

func TestSceneryStepRule(t *testing.T) {
	check := func(script string) []string {
		issues, err := Run([]byte(script), Options{RuleIDs: []string{"scenery-valid"}})
		if err != nil {
			t.Fatal(err)
		}
		var out []string
		for _, i := range issues {
			out = append(out, i.Path+" "+i.Message)
		}
		return out
	}
	for _, ok := range []string{
		`{"steps":[{"scenery":{"set":"park"}},{"scenery":{"mood":"night"}},{"scenery":false},{"scenery":{"set":"classroom"}}]}`,
		`{"scenery":{"set":"park"},"steps":[{"checkpoint":"x","demo":[{"id":"a","do":{"scenery":{"set":null,"scatter":[{"object":"x","count":1}],"objects":{"x":{"svg":"<g/>"}}}}}],"scenes":[{"id":"s","from":"a","to":"a","initial":[{"scenery":{"mood":"night"}}]}]}]}`,
		`{"chapters":[{"id":"c","scenes":[{"id":"s","scenery":{"set":"park"},"content":[{"id":"a"}]},{"id":"t","scenery":{"mood":"night"},"content":[{"id":"b"}]}]}]}`,
	} {
		if got := check(ok); len(got) != 0 {
			t.Errorf("%s\n不該有問題:%v", ok, got)
		}
	}
	if got := check(`{"scenery":{"set":"park"},"steps":[{"scenery":{"mood":"night"},"mid":true},{"wait":1}]}`); len(got) != 0 {
		t.Errorf("mid 接著下一步不該有問題:%v", got)
	}
	for script, want := range map[string]string{
		`{"scenery":{"set":"park"},"steps":[{"wait":1},{"scenery":{"mood":"night"},"mid":true}]}`:                                            "不能是最後一步",
		`{"scenery":{"set":"park"},"steps":[{"scenery":{"mood":"night"},"mid":true},{"scenery":{"mood":"day"},"mid":true}]}`:                 "不能是最後一步",
		`{"scenery":{"set":"park"},"steps":[{"scenery":{"mood":"night"},"mid":"yes"},{"wait":1}]}`:                                           "只能是 true 或 false",
		`{"scenery":{"set":"park"},"steps":[{"checkpoint":"x","demo":[{"id":"a","do":[{"scenery":{"mood":"night"},"mid":true}]}]}]}`:         "只能寫在主時間軸",
		`{"scenery":{"set":"park"},"steps":[{"checkpoint":"x","options":[{"steps":[{"scenery":{"mood":"night"},"mid":true},{"wait":1}]}]}]}`: "只能寫在主時間軸",
		`{"steps":[{"scenery":{"mood":"night"}}]}`:                                                        "要寫 set",
		`{"scenery":{"set":"park"},"steps":[{"scenery":false},{"scenery":{"mood":"night"}}]}`:             "要寫 set",
		`{"scenery":{"set":"park"},"steps":[{"scenery":{"mood":"noon"}}]}`:                                "找不到色調「noon」",
		`{"chapters":[{"id":"c","scenes":[{"id":"s","scenery":{"set":"prak"},"content":[{"id":"a"}]}]}]}`: "找不到場景組「prak」",
	} {
		if got := check(script); len(got) == 0 || !strings.Contains(got[0], want) {
			t.Errorf("%s\n要有「%s」,得到 %v", script, want, got)
		}
	}
}
