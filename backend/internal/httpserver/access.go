package httpserver

import (
	"RPG-manager/backend/internal/access"
	"RPG-manager/backend/internal/account"
	"RPG-manager/backend/internal/campaigns"
	"RPG-manager/backend/internal/characters"
	"RPG-manager/backend/internal/combat"
	"RPG-manager/backend/internal/content"
	"RPG-manager/backend/internal/dbscope"
	"RPG-manager/backend/internal/encyclopedia"
	"RPG-manager/backend/internal/localimport"
	"RPG-manager/backend/internal/supplements"
	"bytes"
	"context"
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"golang.org/x/time/rate"
)

const cookieName = "__Host-nexus"

type authenticate func(context.Context, string) (access.Principal, error)

func sessionCookie(c *gin.Context, name, value string, age int) {
	http.SetCookie(c.Writer, &http.Cookie{Name: name, Value: value, Path: "/", HttpOnly: true, Secure: true, SameSite: http.SameSiteLaxMode, MaxAge: age})
}
func (a *API) authRoutes(v *gin.RouterGroup) {
	v.GET("/auth/login", func(c *gin.Context) {
		target, flow, err := a.auth.Login(c.Request.Context())
		if err != nil {
			c.Redirect(303, "/login?error=provider")
			return
		}
		sessionCookie(c, "__Host-flow", flow, 300)
		c.Redirect(303, target)
	})
	v.GET("/auth/callback", func(c *gin.Context) {
		flow, _ := c.Cookie("__Host-flow")
		sessionCookie(c, "__Host-flow", "", -1)
		key, err := a.auth.Callback(c.Request.Context(), flow, c.Query("state"), c.Query("code"), c.Query("iss"))
		if err != nil {
			if errors.Is(err, access.ErrUnavailable) {
				c.Redirect(303, "/login?error=provider")
			} else {
				c.Redirect(303, "/login?error=access")
			}
			return
		}
		sessionCookie(c, cookieName, key, 90*86400)
		c.Redirect(303, "/")
	})
	v.POST("/auth/backchannel-logout", func(c *gin.Context) {
		if err := a.auth.Backchannel(c.Request.Context(), c.PostForm("logout_token")); err != nil {
			writeError(c, 400, "INVALID_REQUEST")
			return
		}
		c.Status(200)
	})
	v.POST("/auth/logout", func(c *gin.Context) {
		key, _ := c.Cookie(cookieName)
		sessionCookie(c, cookieName, "", -1)
		if err := a.auth.Logout(c.Request.Context(), key); err != nil && !errors.Is(err, access.ErrExpired) {
			writeError(c, 503, "INTERNAL_ERROR")
			return
		}
		c.Status(204)
	})
}
func boundary(allow map[string]bool) gin.HandlerFunc {
	limiter := rate.NewLimiter(100, 250)
	login := rate.NewLimiter(2, 10)
	return func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")
		c.Header("Referrer-Policy", "no-referrer")
		c.Header("X-Content-Type-Options", "nosniff")
		c.Header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'")
		if !limiter.Allow() || c.FullPath() == "/api/v1/auth/login" && !login.Allow() {
			writeError(c, 429, "INVALID_REQUEST")
			c.Abort()
			return
		}
		if c.Request.Method != "GET" && c.Request.Method != "OPTIONS" && c.FullPath() != "/api/v1/auth/backchannel-logout" && (!allow[c.GetHeader("Origin")] || c.GetHeader("X-Nexus") != "1") {
			writeError(c, 403, "FORBIDDEN")
			c.Abort()
			return
		}
	}
}
func (a *API) protect(c *gin.Context) {
	key, _ := c.Cookie(cookieName)
	p, err := a.session(c.Request.Context(), key)
	if err != nil {
		if errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded) {
			a.failure(c, err, "USER_NOT_FOUND")
		} else if errors.Is(err, access.ErrExpired) {
			writeError(c, 401, "UNAUTHENTICATED")
		} else {
			writeError(c, 503, "INTERNAL_ERROR")
		}
		c.Abort()
		return
	}
	if expected := c.GetHeader("X-Nexus-User"); expected != "" && expected != p.ID {
		writeError(c, 401, "UNAUTHENTICATED")
		c.Abort()
		return
	}
	c.Set("actor", p.ID)
	c.Set("principal", p)
}
func principal(c *gin.Context) access.Principal {
	p, _ := c.MustGet("principal").(access.Principal)
	return p
}
func require(code string) gin.HandlerFunc {
	return func(c *gin.Context) {
		if !principal(c).Can(code) {
			writeError(c, 403, "FORBIDDEN")
			c.Abort()
		}
	}
}
func (a *API) scoped(c *gin.Context, scope access.Scope) *API {
	b := *a
	b.userID = principal(c).ID
	if scope.Store == nil {
		scope.Store = dbscope.New(a.store.DB, b.userID)
		scope.Master = b.userID
	}
	b.store = scope.Store
	db := b.store.DB
	b.account = account.NewService(account.NewRepository(db, b.userID), a.systems, a.media, b.userID)
	b.campaigns = campaigns.NewService(campaigns.NewRepository(db, b.userID), a.systems, a.media)
	b.combat = combat.NewService(combat.NewRepository(db, b.userID))
	b.characters = characters.NewCharacterWithJournal(b.store, a.media, combat.NewRepository(db, scope.Master))
	b.characters.SetActor(b.userID)
	b.skills = characters.NewSkills(b.store)
	b.inventoryEntries = characters.NewInventoryEntries(b.store)
	b.ritualEntries = characters.NewRitualEntries(b.store)
	b.attackEntries = characters.NewAttackEntries(b.store)
	b.supplements = supplements.NewService(db, b.store.UserID)
	b.catalog = content.NewCatalog(b.store)
	b.homebrew = content.NewHomebrew(b.store)
	b.importer = localimport.NewImporter(b.store)
	b.encyclopedia = encyclopedia.NewService(encyclopedia.NewRepository(b.store))
	return &b
}

