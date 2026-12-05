package main

import (
	"context"
	"errors"
	"strings"
)

// 軟體課起步五課改號(intro、0、1、2、3 → 1-1…1-5)後,舊網址轉到新網址。
var starterSlugs = map[string]string{"intro": "1-1", "0": "1-2", "1": "1-3", "2": "1-4", "3": "1-5"}

const starterPrefix = "/courses/software/"

// starterTarget 回傳起步舊網址要轉去的網址。只在資料庫裡舊網址已經沒有課、新網址有課時才轉:
// 改號之前(舊課還在)照原樣開舊課,讀不到資料庫時也不轉。
func (c *courseSEO) starterTarget(ctx context.Context, name string) (string, bool) {
	if c == nil {
		return "", false
	}
	base, en := name, ""
	if rest, ok := strings.CutPrefix(name, "/en/"); ok {
		base, en = "/"+rest, "/en"
	}
	slug, ok := strings.CutPrefix(base, starterPrefix)
	next, known := starterSlugs[slug]
	if !ok || !known {
		return "", false
	}
	// 英文網址沒有自己的清單項目,照中文網址查
	if _, _, err := c.meta(ctx, base); !errors.Is(err, errNoSuchPage) {
		return "", false
	}
	if _, _, err := c.meta(ctx, starterPrefix+next); err != nil {
		return "", false
	}
	return en + starterPrefix + next, true
}
