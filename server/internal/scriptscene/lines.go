// lines.go:章節格式 content 項目的台詞清單 lines[],依時間順序寫「誰說什麼、誰做什麼」。
//
//	{ "who": "narrator", "text": "…" }                    一句話(任何人、任何呈現方式都是同一種行)
//	{ "who": "web", "do": { "site": "x" } }               一個動作(沒有 who = 舞台動作)
//
// 行的通用屬性:via(呈現方式)、voice(是否發音)、at / with(時間)、re(回應上一句送出的話)、ms。
// via 與 voice 沒寫時取頂層 speakers.<who> 的預設;voice 兩邊都沒寫是 false。via:
//
//	narration  旁白(字幕);一個項目最多一句
//	send       送進 to 指定的演員(打字送出,並產生試玩按鈕);label、key、play:false(只列選單不自動送)
//	(其他)     演員自己講:若上一句是送給他的,就是回應;否則是演員的 say 動作
//
// re:"reply" = 這個動作是收到後的回應過程;re:"done" = 回應完成後的畫面。
// 時間:at 省略時接在上一個有時間的行後面(上一行是 send 隔 7000ms,否則 800ms,第一行 0);with:true 同時。
// 載入時降成播放器原本的結構(say、do、cast.<演員>.props.asks)。前端對應 sceneNormalize.ts 的 lowerLines。
package scriptscene

import (
	"fmt"
	"maps"
	"reflect"
	"slices"
)

const (
	gapSend  = 7000
	gapOther = 800
	whenFab  = ".af-fab"
	// 只在 ExpandForEdit 的結果裡出現,Collapse 用完拿掉
	linedMark = "_lined"    // 項目原本寫 lines
	menuMark  = "_lineMenu" // 場景的試玩選單是由台詞產生的
	keysMark  = "_lineKeys" // 由台詞產生的提示詞代號:{演員:{代號:true}}
)

type obj = map[string]any

func num(v any) (float64, bool) {
	switch n := v.(type) {
	case float64:
		return n, true
	case int:
		return float64(n), true
	}
	return 0, false
}

// speakerProp 取行上的屬性,沒寫用 speakers.<who> 的預設。
func speakerProp(speakers, line obj, key string) any {
	if v, ok := line[key]; ok {
		return v
	}
	who, _ := line["who"].(string)
	d, _ := speakers[who].(obj)
	return d[key]
}

type lowered struct {
	speakers obj
	asks     map[string]obj      // 演員 → 代號 → ask
	scene    map[string][]string // 場景 id → 本場景送出的代號(依出現順序)
	actor    map[string]string   // 場景 id → 接收的演員
	cast     obj                 // 走位檢查演員名稱用(nil = 不檢查)
	block    *blockState
}

func newLowered(speakers obj) *lowered {
	return &lowered{speakers: speakers, asks: map[string]obj{}, scene: map[string][]string{}, actor: map[string]string{}, block: newBlockState(obj{})}
}

