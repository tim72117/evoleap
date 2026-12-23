package store

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"time"

	"gorm.io/gorm"
)

// 遠端 MCP 的 OAuth(authorization code + PKCE,公開用戶端,見 internal/api/oauth.go)。
// 授權碼與權杖都是隨機字串,資料庫只存雜湊、都有到期時間。權杖只給 /mcp 用(UserByOAuthAccess),
// 和網站登入的 JWT、CLI token 是不同的表與前綴,requireUser/requireAdmin 不認得。
// 一列 oauth_grants 是一個「已授權的連線」,刪掉那一列就整個撤銷。
// 使用者的登入全部失效(SessionsValidAfter)時,之前的授權也一起失效。

const (
	OAuthCodeTTL    = 2 * time.Minute
	OAuthAccessTTL  = time.Hour
	oauthRefreshTTL = 30 * 24 * time.Hour
	// oauthGrantMaxAge:不管怎麼 refresh,授權最久到這麼久就要重新同意
	oauthGrantMaxAge = 90 * 24 * time.Hour
	// oauthGrantsPerUser:一個帳號同時存在的授權數,超過刪最久沒用的
	oauthGrantsPerUser = 20
	// MaxUnusedOAuthClients:還沒有任何授權的動態註冊用戶端上限,超過就拒絕新註冊(有授權的不算)
	MaxUnusedOAuthClients = 500
	// oauthClientIdleTTL:註冊後超過這麼久仍沒有授權、也沒有未過期授權碼的用戶端,下次註冊時清掉
	oauthClientIdleTTL = 24 * time.Hour
	// oauthClientSweepBatch:每次註冊最多順便清幾筆
	oauthClientSweepBatch = 100
)

const (
	oauthAccessPrefix  = "eva_"
	oauthRefreshPrefix = "evr_"
)

var (
	// ErrOAuthGrant:授權碼或 refresh token 無效(OAuth 的 invalid_grant)
	ErrOAuthGrant = errors.New("invalid oauth grant")
	// ErrOAuthClientLimit:註冊的用戶端已經到上限
	ErrOAuthClientLimit = errors.New("too many oauth clients")
)

type oauthClientRow struct {
	ID   string `gorm:"primaryKey;size:64"`
	Name string `gorm:"size:200;not null"`
	// RedirectURIs 是 JSON 字串陣列
	RedirectURIs string    `gorm:"type:text;not null"`
	CreatedAt    time.Time `gorm:"not null"`
}

func (oauthClientRow) TableName() string { return "oauth_clients" }

type oauthCodeRow struct {
	CodeHash    string    `gorm:"primaryKey;size:64"`
	ClientID    string    `gorm:"size:64;not null;index"`
	UserID      string    `gorm:"size:64;not null;index"`
	RedirectURI string    `gorm:"size:600;not null"`
	Challenge   string    `gorm:"size:128;not null"`
	Resource    string    `gorm:"size:300;not null"`
	CreatedAt   time.Time `gorm:"not null"`
	ExpiresAt   time.Time `gorm:"not null"`
	// Used 之後保留到過期:同一個授權碼第二次出現時,要撤銷它換出的授權
	Used    bool   `gorm:"not null;default:false"`
	GrantID string `gorm:"size:64;not null;default:''"`
}

func (oauthCodeRow) TableName() string { return "oauth_codes" }

type oauthGrantRow struct {
	// ID 是給人看、用來撤銷的代號(不是權杖)
	ID              string    `gorm:"primaryKey;size:64"`
	UserID          string    `gorm:"size:64;not null;index"`
	ClientID        string    `gorm:"size:64;not null;index"`
	Resource        string    `gorm:"size:300;not null"`
	AccessHash      string    `gorm:"size:64;not null;uniqueIndex"`
	AccessExpiresAt time.Time `gorm:"not null"`
	RefreshHash     string    `gorm:"size:64;not null;uniqueIndex"`
	// PrevRefreshHash 是上一個(已作廢的)refresh token:又被拿來用代表外流,整個授權撤銷
	PrevRefreshHash  string    `gorm:"size:64;not null;default:'';index"`
	RefreshExpiresAt time.Time `gorm:"not null"`
	CreatedAt        time.Time `gorm:"not null"`
	LastUsedAt       time.Time `gorm:"not null"`
}

func (oauthGrantRow) TableName() string { return "oauth_grants" }

