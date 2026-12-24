package scriptcheck

// 演員介面規則(依各演員 INTERFACE.md 的 interface-spec,由 ifacespec 內嵌):腳本用到的演員、props、動作、參數、目標是否被支援。
// 與 web/scripts/check-script-interface.mjs 同一份規範來源(web/scripts/gen-interface-spec.mjs 產生 ifacespec/spec.json)。
// 規範標 pending 的演員(改動中)略過;沒有 interface-spec 的演員只檢查名稱存在,不查 props/動作。
// 疑似打錯字時,Fix 會附「你是不是要寫 X」。

type ifaceRule struct {
	id, doc  string
	tags     []string
	severity Severity
}

func init() {
	for _, r := range []ifaceRule{
		{"unknown-actor", "cast 的 actor 名稱必須是真的有登記的演員", []string{"interface"}, SeverityError},
		{"removed-actor", "不能用已移除或已併入 browser 的演員(ai-float、devtools…),訊息附取代寫法", []string{"interface"}, SeverityError},
		{"unknown-prop", "cast.props 的鍵必須在該演員的規範內(propsOpen 的演員不查;browser 的 region 要合法)", []string{"interface"}, SeverityError},
		{"unknown-action", "步驟的動作(鍵)必須是 cast 裡某位演員會的動作", []string{"interface"}, SeverityError},
		{"ambiguous-action", "同一個動作有好幾位 cast 演員都會時,要用 on 指定", []string{"interface"}, SeverityError},
		{"unknown-action-param", "演員動作帶的參數(同一步的其他鍵)必須在該動作的規範內", []string{"interface"}, SeverityError},
		{"unknown-target", "focus / callout / spotlight 的目標名稱必須符合該演員規範的 targets", []string{"interface"}, SeverityError},
		{"unknown-stage-field", "舞台動作(card、callout、move…)帶的欄位必須是該舞台動作支援的欄位或共通欄位", []string{"interface"}, SeverityError},
		{"unknown-layout-key", "layout 步驟的鍵必須是支援的(rail、toolbar、inset、ms、place、beside、yield)", []string{"interface"}, SeverityError},
		{"deprecated-interface", "用了規範標為棄用的 props 或動作", []string{"interface"}, SeverityWarn},
		{"cast-shape", "cast 要是物件,每位演員要有 actor 字串,props 是物件、hidden 是布林、stack 只能是 free、place 是字串或物件", []string{"structure"}, SeverityError},
		{"cast-ref-exists", "步驟的 on / show / hide / move / focus / callout / spotlight / layout.place / stage.with 指到的 cast 代號必須存在", []string{"structure"}, SeverityError},
		{"scene-range-exists", "scenes[].from / to 必須是同一個互動點 demo 的項目 id,且 from 不在 to 後面", []string{"structure"}, SeverityError},
		{"scene-id-unique", "同一個互動點的場景 id 不可重複", []string{"structure"}, SeverityError},
		{"field-types", "常見欄位的型別(title、chapter、ms、wait、card、show/hide、move、layout 值、demo/scenes/options 是陣列…)", []string{"structure"}, SeverityError},
	} {
		r := r
		Register(Rule{ID: r.id, Doc: r.doc, Tags: r.tags, Severity: r.severity, Check: func(s *Script) []Issue { return analyze(s)[r.id] }})
	}
}