// lowerItem 把一個項目的 lines 降成 say、do 與 asks;沒寫 lines 原樣回傳。
func lowerItem(item obj, sceneID string, out *lowered, mark bool) (obj, error) {
	raw, has := item["lines"]
	if !has {
		return item, nil
	}
	id, _ := item["id"].(string)
	lines, ok := raw.([]any)
	if !ok {
		return nil, fmt.Errorf("項目「%s」的 lines 必須是陣列", id)
	}
	for _, k := range []string{"do", "say"} {
		if _, dup := item[k]; dup {
			return nil, fmt.Errorf("項目「%s」的 lines 和 %s 不能同時寫", id, k)
		}
	}
	flat := maps.Clone(item)
	delete(flat, "lines")
	do, spoken, muted := []any{}, []any{}, []any{}
	var ask obj
	to := ""
	var askAt, replyAt, prevAt, prevGap float64
	first, sends := true, 0
	timeOf := func(l obj) float64 {
		at, ok := num(l["at"])
		switch {
		case ok:
		case l["with"] == true:
			at = prevAt
		case first:
			at = 0
		default:
			at = prevAt + prevGap
		}
		first, prevAt, prevGap = false, at, gapOther
		return at
	}
	push := func(key string, v any) {
		list, _ := ask[key].([]any)
		ask[key] = append(list, v)
	}
	for i, x := range lines {
		l, ok := x.(obj)
		if !ok {
			return nil, fmt.Errorf("項目「%s」的 lines 第 %d 行必須是物件", id, i+1)
		}
		bad := func(msg string) error { return fmt.Errorf("項目「%s」的 lines 第 %d 行%s", id, i+1, msg) }
		if delta, ok := l["blocking"]; ok {
			for k := range l {
				if k != "blocking" && k != "at" && k != "with" && k != "ms" {
					return nil, bad(fmt.Sprintf("是走位行,不能寫 %s", k))
				}
			}
			acts, err := out.block.apply(delta, out.cast, fmt.Sprintf("項目「%s」的 lines 第 %d 行", id, i+1))
			if err != nil {
				return nil, err
			}
			step := out.block.layout()
			if ms, ok := l["ms"]; ok {
				step["layout"].(obj)["ms"] = ms
			}
			at := timeOf(l)
			step["at"] = at
			if mark {
				step[blockMark] = delta
			}
			do = append(do, step)
			for _, x := range acts {
				a := x.(obj)
				a["at"] = at
				if mark {
					a[blockStateMark] = true
				}
				do = append(do, a)
			}
			continue
		}
		who, _ := l["who"].(string)
		re, _ := l["re"].(string)
		text, isText := l["text"].(string)
		via, _ := speakerProp(out.speakers, l, "via").(string)
		voice := speakerProp(out.speakers, l, "voice") == true
		if isText && via == "narration" {
			if _, dup := flat["say"]; dup {
				return nil, bad("是第二句旁白:一個項目只能有一句,請拆成兩個項目")
			}
			flat["say"] = text
			if !voice {
				flat["voice"] = false
			}
			continue
		}
		if isText && via == "send" {
			target, _ := speakerProp(out.speakers, l, "to").(string)
			if text == "" || target == "" {
				return nil, bad("要送出,需要非空的 text 與 to(接收的演員)")
			}
			sends++
			key, _ := l["key"].(string)
			if key == "" {
				key = fmt.Sprintf("%s-p%d", id, sends)
			}
			if out.asks[target] == nil {
				out.asks[target] = obj{}
			}
			if _, dup := out.asks[target][key]; dup {
				return nil, bad(fmt.Sprintf("的代號「%s」重複", key))
			}
			label, _ := l["label"].(string)
			if label == "" {
				r := []rune(text)
				label = string(r[:min(len(r), 20)])
			}
			ask = obj{"prompt": text, "label": label, "autoApply": true, "when": whenFab}
			if extra, ok := l["ask"].(obj); ok {
				maps.Copy(ask, extra)
			}
			for _, k := range []string{"autoApply", "when"} {
				if v, ok := l[k]; ok {
					ask[k] = v
				}
			}
			out.asks[target][key] = ask
			out.scene[sceneID] = append(out.scene[sceneID], key)
			out.actor[sceneID] = target
			to = target
			if l["play"] != false {
				askAt = timeOf(l)
				prevGap, replyAt = gapSend, askAt
				do = append(do, obj{"aiSend": key, "at": askAt, "on": target})
				if voice {
					spoken = append(spoken, obj{"text": text, "at": askAt, "who": who})
				}
			}
			continue
		}
		var step obj
		if isText {
			step = obj{"say": text}
			if who != "" && who == to && via != "say" && re == "" {
				re = "reply"
			}
		} else {
			m, ok := l["do"].(obj)
			if !ok {
				return nil, bad("要寫 text(一句話)或 do(動作)")
			}
			step = maps.Clone(m)
		}
		if re != "" {
			if ask == nil {
				return nil, bad("寫了 re,前面要有送出的話")
			}
			if ms, ok := l["ms"]; ok {
				step["ms"] = ms
			}
			switch re {
			case "reply":
				push("reply", step)
				if isText && voice {
					spoken = append(spoken, obj{"text": text, "at": replyAt, "who": who})
				}
				ms, _ := num(step["ms"])
				replyAt += ms
			case "done":
				if who != "" {
					step["on"] = who
				}
				push("result", step)
			default:
				return nil, bad("的 re 只能是 reply 或 done")
			}
			continue
		}
		if who != "" {
			step["on"] = who
		}
		if ms, ok := l["ms"]; ok {
			step["ms"] = ms
		}
		at := timeOf(l)
		step["at"] = at
		do = append(do, step)
		if isText && voice {
			spoken = append(spoken, obj{"text": text, "at": at, "who": who})
		}
		if own, set := l["voice"]; isText && set && own == false {
			muted = append(muted, text)
		}
	}
	flat["do"] = do
	if len(spoken) > 0 {
		flat["spoken"] = spoken
	}
	if len(muted) > 0 {
		flat["muted"] = muted
	}
	if mark {
		flat[linedMark] = true
	}
	return flat, nil
}

