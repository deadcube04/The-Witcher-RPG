package access

import (
	"context"
	"errors"
	"fmt"
	"time"

	"gorm.io/gorm"
)

type Repository struct{ db *gorm.DB }

func NewRepository(db *gorm.DB) *Repository { return &Repository{db} }

type User struct {
	ID        string     `json:"id"`
	Name      string     `json:"name"`
	Username  string     `json:"username"`
	Email     string     `json:"email"`
	Role      string     `json:"role"`
	Status    string     `json:"status"`
	LastLogin *time.Time `json:"lastLogin"`
	Subject   string     `json:"-"`
}
type Principal struct {
	User
	Permissions map[string]bool `json:"permissions" gorm:"-"`
}

func (p Principal) Can(code string) bool {
	switch code {
	case "admin":
		return p.Role == "ADMIN"
	case "basic", "encyclopedia", "bestiary", "sheets", "linked", "campaigns", "master", "combat", "homebrew", "import":
		return p.Role == "ADMIN" || p.Role == "USER" && p.Permissions[code]
	default:
		return false
	}
}

type session struct {
	Digest, Tokens []byte
	RefreshAt      time.Time
	UserID         string
}

const users = `SELECT u.id,u.username,u.display_name AS name,coalesce(u.email,'') AS email,u.role,u.status,u.last_login_at AS last_login,i.subject FROM public.users u LEFT JOIN public.user_identities i ON i.user_id=u.id WHERE u.deleted_at IS NULL `

func (r *Repository) Identity(ctx context.Context, issuer, subject string) (User, error) {
	var u User
	err := r.db.WithContext(ctx).Raw(users+"AND i.issuer=? AND i.subject=? AND u.status='ACTIVE'", issuer, subject).Scan(&u).Error
	if err == nil && u.ID == "" {
		return u, ErrDenied
	}
	return u, err
}
func audit(tx *gorm.DB, actor, event, target string) error {
	return tx.Exec("INSERT INTO public.audit_logs(actor,event,target) VALUES(NULLIF(?,'')::uuid,?,?)", actor, event, target).Error
}
func (r *Repository) Start(ctx context.Context, u User, id []byte, sid string, tokens []byte, expiry time.Time) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		res := tx.Exec("UPDATE public.users SET last_login_at=now() WHERE id=? AND role=? AND status='ACTIVE' AND deleted_at IS NULL", u.ID, u.Role)
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected != 1 {
			return ErrDenied
		}
		if err := tx.Exec("INSERT INTO public.auth_sessions(digest,user_id,sid,tokens,refresh_at) VALUES( ?,?,?,?,?)", id, u.ID, sid, tokens, expiry).Error; err != nil {
			return err
		}
		return audit(tx, u.ID, "login", sid)
	})
}
func (r *Repository) Session(ctx context.Context, id []byte, refresh func(*session) error) (Principal, error) {
	var p Principal
	expired := false
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var row session
		if err := tx.Raw(`SELECT digest,user_id,tokens,refresh_at FROM public.auth_sessions WHERE digest=? AND revoked_at IS NULL AND touched_at>now()-interval '30 days' AND created_at>now()-interval '90 days' FOR UPDATE`, id).Scan(&row).Error; err != nil {
			return err
		}
		if row.UserID == "" {
			return ErrExpired
		}
		if err := tx.Raw(users+"AND u.id=? AND u.status='ACTIVE' AND i.subject IS NOT NULL", row.UserID).Scan(&p.User).Error; err != nil {
			return err
		}
		if p.ID == "" {
			return ErrExpired
		}
		if time.Until(row.RefreshAt) < 30*time.Second {
			if err := refresh(&row); err != nil {
				if !errors.Is(err, ErrExpired) {
					return err
				}
				expired = true
				return tx.Exec("UPDATE public.auth_sessions SET revoked_at=now(),tokens='' WHERE digest=?", id).Error
			}
			if err := tx.Exec("UPDATE public.auth_sessions SET refresh_at=?,tokens=? WHERE digest=?", row.RefreshAt, row.Tokens, id).Error; err != nil {
				return err
			}
		}
		if err := tx.Exec("UPDATE public.auth_sessions SET touched_at=now() WHERE digest=?", id).Error; err != nil {
			return err
		}
		list, err := features(tx)
		if err != nil {
			return err
		}
		p.Permissions = map[string]bool{}
		for _, f := range list {
			p.Permissions[f.Code] = p.Role == "ADMIN" || f.Enabled
		}
		return nil
	})
	if expired && err == nil {
		return Principal{}, ErrExpired
	}
	return p, err
}
func (r *Repository) End(ctx context.Context, id []byte) (session, error) {
	var row session
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Raw("SELECT * FROM public.auth_sessions WHERE digest=? AND revoked_at IS NULL FOR UPDATE", id).Scan(&row).Error; err != nil {
			return err
		}
		if row.UserID == "" {
			return ErrExpired
		}
		if err := tx.Exec("UPDATE public.auth_sessions SET revoked_at=now(),tokens='' WHERE digest=?", id).Error; err != nil {
			return err
		}
		return audit(tx, row.UserID, "logout", "session")
	})
	return row, err
}
func (r *Repository) Backchannel(ctx context.Context, jti, sid, issuer, subject string) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		seen := tx.Exec("INSERT INTO public.logout_events(jti) VALUES(?) ON CONFLICT DO NOTHING", jti)
		if seen.Error != nil || seen.RowsAffected == 0 {
			return seen.Error
		}
		if err := tx.Exec(`UPDATE public.auth_sessions a SET revoked_at=now(),tokens='' FROM public.user_identities i WHERE i.user_id=a.user_id AND i.issuer=? AND (?='' OR i.subject=?) AND (?='' OR a.sid=?) AND revoked_at IS NULL`, issuer, subject, subject, sid, sid).Error; err != nil {
			return err
		}
		return audit(tx, "", "backchannel-logout", sid)
	})
}

type Feature struct {
	Code         string `json:"code"`
	Name         string `json:"name"`
	Description  string `json:"description"`
	Routes       string `json:"routes"`
	Configurable bool   `json:"configurable"`
	Initial      bool   `json:"initial"`
	Enabled      bool   `json:"enabled"`
	Requires     string `json:"requires"`
}

func features(db *gorm.DB) ([]Feature, error) {
	var list []Feature
	err := db.Raw(`SELECT f.*,CASE WHEN configurable THEN coalesce(p.enabled,false) ELSE initial END enabled FROM public.features f LEFT JOIN public.role_permissions p ON p.code=f.code AND p.role='USER' ORDER BY f.name`).Scan(&list).Error
	return list, err
}
func (s *Service) Features(ctx context.Context) ([]Feature, error) {
	return features(s.repo.db.WithContext(ctx))
}
func (s *Service) Permissions(ctx context.Context, actor string, values map[string]bool) error {
	return s.repo.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		list, err := features(tx)
		if err != nil {
			return err
		}
		count := 0
		for _, f := range list {
			if !f.Configurable {
				continue
			}
			count++
			v, ok := values[f.Code]
			if !ok || v && f.Requires != "" && !values[f.Requires] {
				return ErrDenied
			}
			res := tx.Exec("UPDATE public.role_permissions SET enabled=? WHERE role='USER' AND code=?", v, f.Code)
			if res.Error != nil {
				return res.Error
			}
			if res.RowsAffected != 1 {
				return ErrDenied
			}
		}
		if count != len(values) {
			return ErrDenied
		}
		return audit(tx, actor, "permissions", fmt.Sprint(values))
	})
}
