// Package ifacespec 內嵌「演員介面規範」:各演員 INTERFACE.md 的 interface-spec 區塊 + 腳本檢查共用常數。
//
// spec.json 由 web/scripts/gen-interface-spec.mjs 產生(不要手改);ifacespec_test.go 在有 node 與 web/ 時
// 重新產生並與已提交的檔案比對,演員介面改了卻忘了重跑就會在 go test 失敗。
package ifacespec

import (
	_ "embed"
	"encoding/json"
	"sync"
)

//go:embed spec.json
var raw []byte

// Kind 是演員的一種動作(步驟的鍵)。
type Kind struct {
	Status string   `json:"status"`
	Use    string   `json:"use,omitempty"`
	Fields []string `json:"fields"`
}

// Spec 是一位演員的規範。
type Spec struct {
	Actor       string          `json:"actor"`
	Status      string          `json:"status"` // stable / experimental / pending
	Props       map[string]any  `json:"props"`  // props 鍵 → 狀態(stable / deprecated…)
	PropsOpen   bool            `json:"propsOpen"`
	StepFields  []string        `json:"stepFields"`
	Kinds       map[string]Kind `json:"kinds"`
	Targets     []string        `json:"targets"`
	TargetsOpen bool            `json:"targetsOpen"`
}

// Data 是整份內嵌規範。
type Data struct {
	KnownActors       []string                       `json:"knownActors"`
	RemovedActors     map[string]string              `json:"removedActors"`
	BrowserRegions    map[string]string              `json:"browserRegions"`
	MergedIntoBrowser map[string]string              `json:"mergedIntoBrowser"`
	Wrappers          map[string]string              `json:"wrappers"`
	PropEnums         map[string]map[string][]string `json:"propEnums"`
	Common            []string                       `json:"common"`
	Stage             []string                       `json:"stage"`
	StageFields       map[string][]string            `json:"stageFields"`
	StagePresence     []string                       `json:"stagePresence"`   // 出場退場的舞台動詞(可順便帶演員動作)
	StageOpenFields   []string                       `json:"stageOpenFields"` // 不查不認得欄位的舞台動詞
	LayoutKeys        []string                       `json:"layoutKeys"`
	Specs             map[string]*Spec               `json:"specs"`
}

var (
	once sync.Once
	data *Data
	err  error
)

// Load 解析內嵌的 spec.json(只解析一次)。
func Load() (*Data, error) {
	once.Do(func() {
		data = &Data{}
		err = json.Unmarshal(raw, data)
	})
	return data, err
}

// Raw 回傳內嵌的原始位元組(測試比對用)。
func Raw() []byte { return raw }