// menuTarget 回場景進場動作清單所在:有 entry.flow 用它,否則 initial。set 會複製後寫回 sc。
func menuTarget(sc obj) (list []any, set func([]any)) {
	if e, ok := sc["entry"].(obj); ok {
		if flow, ok := e["flow"].([]any); ok {
			return flow, func(v []any) { n := maps.Clone(e); n["flow"] = v; sc["entry"] = n }
		}
	}
	list, _ = sc["initial"].([]any)
	return list, func(v []any) { sc["initial"] = v }
}

func hasMenu(sc obj) bool {
	list, _ := menuTarget(sc)
	init, _ := sc["initial"].([]any)
	for _, x := range append(slices.Clone(list), init...) {
		if m, ok := x.(obj); ok && m["asksOn"] != nil {
			return true
		}
	}
	return false
}

func menuStep(keys []string, actor string) obj {
	ids := make([]any, len(keys))
	for i, k := range keys {
		ids[i] = k
	}
	return obj{"asksOn": ids, "on": actor}
}

// finishLines 把產生的提示詞掛回 cast、補上可互動場景的試玩選單、填課程頁的提示詞。
func finishLines(out obj, scenes []any, l *lowered, mark bool) error {
	for _, x := range scenes {
		sc := x.(obj)
		id, _ := sc["id"].(string)
		if keys := l.scene[id]; len(keys) > 0 && sc["interact"] == true && !hasMenu(sc) {
			list, set := menuTarget(sc)
			set(append(slices.Clone(list), menuStep(keys, l.actor[id])))
			if mark {
				sc[menuMark] = true
			}
		}
	}
	if len(l.asks) > 0 {
		cast, ok := out["cast"].(obj)
		if !ok {
			return fmt.Errorf("有送出的台詞,但腳本沒有 cast")
		}
		cast = maps.Clone(cast)
		marks := obj{}
		for actor, asks := range l.asks {
			entry, ok := cast[actor].(obj)
			if !ok {
				return fmt.Errorf("台詞的接收者「%s」不在 cast 裡", actor)
			}
			entry = maps.Clone(entry)
			props, _ := entry["props"].(obj)
			if props = maps.Clone(props); props == nil {
				props = obj{}
			}
			all, _ := props["asks"].(obj)
			if all = maps.Clone(all); all == nil {
				all = obj{}
			}
			keys := obj{}
			for k, v := range asks {
				if _, dup := all[k]; dup {
					return fmt.Errorf("代號「%s」同時寫在場景台詞和 cast.%s.props.asks", k, actor)
				}
				all[k], keys[k] = v, true
			}
			props["asks"] = all
			entry["props"] = props
			cast[actor] = entry
			marks[actor] = keys
		}
		out["cast"] = cast
		if mark {
			out[keysMark] = marks
		}
	}
	if !mark {
		delete(out, "speakers")
	}
	fillPagePrompts(out, l)
	return nil
}

// eachStage 改寫 page.stages(複製後)。
func eachStage(out obj, fn func(st obj) obj) {
	page, ok := out["page"].(obj)
	if !ok {
		return
	}
	stages, ok := page["stages"].([]any)
	if !ok {
		return
	}
	stages = slices.Clone(stages)
	for i, x := range stages {
		if st, ok := x.(obj); ok {
			stages[i] = fn(maps.Clone(st))
		}
	}
	page = maps.Clone(page)
	page["stages"] = stages
	out["page"] = page
}

