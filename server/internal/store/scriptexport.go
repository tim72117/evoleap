package store

import (
	"context"
)

// ScriptExportFile 是備份用的一個腳本檔:路徑、所屬課程與課(未歸屬的腳本沒有)與原始內容。
type ScriptExportFile struct {
	Path     string `json:"path"`
	CourseID string `json:"courseId,omitempty"`
	LessonID string `json:"lessonId,omitempty"`
	Content  string `json:"content"`
	// ScriptID 是這一份檔的唯一 id;匯入(db pull、init)時帶著,沒有的才補發
	ScriptID string `json:"scriptId,omitempty"`
}

// ExportScripts 唯讀地讀出所有腳本檔(含 .voice.json、.mix.json,有歸屬與未歸屬的都有)的完整內容,依路徑排序。只做 SELECT,不寫資料庫。
func (s *Store) ExportScripts(ctx context.Context) ([]ScriptExportFile, error) {
	rows, err := sb.getFiles(s.db.WithContext(ctx), fileFilter{})
	if err != nil {
		return nil, err
	}
	var out []ScriptExportFile
	for _, r := range rows {
		out = append(out, ScriptExportFile{Path: r.Path, CourseID: r.CourseID, LessonID: r.LessonID, Content: r.Content, ScriptID: r.ScriptID})
	}
	return out, nil
}