type endpoint func(*API, *gin.Context)

func (a *API) route(code string, fn endpoint) gin.HandlerFunc {
	return func(c *gin.Context) {
		p := principal(c)
		allowed := p.Can(code)
		if code == "catalog" {
			allowed = p.Can("sheets") || p.Can("linked") || p.Can("master") || p.Can("homebrew") || p.Can("campaigns")
		}
		if code == "personal" {
			allowed = p.Can("sheets") || p.Can("linked")
		}
		if !allowed {
			writeError(c, 403, "FORBIDDEN")
			return
		}
		if code == "catalog" && c.Query("characterId") != "" && strings.Contains(c.FullPath(), "/catalog/") {
			a.sheetRequest(c, access.SheetRequest{ID: c.Query("characterId"), Campaign: c.Query("campaignId")}, fn)
			return
		}
		fn(a.scoped(c, access.Scope{}), c)
	}
}

type buffered struct {
	gin.ResponseWriter
	body   bytes.Buffer
	status int
}

func (w *buffered) WriteHeader(n int)           { w.status = n }
func (w *buffered) Write(b []byte) (int, error) { return w.body.Write(b) }
func (w *buffered) Status() int                 { return w.status }

func (a *API) sheetRequest(c *gin.Context, q access.SheetRequest, fn endpoint) {
	if !validID(q.ID) || q.Player != "" && !validID(q.Player) || q.Campaign != "" && !validID(q.Campaign) {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	w := &buffered{ResponseWriter: c.Writer, status: 200}
	failed := errors.New("operation rolled back")
	err := a.resources.Sheet(c.Request.Context(), principal(c), q, func(scope access.Scope) error {
		c.Writer = w
		defer func() { c.Writer = w.ResponseWriter }()
		fn(a.scoped(c, scope), c)
		if w.status >= 400 {
			return failed
		}
		return nil
	})
	if err != nil && !errors.Is(err, failed) {
		if errors.Is(err, access.ErrDenied) {
			writeError(c, 403, "FORBIDDEN")
			return
		}
		a.failure(c, err, "CHARACTER_NOT_FOUND")
		return
	}
	c.Data(w.status, "application/json; charset=utf-8", w.body.Bytes())
}
func (a *API) registerSheet(r *gin.RouterGroup, method, suffix string, fn endpoint) {
	for _, prefix := range []string{"", "/campaigns/:id", "/admin/users/:id"} {
		if prefix != "" && (method == "DELETE" && suffix == "" || prefix == "/admin/users/:id" && method != "GET") {
			continue
		}
		path := "/character-sheets/:id"
		if prefix != "" {
			path = prefix + "/character-sheets/:characterId"
		}
		r.Handle(method, path+suffix, func(c *gin.Context) {
			q := access.SheetRequest{ID: c.Param("id"), Write: method != "GET", Delete: method == "DELETE" && suffix == "", LockCampaignBeforeSheet: method == "PUT" && suffix == "/powers/:powerId" || method == "PATCH" && suffix == "" || method == "POST" && strings.HasPrefix(suffix, "/level-ups")}
			if prefix != "" {
				if prefix == "/campaigns/:id" {
					q.Campaign = q.ID
				} else {
					q.Player = q.ID
				}
				q.ID = c.Param("characterId")
				c.Params = append(gin.Params{{Key: "id", Value: q.ID}}, c.Params...)
			}
			a.sheetRequest(c, q, fn)
		})
	}
}
func (a *API) summaries(admin bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		id := c.Param("id")
		if !validID(id) {
			writeError(c, 400, "INVALID_REQUEST")
			return
		}
		list, err := a.resources.List(c.Request.Context(), principal(c), id, admin)
		a.accessReply(c, list, err)
	}
}
func (a *API) accessReply(c *gin.Context, out any, err error) {
	switch {
	case errors.Is(err, access.ErrDenied):
		writeError(c, 403, "FORBIDDEN")
	case errors.Is(err, access.ErrConflict):
		writeError(c, 409, "CONFLICT")
	case errors.Is(err, access.ErrUnavailable):
		writeError(c, 503, "INTERNAL_ERROR")
	case err != nil:
		a.failure(c, err, "USER_NOT_FOUND")
	case out == nil:
		c.Status(204)
	default:
		c.JSON(200, out)
	}
}
func (a *API) registerAccess(v *gin.RouterGroup) {
	v.GET("/auth/session", func(c *gin.Context) { c.JSON(200, principal(c)) })
	v.GET("/campaigns/:id/character-sheets", require("master"), a.summaries(false))
	admin := v.Group("/admin", require("admin"))
	admin.GET("/users/:id/character-sheets", a.summaries(true))
	for _, path := range []string{"/features", "/permissions"} {
		admin.GET(path, func(c *gin.Context) {
			f, err := a.auth.Features(c.Request.Context())
			a.accessReply(c, f, err)
		})
	}
	admin.PUT("/permissions/USER", func(c *gin.Context) {
		var in map[string]bool
		if c.ShouldBindJSON(&in) != nil {
			writeError(c, 400, "INVALID_REQUEST")
			return
		}
		a.accessReply(c, nil, a.auth.Permissions(c.Request.Context(), principal(c).ID, in))
	})
	for _, path := range []string{"/users", "/users/:id"} {
		admin.GET(path, func(c *gin.Context) {
			id := c.Param("id")
			if id != "" && !validID(id) {
				writeError(c, 400, "INVALID_REQUEST")
				return
			}
			list, err := a.auth.Users(c.Request.Context(), id)
			if id == "" || err != nil {
				a.accessReply(c, list, err)
				return
			}
			if len(list) == 0 {
				writeError(c, 404, "USER_NOT_FOUND")
				return
			}
			c.JSON(200, list[0])
		})
	}
	admin.POST("/users", a.manage("create"))
	admin.PATCH("/users/:id", a.manage("update"))
	for _, op := range []string{"revoke-sessions", "reset-credential"} {
		admin.POST("/users/:id/"+op, a.manage(op))
	}
}
func (a *API) manage(op string) gin.HandlerFunc {
	return func(c *gin.Context) {
		id := c.Param("id")
		in := access.Input{Role: "USER", Status: "ACTIVE"}
		var patch access.Patch
		if op != "create" && !validID(id) ||
			op == "update" && (c.ShouldBindJSON(&patch) != nil || patch == (access.Patch{}) || patch.Username != nil && !usernamePattern.MatchString(*patch.Username) || patch.Name != nil && strings.TrimSpace(*patch.Name) == "") ||
			op == "create" && (c.ShouldBindJSON(&in) != nil || !usernamePattern.MatchString(in.Username) || strings.TrimSpace(in.Name) == "") {
			writeError(c, 400, "INVALID_REQUEST")
			return
		}
		ctx, actor := c.Request.Context(), principal(c).ID
		var secret string
		var err error
		if op == "create" {
			secret, err = a.auth.Create(ctx, actor, "", in)
		} else {
			secret, err = a.auth.Change(ctx, actor, id, op, patch)
		}
		a.accessReply(c, gin.H{"temporaryPassword": secret}, err)
	}
}