// fillPagePrompts 讓 page.stages[].promptsFrom(場景 id)帶入該場景送出的話。
func fillPagePrompts(out obj, l *lowered) {
	eachStage(out, func(st obj) obj {
		if from, _ := st["promptsFrom"].(string); from != "" {
			texts := []any{}
			for _, k := range l.scene[from] {
				texts = append(texts, l.asks[l.actor[from]][k].(obj)["prompt"])
			}
			st["prompts"] = texts
		}
		return st
	})
}

// raiser 把 say、do 與 asks 收回 lines(lowerItem 的反向)。
type raiser struct {
	speakers obj
	cast     obj
	allow    func(actor, key string) bool
	used     map[string]map[string]bool
	scenes   map[string][]string
	actors   map[string]string
}

func newRaiser(speakers, cast obj, allow func(string, string) bool) *raiser {
	return &raiser{speakers: speakers, cast: cast, allow: allow, used: map[string]map[string]bool{}, scenes: map[string][]string{}, actors: map[string]string{}}
}

// who 找用某種呈現方式的說話者(依代號排序取第一個)。
func (r *raiser) who(via string) string {
	for _, k := range slices.Sorted(maps.Keys(r.speakers)) {
		if m, _ := r.speakers[k].(obj); m["via"] == via {
			return k
		}
	}
	return ""
}

// setVoice 只在和說話者預設不同時寫在行上。
func (r *raiser) setVoice(line obj, voice bool) {
	if (speakerProp(r.speakers, obj{"who": line["who"]}, "voice") == true) != voice {
		line["voice"] = voice
	}
}

func (r *raiser) ask(actor, key string) obj {
	e, _ := r.cast[actor].(obj)
	p, _ := e["props"].(obj)
	all, _ := p["asks"].(obj)
	a, _ := all[key].(obj)
	return a
}

// sendLines 產生送出的那一行與它的回應、完成畫面。head 帶時間屬性。
func (r *raiser) sendLines(actor, key, sceneID string, ask, head obj, spoken map[string]bool) []any {
	if r.used[actor] == nil {
		r.used[actor] = map[string]bool{}
	}
	r.used[actor][key] = true
	r.scenes[sceneID] = append(r.scenes[sceneID], key)
	r.actors[sceneID] = actor
	who := r.who("send")
	head["who"], head["key"] = who, key
	head["text"], head["label"] = ask["prompt"], ask["label"]
	if d, _ := r.speakers[who].(obj); d["to"] != actor {
		head["to"] = actor
	}
	if d, _ := r.speakers[who].(obj); d["via"] != "send" {
		head["via"] = "send"
	}
	text, _ := ask["prompt"].(string)
	r.setVoice(head, spoken[text])
	extra := obj{}
	for k, v := range ask {
		switch k {
		case "prompt", "label", "reply", "result":
		case "autoApply":
			if v != true {
				head[k] = v
			}
		case "when":
			if v != whenFab {
				head[k] = v
			}
		default:
			extra[k] = v
		}
	}
	if len(extra) > 0 {
		head["ask"] = extra
	}
	out := []any{head}
	reply, _ := ask["reply"].([]any)
	for _, x := range reply {
		step, _ := x.(obj)
		rest := maps.Clone(step)
		line := obj{"who": actor}
		if ms, ok := rest["ms"]; ok {
			line["ms"] = ms
			delete(rest, "ms")
		}
		if t, ok := rest["say"].(string); ok && len(rest) == 1 {
			line["text"] = t
			r.setVoice(line, spoken[t])
		} else {
			line["do"], line["re"] = rest, "reply"
		}
		out = append(out, line)
	}
	result, _ := ask["result"].([]any)
	for _, x := range result {
		m, _ := x.(obj)
		rest := maps.Clone(m)
		line := obj{"re": "done"}
		if on, ok := rest["on"].(string); ok {
			line["who"] = on
			delete(rest, "on")
		}
		if ms, ok := rest["ms"]; ok {
			line["ms"] = ms
			delete(rest, "ms")
		}
		line["do"] = rest
		out = append(out, line)
	}
	return out
}

