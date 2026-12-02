package store

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// 授權碼與權杖到期、只存雜湊、用戶端數量上限
func TestOAuthExpiryAndHashes(t *testing.T) {
	ctx := context.Background()
	st, err := Connect(filepath.Join(t.TempDir(), "o.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	user, err := st.CreatePasswordUser(ctx, "a@example.com", "A", "hash")
	if err != nil {
		t.Fatal(err)
	}
	c, err := st.CreateOAuthClient(ctx, "工具", []string{"http://localhost:1/cb"})
	if err != nil {
		t.Fatal(err)
	}
	verifier := strings.Repeat("v", 43)
	sum := sha256.Sum256([]byte(verifier))
	req := OAuthCodeRequest{ClientID: c.ID, UserID: user.ID, RedirectURI: c.RedirectURIs[0], Challenge: base64.RawURLEncoding.EncodeToString(sum[:]), Resource: "r"}
	exchange := func(code string) (OAuthTokens, error) {
		return st.ExchangeOAuthCode(ctx, code, c.ID, req.RedirectURI, verifier, "")
	}
	past := now().Add(-time.Minute)

	code, err := st.CreateOAuthCode(ctx, req)
	if err != nil {
		t.Fatal(err)
	}
	var codeRow oauthCodeRow
	st.db.First(&codeRow)
	if codeRow.CodeHash == code || codeRow.CodeHash != hashCode(code) || codeRow.ExpiresAt.Sub(codeRow.CreatedAt) > 5*time.Minute {
		t.Errorf("授權碼: %+v", codeRow)
	}
	st.db.Model(&oauthCodeRow{}).Where("1 = 1").Update("expires_at", past)
	if _, err := exchange(code); !errors.Is(err, ErrOAuthGrant) {
		t.Errorf("過期的授權碼: %v", err)
	}

	code, _ = st.CreateOAuthCode(ctx, req)
	tokens, err := exchange(code)
	if err != nil {
		t.Fatal(err)
	}
	var grant oauthGrantRow
	st.db.First(&grant)
	if grant.AccessHash != hashCode(tokens.Access) || grant.RefreshHash != hashCode(tokens.Refresh) {
		t.Errorf("權杖只存雜湊: %+v", grant)
	}
	st.db.Model(&oauthGrantRow{}).Where("1 = 1").Update("access_expires_at", past)
	if _, err := st.UserByOAuthAccess(ctx, tokens.Access, "r"); !errors.Is(err, ErrNotFound) {
		t.Errorf("過期的 access: %v", err)
	}
	st.db.Model(&oauthGrantRow{}).Where("1 = 1").Update("refresh_expires_at", past)
	if _, err := st.RefreshOAuthTokens(ctx, tokens.Refresh, c.ID, ""); !errors.Is(err, ErrOAuthGrant) {
		t.Errorf("過期的 refresh: %v", err)
	}

	// 登入全部失效後,授權跟著失效
	code, _ = st.CreateOAuthCode(ctx, req)
	tokens, err = exchange(code)
	if err != nil {
		t.Fatal(err)
	}
	st.db.Model(&userRow{}).Where("id = ?", user.ID).Update("sessions_valid_after", now().Add(time.Minute).Unix())
	if _, err := st.UserByOAuthAccess(ctx, tokens.Access, "r"); !errors.Is(err, ErrNotFound) {
		t.Errorf("SessionsValidAfter access: %v", err)
	}
	if _, err := st.RefreshOAuthTokens(ctx, tokens.Refresh, c.ID, ""); !errors.Is(err, ErrOAuthGrant) {
		t.Errorf("SessionsValidAfter refresh: %v", err)
	}

	for i := 1; i < MaxOAuthClients; i++ {
		if _, err := st.CreateOAuthClient(ctx, "x", []string{"http://localhost:1/cb"}); err != nil {
			t.Fatal(i, err)
		}
	}
	if _, err := st.CreateOAuthClient(ctx, "x", []string{"http://localhost:1/cb"}); !errors.Is(err, ErrOAuthClientLimit) {
		t.Errorf("上限: %v", err)
	}
	// 舊的、沒授權的用戶端會讓出位置;有授權的留著
	st.db.Model(&oauthClientRow{}).Where("1 = 1").Update("created_at", now().Add(-2*time.Hour))
	if _, err := st.CreateOAuthClient(ctx, "x", []string{"http://localhost:1/cb"}); err != nil {
		t.Errorf("清掉舊的: %v", err)
	}
	if _, err := st.OAuthClientByID(ctx, c.ID); err != nil {
		t.Errorf("有授權的不能清: %v", err)
	}
}