// OAuthClient 是一個動態註冊的用戶端。Name 是用戶端自己說的,不能當成身分證明。
type OAuthClient struct {
	ID           string
	Name         string
	RedirectURIs []string
	CreatedAt    time.Time
}

func (s *Store) CreateOAuthClient(ctx context.Context, name string, redirects []string) (OAuthClient, error) {
	secret, err := randomToken()
	if err != nil {
		return OAuthClient{}, err
	}
	list, err := json.Marshal(redirects)
	if err != nil {
		return OAuthClient{}, err
	}
	row := oauthClientRow{ID: secret, Name: name, RedirectURIs: string(list), CreatedAt: now()}
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// 順便清掉放太久、從沒用過的用戶端(一次最多 oauthClientSweepBatch 筆)
		var stale []string
		err := tx.Model(&oauthClientRow{}).
			Where("created_at < ? AND id NOT IN (SELECT client_id FROM oauth_grants) AND id NOT IN (SELECT client_id FROM oauth_codes WHERE expires_at > ?)", now().Add(-oauthClientIdleTTL), now()).
			Limit(oauthClientSweepBatch).Pluck("id", &stale).Error
		if err != nil {
			return err
		}
		if len(stale) > 0 {
			if err := tx.Where("id IN ?", stale).Delete(&oauthClientRow{}).Error; err != nil {
				return err
			}
		}
		var unused int64
		if err := tx.Model(&oauthClientRow{}).Where("id NOT IN (SELECT client_id FROM oauth_grants)").Count(&unused).Error; err != nil {
			return err
		}
		if unused >= MaxUnusedOAuthClients {
			return ErrOAuthClientLimit
		}
		return tx.Create(&row).Error
	})
	if err != nil {
		return OAuthClient{}, err
	}
	return OAuthClient{ID: row.ID, Name: name, RedirectURIs: redirects, CreatedAt: row.CreatedAt}, nil
}

func (s *Store) OAuthClientByID(ctx context.Context, id string) (OAuthClient, error) {
	if id == "" || len(id) > 64 {
		return OAuthClient{}, ErrNotFound
	}
	var row oauthClientRow
	if err := s.db.WithContext(ctx).First(&row, "id = ?", id).Error; err != nil {
		return OAuthClient{}, notFound(err)
	}
	c := OAuthClient{ID: row.ID, Name: row.Name, CreatedAt: row.CreatedAt}
	if err := json.Unmarshal([]byte(row.RedirectURIs), &c.RedirectURIs); err != nil {
		return OAuthClient{}, err
	}
	return c, nil
}

// OAuthCodeRequest 是使用者同意後要記下來的內容。
type OAuthCodeRequest struct {
	ClientID, UserID, RedirectURI, Challenge, Resource string
}

// CreateOAuthCode 發一個一次性、短效的授權碼,綁定用戶端、redirect_uri、PKCE challenge 與使用者。
func (s *Store) CreateOAuthCode(ctx context.Context, req OAuthCodeRequest) (string, error) {
	code, err := randomToken()
	if err != nil {
		return "", err
	}
	at := now()
	db := s.db.WithContext(ctx)
	if err := db.Where("expires_at < ?", at).Delete(&oauthCodeRow{}).Error; err != nil {
		return "", err
	}
	row := oauthCodeRow{CodeHash: hashCode(code), ClientID: req.ClientID, UserID: req.UserID, RedirectURI: req.RedirectURI,
		Challenge: req.Challenge, Resource: req.Resource, CreatedAt: at, ExpiresAt: at.Add(OAuthCodeTTL)}
	return code, db.Create(&row).Error
}

// OAuthTokens 是發給用戶端的權杖(只有這時候看得到原文)。
type OAuthTokens struct {
	Access, Refresh string
	ExpiresIn       time.Duration
}

func newOAuthTokens() (OAuthTokens, error) {
	a, err := randomToken()
	if err != nil {
		return OAuthTokens{}, err
	}
	r, err := randomToken()
	if err != nil {
		return OAuthTokens{}, err
	}
	return OAuthTokens{Access: oauthAccessPrefix + a, Refresh: oauthRefreshPrefix + r, ExpiresIn: OAuthAccessTTL}, nil
}

// oauthUser 回傳授權的使用者;帳號不在或授權早於「登入全部失效」時回 ErrOAuthGrant。
func oauthUser(db *gorm.DB, userID string, since time.Time) (User, error) {
	var r userRow
	err := db.First(&r, "id = ?", userID).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return User{}, ErrOAuthGrant
	}
	if err != nil {
		return User{}, err
	}
	if since.Unix() < r.SessionsValidAfter {
		return User{}, ErrOAuthGrant
	}
	return r.toUser(), nil
}