func (r *raiser) item(item obj, sceneID string) obj {
	do, hasDo := item["do"].([]any)
	say, hasSay := item["say"].(string)
	if !hasDo && !hasSay {
		return item
	}
	spoken := map[string]bool{}
	list, _ := item["spoken"].([]any)
	for _, x := range list {
		if m, ok := x.(obj); ok {
			t, _ := m["text"].(string)
			spoken[t] = true
		}
	}
	muted := map[string]bool{}
	silent, _ := item["muted"].([]any)
	for _, x := range silent {
		t, _ := x.(string)
		muted[t] = true
	}
	lines := []any{}
	if hasSay {
		line := obj{"who": r.who("narration"), "text": say}
		r.setVoice(line, item["voice"] != false)
		lines = append(lines, line)
	}
	var prevAt, prevGap float64
	first := true
	timing := func(line obj, at float64) {
		auto := 0.0
		if !first {
			auto = prevAt + prevGap
		}
		switch {
		case at == auto:
		case !first && at == prevAt:
			line["with"] = true
		default:
			line["at"] = at
		}
		first, prevAt, prevGap = false, at, gapOther
	}
	for _, x := range do {
		a, ok := x.(obj)
		if !ok {
			lines = append(lines, x)
			continue
		}
		at, has := num(a["at"])
		if a[blockStateMark] == true {
			continue
		}
		if delta, ok := a[blockMark]; ok {
			line := obj{"blocking": delta}
			if l, _ := a["layout"].(obj); l["ms"] != nil {
				line["ms"] = l["ms"]
			}
			if has {
				timing(line, at)
			}
			lines = append(lines, line)
			continue
		}
		key, isSend := a["aiSend"].(string)
		actor, _ := a["on"].(string)
		if isSend && has && len(a) == 3 && actor != "" && r.allow(actor, key) && !r.used[actor][key] {
			if ask := r.ask(actor, key); ask != nil {
				head := obj{}
				timing(head, at)
				prevGap = gapSend
				lines = append(lines, r.sendLines(actor, key, sceneID, ask, head, spoken)...)
				continue
			}
		}
		rest := maps.Clone(a)
		delete(rest, "at")
		line := obj{}
		if actor != "" {
			line["who"] = actor
			delete(rest, "on")
		}
		if ms, ok := rest["ms"]; ok {
			line["ms"] = ms
			delete(rest, "ms")
		}
		if text, ok := rest["say"].(string); ok && actor != "" && len(rest) == 1 {
			line["text"], line["via"] = text, "say"
			if muted[text] {
				line["voice"] = false
			} else if spoken[text] {
				line["voice"] = true
			}
		} else {
			line["do"] = rest
		}
		if has {
			timing(line, at)
		}
		lines = append(lines, line)
	}
	out := maps.Clone(item)
	for _, k := range []string{"do", "say", "voice", "spoken", "muted", linedMark} {
		delete(out, k)
	}
	out["lines"] = lines
	return out
}

// dropMenu 拿掉和自動產生結果一樣的試玩選單。
func (r *raiser) dropMenu(sc obj) {
	id, _ := sc["id"].(string)
	keys := r.scenes[id]
	if sc[menuMark] == true { // 由台詞產生的:整個拿掉,之後載入再產生
		delete(sc, menuMark)
		list, set := menuTarget(sc)
		if n := len(list); n > 0 {
			if m, ok := list[n-1].(obj); ok && m["asksOn"] != nil {
				set(slices.Clone(list[:n-1]))
			}
		}
		return
	}
	if len(keys) == 0 || sc["interact"] != true {
		return
	}
	list, set := menuTarget(sc)
	if n := len(list); n > 0 && reflect.DeepEqual(list[n-1], menuStep(keys, r.actors[id])) {
		set(slices.Clone(list[:n-1]))
		if hasMenu(sc) { // 別處還有選單:拿掉後不會自動補,放回去
			set(list)
		}
	}
}

// cleanCast 把收成台詞的代號從 cast 拿掉。
func (r *raiser) cleanCast(cast obj) obj {
	cast = maps.Clone(cast)
	for actor, keys := range r.used {
		e, _ := cast[actor].(obj)
		p, _ := e["props"].(obj)
		a, ok := p["asks"].(obj)
		if !ok {
			continue
		}
		entry, props, all := maps.Clone(e), maps.Clone(p), maps.Clone(a)
		for k := range keys {
			delete(all, k)
		}
		if len(all) == 0 {
			delete(props, "asks")
		} else {
			props["asks"] = all
		}
		entry["props"] = props
		cast[actor] = entry
	}
	return cast
}

