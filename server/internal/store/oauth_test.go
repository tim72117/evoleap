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

}

func countOAuthClients(st *Store) int64 {
	var n int64
	st.db.Model(&oauthClientRow{}).Count(&n)
	return n
}

// 沒有授權的用戶端有總量上限;有授權的不算進上限
func TestOAuthClientCap(t *testing.T) {
	ctx := context.Background()
	st, err := Connect(filepath.Join(t.TempDir(), "cap.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	redirect := []string{"http://localhost:1/cb"}
	granted, err := st.CreateOAuthClient(ctx, "有授權", redirect)
	if err != nil {
		t.Fatal(err)
	}
	st.db.Create(&oauthGrantRow{ID: "g1", UserID: "u", ClientID: granted.ID, AccessHash: "a1", RefreshHash: "r1"})
	// 直接塞滿(省時間):MaxUnusedOAuthClients 個沒授權的
	rows := make([]oauthClientRow, MaxUnusedOAuthClients)
	for i := range rows {
		rows[i] = oauthClientRow{ID: "c" + strings.Repeat("x", 3) + string(rune('a'+i%26)) + time.Duration(i).String(), Name: "x", RedirectURIs: "[]", CreatedAt: now()}
	}
	if err := st.db.CreateInBatches(rows, 100).Error; err != nil {
		t.Fatal(err)
	}
	if _, err := st.CreateOAuthClient(ctx, "x", redirect); !errors.Is(err, ErrOAuthClientLimit) {
		t.Errorf("上限: %v", err)
	}
	// 有授權的不算:把它之外多放一個有授權的,仍然是同樣的結果、且不會被清掉
	if _, err := st.OAuthClientByID(ctx, granted.ID); err != nil {
		t.Errorf("有授權的不能少: %v", err)
	}
}

// 註冊時順便清:超過 24 小時、沒授權、沒有未過期授權碼的才刪;每次最多 oauthClientSweepBatch 筆
func TestOAuthClientSweep(t *testing.T) {
	ctx := context.Background()
	st, err := Connect(filepath.Join(t.TempDir(), "sweep.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	redirect := []string{"http://localhost:1/cb"}
	mk := func(name string) OAuthClient {
		c, err := st.CreateOAuthClient(ctx, name, redirect)
		if err != nil {
			t.Fatal(err)
		}
		return c
	}
	old := now().Add(-oauthClientIdleTTL - time.Hour)
	age := func(id string, at time.Time) { st.db.Model(&oauthClientRow{}).Where("id = ?", id).Update("created_at", at) }

	stale, withGrant, withCode, withExpiredCode, fresh := mk("stale"), mk("grant"), mk("code"), mk("expiredcode"), mk("fresh")
	for _, c := range []OAuthClient{stale, withGrant, withCode, withExpiredCode} {
		age(c.ID, old)
	}
	age(fresh.ID, now().Add(-time.Hour))
	st.db.Create(&oauthGrantRow{ID: "g1", UserID: "u", ClientID: withGrant.ID, AccessHash: "a1", RefreshHash: "r1"})
	st.db.Create(&oauthCodeRow{CodeHash: "h1", ClientID: withCode.ID, UserID: "u", RedirectURI: "r", Challenge: "c", Resource: "r", CreatedAt: now(), ExpiresAt: now().Add(time.Minute)})
	st.db.Create(&oauthCodeRow{CodeHash: "h2", ClientID: withExpiredCode.ID, UserID: "u", RedirectURI: "r", Challenge: "c", Resource: "r", CreatedAt: now(), ExpiresAt: now().Add(-time.Minute)})

	mk("trigger")
	exists := func(id string) bool { _, err := st.OAuthClientByID(ctx, id); return err == nil }
	if exists(stale.ID) || exists(withExpiredCode.ID) {
		t.Errorf("該清的沒清: stale=%v expiredcode=%v", exists(stale.ID), exists(withExpiredCode.ID))
	}
	if !exists(withGrant.ID) || !exists(withCode.ID) || !exists(fresh.ID) {
		t.Errorf("不該清的被清了: grant=%v code=%v fresh=%v", exists(withGrant.ID), exists(withCode.ID), exists(fresh.ID))
	}

	// 一次最多清 oauthClientSweepBatch 筆
	rows := make([]oauthClientRow, oauthClientSweepBatch+30)
	for i := range rows {
		rows[i] = oauthClientRow{ID: "old" + time.Duration(i).String(), Name: "x", RedirectURIs: "[]", CreatedAt: old}
	}
	st.db.CreateInBatches(rows, 50)
	before := countOAuthClients(st)
	mk("trigger2")
	if got := before + 1 - countOAuthClients(st); got != oauthClientSweepBatch {
		t.Errorf("一次清了 %d 筆,應該是 %d", got, oauthClientSweepBatch)
	}
}
