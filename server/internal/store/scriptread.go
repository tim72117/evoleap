package store

import (
	"context"
	"errors"
	"fmt"
)

// 即時腳本專案載入腳本用的讀取函式:不看歸屬(有歸屬與未歸屬的檔都讀),只給管理員用。

// ScriptRead 是一份腳本(草稿或已發布版本)的內容與它的 script id。
type ScriptRead struct {
	Path     string
	ScriptID string
	Content  string
}

// ScriptDraftRead 讀一個草稿的內容與 script id;沒有草稿回 ErrDraftNotFound。
func (s *Store) ScriptDraftRead(ctx context.Context, path string) (ScriptRead, error) {
	rows, err := sb.getDrafts(s.db.WithContext(ctx), []string{path})
	if err != nil {
		return ScriptRead{}, err
	}
	if len(rows) == 0 {
		return ScriptRead{}, ErrDraftNotFound
	}
	return ScriptRead{Path: path, ScriptID: rows[0].ScriptID, Content: rows[0].Content}, nil
}

// PublishedScriptRead 讀一個已發布腳本的內容與 script id(不論有沒有歸屬);沒有回 ErrScriptFileNotFound。
func (s *Store) PublishedScriptRead(ctx context.Context, path string) (ScriptRead, error) {
	got, err := sb.getFiles(s.db.WithContext(ctx), fileFilter{Path: path})
	if err != nil {
		return ScriptRead{}, err
	}
	if len(got) == 0 {
		return ScriptRead{}, ErrScriptFileNotFound
	}
	return ScriptRead{Path: path, ScriptID: got[0].ScriptID, Content: got[0].Content}, nil
}

// PublishedPathByID 由 script id 找已發布主腳本的路徑;沒有回 ErrScriptFileNotFound。
func (s *Store) PublishedPathByID(ctx context.Context, id string) (string, error) {
	got, err := sb.getFiles(s.db.WithContext(ctx), fileFilter{ScriptID: id, Light: true})
	if err != nil {
		return "", err
	}
	for _, f := range got {
		if main, kind := splitCompanion(f.Path); kind == "" {
			return main, nil
		}
	}
	if len(got) > 0 {
		main, _ := splitCompanion(got[0].Path)
		return main, nil
	}
	return "", fmt.Errorf("%w:%s", ErrScriptFileNotFound, id)
}

// ScriptPathByID 先找草稿、再找已發布版本的主腳本路徑。
func (s *Store) ScriptPathByID(ctx context.Context, id string) (string, error) {
	p, err := s.DraftPathByID(ctx, id)
	if err == nil {
		return p, nil
	}
	if !errors.Is(err, ErrDraftNotFound) {
		return "", err
	}
	return s.PublishedPathByID(ctx, id)
}