// ExchangeOAuthCode 用授權碼換權杖。授權碼只要被拿來換過一次就作廢(不論成敗);
// 成功換過的授權碼又出現時,連同它換出的授權一起撤銷。resource 空字串代表用戶端沒帶。
func (s *Store) ExchangeOAuthCode(ctx context.Context, code, clientID, redirectURI, verifier, resource string) (OAuthTokens, error) {
	tokens, err := newOAuthTokens()
	if err != nil {
		return OAuthTokens{}, err
	}
	grantID, err := randomToken()
	if err != nil {
		return OAuthTokens{}, err
	}
	ok := false
	// 拒絕時也要提交(作廢授權碼、撤銷授權),所以交易裡的拒絕回 nil,用 ok 判斷
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		hash := hashCode(code)
		var row oauthCodeRow
		err := tx.First(&row, "code_hash = ?", hash).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil
		}
		if err != nil {
			return err
		}
		res := tx.Model(&oauthCodeRow{}).Where("code_hash = ? AND used = ?", hash, false).Update("used", true)
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected != 1 {
			if row.GrantID != "" {
				return tx.Where("id = ?", row.GrantID).Delete(&oauthGrantRow{}).Error
			}
			return nil
		}
		at := now()
		sum := sha256.Sum256([]byte(verifier))
		if !at.Before(row.ExpiresAt) || row.ClientID != clientID || row.RedirectURI != redirectURI ||
			(resource != "" && resource != row.Resource) ||
			subtle.ConstantTimeCompare([]byte(base64.RawURLEncoding.EncodeToString(sum[:])), []byte(row.Challenge)) != 1 {
			return nil
		}
		if _, err := oauthUser(tx, row.UserID, row.CreatedAt); errors.Is(err, ErrOAuthGrant) {
			return nil
		} else if err != nil {
			return err
		}
		if err := tx.Where("refresh_expires_at < ?", at).Delete(&oauthGrantRow{}).Error; err != nil {
			return err
		}
		grant := oauthGrantRow{ID: grantID, UserID: row.UserID, ClientID: row.ClientID, Resource: row.Resource,
			AccessHash: hashCode(tokens.Access), AccessExpiresAt: at.Add(OAuthAccessTTL),
			RefreshHash: hashCode(tokens.Refresh), RefreshExpiresAt: at.Add(oauthRefreshTTL), CreatedAt: at, LastUsedAt: at}
		if err := tx.Create(&grant).Error; err != nil {
			return err
		}
		var old []string
		if err := tx.Model(&oauthGrantRow{}).Where("user_id = ?", row.UserID).Order("last_used_at DESC").Offset(oauthGrantsPerUser).Limit(100).Pluck("id", &old).Error; err != nil {
			return err
		}
		if len(old) > 0 {
			if err := tx.Where("id IN ?", old).Delete(&oauthGrantRow{}).Error; err != nil {
				return err
			}
		}
		if err := tx.Model(&oauthCodeRow{}).Where("code_hash = ?", hash).Update("grant_id", grantID).Error; err != nil {
			return err
		}
		ok = true
		return nil
	})
	if err != nil {
		return OAuthTokens{}, err
	}
	if !ok {
		return OAuthTokens{}, ErrOAuthGrant
	}
	return tokens, nil
}