// written 記下整組換過的 lines 裡宣告的代號:它們以 lines 為準,cast 裡的舊版本要拿掉。
func (r *raiser) written(item obj, sceneID string) {
	low := newLowered(r.speakers)
	if _, err := lowerItem(item, sceneID, low, false); err != nil {
		return // 寫錯的 lines 之後展開時會報
	}
	for actor, asks := range low.asks {
		if r.used[actor] == nil {
			r.used[actor] = map[string]bool{}
		}
		for k := range asks {
			r.used[actor][k] = true
		}
		r.actors[sceneID] = actor
	}
	r.scenes[sceneID] = append(r.scenes[sceneID], low.scene[sceneID]...)
}

// keepUnplayed 把只列在選單、沒有送出的代號寫在第一個列出它的場景(play:false)。
func (r *raiser) keepUnplayed(scenes []obj, actor, key string) {
	ask := r.ask(actor, key)
	if ask == nil || r.used[actor][key] {
		return
	}
	for _, sc := range scenes {
		list, _ := menuTarget(sc)
		listed := slices.ContainsFunc(list, func(x any) bool {
			m, _ := x.(obj)
			ids, _ := m["asksOn"].([]any)
			return m["on"] == actor && slices.Contains(ids, any(key))
		})
		if !listed {
			continue
		}
		id, _ := sc["id"].(string)
		items := sc["content"].([]any)
		last := maps.Clone(items[len(items)-1].(obj))
		lines, _ := last["lines"].([]any)
		last["lines"] = append(slices.Clone(lines), r.sendLines(actor, key, id, ask, obj{"play": false}, nil)...)
		items[len(items)-1] = last
		return
	}
}

func dropPagePrompts(out obj) {
	eachStage(out, func(st obj) obj {
		if from, _ := st["promptsFrom"].(string); from != "" {
			delete(st, "prompts")
		}
		return st
	})
}

// RaiseLines 把章節格式裡的旁白、動作、提示詞全部收成場景台詞(舊寫法轉新寫法用)。
// speakers 要有 via 為 narration 與 send 的說話者。課程頁的提示詞和某場景完全相同時改成 promptsFrom。
func RaiseLines(script, speakers obj) (obj, error) {
	chapters, ok := script["chapters"].([]any)
	if !ok {
		return nil, fmt.Errorf("不是章節格式")
	}
	cast, _ := script["cast"].(obj)
	r := newRaiser(speakers, cast, func(string, string) bool { return true })
	if r.who("narration") == "" || r.who("send") == "" {
		return nil, fmt.Errorf("speakers 要有 via 為 narration 與 send 的說話者")
	}
	var scenes []obj
	newCh := []any{}
	for _, c := range chapters {
		ch := maps.Clone(c.(obj))
		list := []any{}
		for _, x := range ch["scenes"].([]any) {
			sc := maps.Clone(x.(obj))
			id, _ := sc["id"].(string)
			items := []any{}
			for _, it := range sc["content"].([]any) {
				items = append(items, r.item(it.(obj), id))
			}
			sc["content"] = items
			scenes = append(scenes, sc)
			list = append(list, sc)
		}
		ch["scenes"] = list
		newCh = append(newCh, ch)
	}
	for _, sc := range scenes {
		r.dropMenu(sc)
	}
	for _, sc := range scenes {
		flow, _ := menuTarget(sc)
		for _, x := range flow {
			m, _ := x.(obj)
			keys, _ := m["asksOn"].([]any)
			actor, _ := m["on"].(string)
			for _, k := range keys {
				key, _ := k.(string)
				r.keepUnplayed(scenes, actor, key)
			}
		}
	}
	out := maps.Clone(script)
	out["chapters"], out["speakers"] = newCh, speakers
	out["cast"] = r.cleanCast(cast)
	eachStage(out, func(st obj) obj {
		want, _ := st["prompts"].([]any)
		for _, sc := range scenes {
			id, _ := sc["id"].(string)
			var texts []any
			for _, k := range r.scenes[id] {
				texts = append(texts, r.ask(r.actors[id], k)["prompt"])
			}
			if len(want) > 0 && reflect.DeepEqual(texts, want) {
				delete(st, "prompts")
				st["promptsFrom"] = id
				break
			}
		}
		return st
	})
	return out, nil
}
