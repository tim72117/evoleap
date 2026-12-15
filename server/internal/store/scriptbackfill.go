package store

import "gorm.io/gorm"

// backfillScriptDraftFlags 補舊版(v0.86.1 的投影遷移)寫出的草稿版本缺的欄位:
// 舊版不寫 script_versions 的 is_draft_main、base_hash、draft_course_id、draft_lesson_key,也不寫 script_tracks 的 base_hash、updated_by、updated_at,
// 新版啟動時 AutoMigrate 加欄位後,這些列都是預設值,草稿在新版會看不見、發布會被當成過時。補法:
//   - 草稿版本:所屬腳本沒有已發布版本、或內容雜湊 ≠ 已發布版本的雜湊 → is_draft_main = true(內容一樣的是只送旁白草稿時的副本,不算主腳本草稿);
//     base_hash 補成已發布版本的內容雜湊(沒有已發布版本就維持空字串)。
//   - 草稿版本的軌:base_hash 補成已發布版本同種類軌的內容雜湊(沒有就維持空字串),updated_by、updated_at 取草稿版本的 created_by、created_at(舊版沒寫 updated_by,gorm 自己填的 updated_at 是遷移時間)。
//   - 處理完的草稿版本標 flags_backfilled = true(新版建立的草稿版本一開始就是 true),所以只會處理一次。
//
// 可重複執行:只動 flags_backfilled = false 的草稿版本與它的軌;多個實例同時啟動時,先到的做完提交,後到的在同一批列上會等鎖、
// 重新檢查條件後就沒有東西可改(即使同時算,結果也是同一個值)。已經沒有待處理的草稿版本時只多一個查詢。
func backfillScriptDraftFlags(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		var n int64
		if err := tx.Model(&scriptVersionRow{}).Where("status = ? AND flags_backfilled = ?", VersionDraft, false).Count(&n).Error; err != nil || n == 0 {
			return err
		}
		// 待處理的草稿版本;已發布版本的內容雜湊在子查詢裡取(沒有已發布版本是 NULL)
		pending := `SELECT id FROM script_versions WHERE status = 'draft' AND flags_backfilled = ?`
		// 先處理軌(要靠版本的 flags_backfilled 還沒翻成 true 才找得到)
		if err := tx.Exec(`UPDATE script_tracks SET base_hash = COALESCE((
				SELECT pt.hash FROM script_tracks pt
				JOIN script_versions dv ON dv.id = script_tracks.script_version_id
				JOIN scripts s ON s.id = dv.script_id
				WHERE pt.script_version_id = s.published_version_id AND pt.kind = script_tracks.kind AND pt.lang = script_tracks.lang
				  AND pt.reuses_track_id IS NULL AND pt.legacy_script_id IS NOT NULL), '')
			WHERE base_hash = '' AND reuses_track_id IS NULL AND script_version_id IN (`+pending+`)`, false).Error; err != nil {
			return err
		}
		if err := tx.Exec(`UPDATE script_tracks SET
				updated_by = COALESCE((SELECT v.created_by FROM script_versions v WHERE v.id = script_tracks.script_version_id), ''),
				updated_at = (SELECT v.created_at FROM script_versions v WHERE v.id = script_tracks.script_version_id)
			WHERE updated_by = '' AND script_version_id IN (`+pending+`)`, false).Error; err != nil {
			return err
		}
		published := `SELECT p.hash FROM scripts s JOIN script_versions p ON p.id = s.published_version_id WHERE s.id = script_versions.script_id`
		if err := tx.Exec(`UPDATE script_versions SET is_draft_main = ?
			WHERE status = 'draft' AND flags_backfilled = ? AND hash <> COALESCE((`+published+`), '')`, true, false).Error; err != nil {
			return err
		}
		if err := tx.Exec(`UPDATE script_versions SET base_hash = COALESCE((`+published+`), '')
			WHERE status = 'draft' AND flags_backfilled = ? AND base_hash = ''`, false).Error; err != nil {
			return err
		}
		return tx.Exec(`UPDATE script_versions SET flags_backfilled = ? WHERE status = 'draft' AND flags_backfilled = ?`, true, false).Error
	})
}
