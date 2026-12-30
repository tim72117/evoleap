package store

// 發布閘:已發布的課程腳本只能引用 official 的場景組(訪客要讀得到)。
// 已發布內容只有兩個寫入點:nbNewVersion(status = published)和 promoteDraft(草稿原地升為已發布),兩處都先過這裡;
// 發布草稿、CLI push、匯入、初始化、種子最後都走到這兩個函式。旁白、音軌清單是另外的軌,沒有場景組引用。

import (
	"bytes"
	"encoding/json"
	"strings"

	"github.com/tim72117/evoleap/internal/scriptcheck/scenespec"
	"gorm.io/gorm"
)

func checkPublishedScenery(tx *gorm.DB, content string) error {
	// 前端讀回應時會去掉 BOM;數字用 UseNumber,超大數字(1e999)在前端讀得進來,這裡也不能因此略過
	d := json.NewDecoder(strings.NewReader(strings.TrimPrefix(content, "\ufeff")))
	d.UseNumber()
	var script any
	if err := d.Decode(&script); err != nil {
		// 讀不懂又像是有佈景(例如巢狀深到 Go 不收):不放行
		if strings.Contains(content, "scenery") || bytes.Contains([]byte(content), []byte(`\u`)) {
			return invalid("腳本的 JSON 讀不懂,沒辦法確認引用的場景組,不能發布(%v)", err)
		}
		return nil
	}
	for _, ref := range scenespec.CollectRefs(script) {
		id, version, ok := scenespec.ParseRef(ref)
		if !ok {
			return invalid("場景組引用「%s」寫法不對(自訂場景組要寫 id@版本)", ref)
		}
		var n int64
		err := tx.Model(&scenerySetVersionRow{}).
			Joins("JOIN scenery_sets ON scenery_sets.id = scenery_set_versions.set_id").
			Where("scenery_set_versions.set_id = ? AND scenery_set_versions.version = ? AND scenery_sets.visibility = ?", id, version, ScenerySetOfficial).
			Count(&n).Error
		if err != nil {
			return err
		}
		if n == 0 {
			return invalid("發布的腳本只能引用官方場景組,「%s」不是(私人的、不存在或沒有這一版)", ref)
		}
	}
	return nil
}
