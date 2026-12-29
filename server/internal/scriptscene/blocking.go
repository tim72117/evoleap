// blocking.go:章節格式的場景走位。誰上場、誰當主畫面、誰在前、誰不在場,只寫變更,沒寫沿用前一場景。
//
//	場景:  "blocking": { "base": "desk", "front": "as", "in": [], "off": ["web"], "state": { "web": { "site": "x" } } }
//	中途:  lines 裡插一行 { "blocking": {…同上…} }(時間同其他行:at / with / 接續)
//
//	base  主畫面(放 base 版位);換主畫面時,原主畫面自動不在場(除非同時寫在 in)
//	front 在前(疊最上層);null 取消
//	in    上場(疊在主畫面上);off 不在場
//	state 演員的起始狀態:{演員: 動作或動作清單},只在寫的那裡做一次,不沿用(演員狀態本來就沿時間軸延續)
//
// 一開始的主畫面是 player.stage.focus。展開成既有的 layout 步驟(place 帶 hold:學員接手操作時照舊)。
// 和腳本頂層的 blocking(同一塊地方前後景輪換,web/src/live/blocking.ts)是兩回事。
// 前端對應 web/src/studio/interactive/sceneLines.mjs,行為與錯誤訊息要一致。
package scriptscene

import (
	"fmt"
	"maps"
	"slices"
	"strings"
)

const (
	frontZ    = 20
	wasFrontZ = 2
	// 只在 ExpandForEdit 的結果裡出現
	blockMark      = "_blocking"      // 這一步由走位行產生,值是原本寫的內容
	blockStateMark = "_blockingState" // 走位行的 state 產生的動作
)

type blockState struct {
	base, front       string
	off, seen, fronts map[string]bool
	declared          bool
}

func newBlockState(script obj) *blockState {
	b := &blockState{off: map[string]bool{}, seen: map[string]bool{}, fronts: map[string]bool{}}
	player, _ := script["player"].(obj)
	stage, _ := player["stage"].(obj)
	focus, _ := stage["focus"].(string)
	b.base, _, _ = strings.Cut(focus, ":")
	return b
}

// apply 把一次變更疊到狀態上,回傳起始狀態動作。
func (b *blockState) apply(raw any, cast obj, where string) ([]any, error) {
	bad := func(format string, a ...any) ([]any, error) {
		return nil, fmt.Errorf("%s的 blocking%s", where, fmt.Sprintf(format, a...))
	}
	d, ok := raw.(obj)
	if !ok {
		return bad(" 必須是物件")
	}
	for _, k := range slices.Sorted(maps.Keys(d)) {
		if !slices.Contains([]string{"base", "front", "in", "off", "state"}, k) {
			return bad(" 不認得「%s」(只有 base、front、in、off、state)", k)
		}
	}
	known := func(id string) bool { _, ok := cast[id]; return id != "" && (cast == nil || ok) }
	one := func(key string) (string, error) {
		v, has := d[key]
		if !has || v == nil {
			return "", nil
		}
		s, _ := v.(string)
		if !known(s) {
			_, err := bad(".%s「%v」不是 cast 裡的演員", key, v)
			return "", err
		}
		return s, nil
	}
	list := func(key string) ([]string, error) {
		v, has := d[key]
		if !has {
			return nil, nil
		}
		items, ok := v.([]any)
		if !ok {
			items = []any{v}
		}
		out := []string{}
		for _, x := range items {
			s, _ := x.(string)
			if !known(s) {
				_, err := bad(".%s「%v」不是 cast 裡的演員", key, x)
				return nil, err
			}
			out = append(out, s)
		}
		return out, nil
	}
	base, err := one("base")
	if err != nil {
		return nil, err
	}
	front, err := one("front")
	if err != nil {
		return nil, err
	}
	in, err := list("in")
	if err != nil {
		return nil, err
	}
	off, err := list("off")
	if err != nil {
		return nil, err
	}
	for _, id := range off {
		if id == base || id == front || slices.Contains(in, id) {
			return bad(":「%s」不能同時不在場又上場", id)
		}
		b.off[id], b.seen[id] = true, true
		if b.base == id {
			b.base = ""
		}
		if b.front == id {
			b.front = ""
		}
	}
	enter := func(id string) { delete(b.off, id); b.seen[id] = true }
	if base != "" {
		if old := b.base; old != "" && old != base && !slices.Contains(in, old) && old != front {
			b.off[old], b.seen[old] = true, true
		}
		b.base = base
		enter(base)
	}
	for _, id := range in {
		enter(id)
	}
	if _, has := d["front"]; has {
		b.front = front
		if front != "" {
			enter(front)
			b.fronts[front] = true
		}
	}
	b.declared = true
	acts := []any{}
	if v, has := d["state"]; has {
		m, ok := v.(obj)
		if !ok {
			return bad(".state 要寫 {演員: 動作}")
		}
		for _, id := range slices.Sorted(maps.Keys(m)) {
			if !known(id) {
				return bad(".state「%s」不是 cast 裡的演員", id)
			}
			items, ok := m[id].([]any)
			if !ok {
				items = []any{m[id]}
			}
			for _, x := range items {
				a, ok := x.(obj)
				if !ok {
					return bad(".state.%s 要是動作物件", id)
				}
				a = maps.Clone(a)
				a["on"] = id
				acts = append(acts, a)
			}
		}
	}
	return acts, nil
}

// opening 讓整支第一個場景的走位從第 0 格就成立:排位步驟晚一拍且帶淡出入,先寫進 cast 的 hidden 才不會閃出不在場的演員。
func (b *blockState) opening(cast obj) obj {
	out := maps.Clone(cast)
	for id := range b.seen {
		if e, ok := out[id].(obj); ok {
			e = maps.Clone(e)
			if b.off[id] {
				e["hidden"] = true
			} else {
				delete(e, "hidden")
			}
			out[id] = e
		}
	}
	return out
}

// layout 回目前走位的完整 layout 步驟。
func (b *blockState) layout() obj {
	place := obj{}
	for id := range b.seen {
		p := obj{"show": !b.off[id], "hold": true}
		if id == b.base {
			p["slot"] = "base"
		}
		if b.fronts[id] {
			p["z"] = wasFrontZ
			if id == b.front {
				p["z"] = frontZ
			}
		}
		place[id] = p
	}
	return obj{"layout": obj{"place": place}}
}

func asList(v any) []any {
	switch x := v.(type) {
	case nil:
		return nil
	case []any:
		return x
	}
	return []any{v}
}

// blockScene 把場景開始時的走位放進第一個項目與場景的進場動作。
func blockScene(sc, first, layout obj, acts []any) {
	head := append([]any{layout}, acts...)
	do := []any{}
	for _, x := range head {
		a := maps.Clone(x.(obj))
		a["at"] = 0.0
		do = append(do, a)
	}
	first["do"] = append(do, asList(first["do"])...)
	if e, ok := sc["entry"].(obj); ok && e["flow"] != nil {
		n := maps.Clone(e)
		n["flow"] = append(slices.Clone(head), asList(e["flow"])...)
		sc["entry"] = n
		return
	}
	sc["initial"] = append(slices.Clone(head), asList(sc["initial"])...)
}