// RefreshOAuthTokens 輪替:發新的 access 與 refresh token,舊的兩個立刻作廢。
func (s *Store) RefreshOAuthTokens(ctx context.Context, refresh, clientID, resource string) (OAuthTokens, error) {
	tokens, err := newOAuthTokens()
	if err != nil {
		return OAuthTokens{}, err
	}
	ok := false
	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		hash := hashCode(refresh)
		var row oauthGrantRow
		err := tx.First(&row, "refresh_hash = ?", hash).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			// 已經輪替掉的 refresh token 又出現:撤銷整個授權
			return tx.Where("prev_refresh_hash = ? AND client_id = ?", hash, clientID).Delete(&oauthGrantRow{}).Error
		}
		if err != nil {
			return err
		}
		at := now()
		if row.ClientID != clientID || (resource != "" && resource != row.Resource) || !at.Before(row.RefreshExpiresAt) {
			return nil
		}
		if _, err := oauthUser(tx, row.UserID, row.CreatedAt); errors.Is(err, ErrOAuthGrant) {
			return nil
		} else if err != nil {
			return err
		}
		expires := at.Add(oauthRefreshTTL)
		if limit := row.CreatedAt.Add(oauthGrantMaxAge); limit.Before(expires) {
			expires = limit
		}
		res := tx.Model(&oauthGrantRow{}).Where("id = ? AND refresh_hash = ?", row.ID, hash).Updates(map[string]any{
			"access_hash": hashCode(tokens.Access), "access_expires_at": at.Add(OAuthAccessTTL),
			"refresh_hash": hashCode(tokens.Refresh), "prev_refresh_hash": hash, "refresh_expires_at": expires, "last_used_at": at,
		})
		ok = res.RowsAffected == 1
		return res.Error
	})
	if err != nil {
		return OAuthTokens{}, err
	}
	if !ok {
		return OAuthTokens{}, ErrOAuthGrant
	}
	return tokens, nil
}

// UserByOAuthAccess 回傳 access token 的使用者;token 要沒過期、而且是發給這個 resource(/mcp 的網址)的。只給 /mcp 用。
func (s *Store) UserByOAuthAccess(ctx context.Context, token, resource string) (User, error) {
	db := s.db.WithContext(ctx)
	var row oauthGrantRow
	err := db.First(&row, "access_hash = ? AND access_expires_at > ? AND resource = ?", hashCode(token), now(), resource).Error
	if err != nil {
		return User{}, notFound(err)
	}
	user, err := oauthUser(db, row.UserID, row.CreatedAt)
	if errors.Is(err, ErrOAuthGrant) {
		return User{}, ErrNotFound
	}
	if err != nil {
		return User{}, err
	}
	if at := now(); at.Sub(row.LastUsedAt) > time.Minute {
		if err := db.Model(&oauthGrantRow{}).Where("id = ?", row.ID).Update("last_used_at", at).Error; err != nil {
			return User{}, err
		}
	}
	return user, nil
}

// RevokeOAuthToken 撤銷帶來的 access 或 refresh token 所屬的授權(RFC 7009);找不到也當作成功。
func (s *Store) RevokeOAuthToken(ctx context.Context, token, clientID string) error {
	hash := hashCode(token)
	return s.db.WithContext(ctx).Where("client_id = ? AND (access_hash = ? OR refresh_hash = ?)", clientID, hash, hash).Delete(&oauthGrantRow{}).Error
}

// OAuthConnection 是給使用者看的一個已授權連線(不含權杖)。
type OAuthConnection struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	RedirectURI string    `json:"-"`
	CreatedAt   time.Time `json:"createdAt"`
	LastUsedAt  time.Time `json:"lastUsedAt"`
}

// OAuthConnections 回傳這位使用者還有效的授權(最近使用的在前)。
func (s *Store) OAuthConnections(ctx context.Context, userID string) ([]OAuthConnection, error) {
	out := []OAuthConnection{}
	err := s.db.WithContext(ctx).Raw(`SELECT g.id, c.name, g.created_at, g.last_used_at FROM oauth_grants g
		JOIN oauth_clients c ON c.id = g.client_id JOIN users u ON u.id = g.user_id
		WHERE g.user_id = ? AND g.refresh_expires_at > ? ORDER BY g.last_used_at DESC`, userID, now()).Scan(&out).Error
	return out, err
}

// RevokeOAuthConnection 撤銷自己的一個授權;不是自己的或不存在回 ErrNotFound。
func (s *Store) RevokeOAuthConnection(ctx context.Context, userID, id string) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		res := tx.Where("id = ? AND user_id = ?", id, userID).Delete(&oauthGrantRow{})
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected == 0 {
			return ErrNotFound
		}
		// 還沒換掉的授權碼也一起作廢
		return tx.Where("user_id = ? AND used = ?", userID, false).Delete(&oauthCodeRow{}).Error
	})
}

// OAuthClientName 是這個 access token 的用戶端在註冊時自報的名稱(可造假,只供顯示)。
func (s *Store) OAuthClientName(ctx context.Context, token string) (string, error) {
	var name string
	err := s.db.WithContext(ctx).Raw(`SELECT c.name FROM oauth_grants g JOIN oauth_clients c ON c.id = g.client_id WHERE g.access_hash = ?`, hashCode(token)).Scan(&name).Error
	return name, err
}
