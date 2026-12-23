package httpserver

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"os"
	"runtime/debug"
	"strings"
	"time"

	"RPG-manager/backend/internal/access"
	"RPG-manager/backend/internal/account"
	"RPG-manager/backend/internal/bestiary"
	"RPG-manager/backend/internal/campaigns"
	"RPG-manager/backend/internal/characters"
	"RPG-manager/backend/internal/combat"
	"RPG-manager/backend/internal/content"
	"RPG-manager/backend/internal/dbscope"
	"RPG-manager/backend/internal/encyclopedia"
	"RPG-manager/backend/internal/localimport"
	"RPG-manager/backend/internal/media"
	"RPG-manager/backend/internal/observability"
	"RPG-manager/backend/internal/supplements"
	"RPG-manager/backend/internal/systems"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

type API struct {
	auth             *access.Service
	resources        *access.Repository
	session          authenticate
	combat           *combat.Service
	media            *media.Storage
	store            *dbscope.Scope
	logger           *slog.Logger
	account          *account.Service
	systems          *systems.Service
	campaigns        *campaigns.Service
	characters       *characters.Character
	skills           *characters.Skills
	inventoryEntries *characters.InventoryEntries
	ritualEntries    *characters.RitualEntries
	attackEntries    *characters.AttackEntries
	bestiary         *bestiary.Service
	catalog          *content.Catalog
	homebrew         *content.Homebrew
	importer         *localimport.Importer
	errors           *observability.Service
	supplements      *supplements.Service
	encyclopedia     *encyclopedia.Service
	userID           string
}

type Dependencies struct {
	Auth     *access.Service
	Session  authenticate
	Store    *dbscope.Scope
	Logger   *slog.Logger
	Errors   *observability.Service
	Media    *media.Storage
	Systems  *systems.Service
	Bestiary *bestiary.Service
}

func New(deps Dependencies, origins []string) (http.Handler, error) {
	store, logger := deps.Store, deps.Logger
	if deps.Session == nil || logger == nil || deps.Errors == nil {
		return nil, errors.New("logger and error observability service are required")
	}
	allow := make(map[string]bool)
	for _, raw := range origins {
		origin := strings.TrimSpace(raw)
		if origin == "" {
			continue
		}
		if !access.ValidOrigin(origin) || strings.Contains(origin, "*") {
			return nil, errors.New("CORS origin must be HTTPS or loopback HTTP")
		}
		allow[origin] = true
	}
	if len(allow) == 0 {
		return nil, errors.New("CORS_ALLOWED_ORIGINS is required")
	}
	gin.SetMode(gin.ReleaseMode)
	gin.EnableJsonDecoderDisallowUnknownFields()
	r := gin.New()
	if err := r.SetTrustedProxies(nil); err != nil {
		return nil, err
	}
	r.Use(bodyLimit(1<<20), boundary(allow), requestLog(logger, deps.Errors), gin.CustomRecoveryWithWriter(io.Discard, recoverRequest(logger)), localRequest(allow))
	r.Use(cors.New(cors.Config{AllowOrigins: keys(allow), AllowMethods: []string{"GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"}, AllowCredentials: true, AllowHeaders: []string{"X-Nexus-User", "X-Nexus", "Accept", "Content-Type", "X-Request-ID"}, ExposeHeaders: []string{"X-Request-ID"}, MaxAge: 12 * time.Hour}))
	a := &API{auth: deps.Auth, session: deps.Session, media: deps.Media, store: store, logger: logger, errors: deps.Errors, systems: deps.Systems, bestiary: deps.Bestiary}
	if store != nil {
		a.resources = access.NewRepository(store.DB)
	}
	r.GET("/api/health", func(c *gin.Context) { c.JSON(200, gin.H{"status": "ok"}) })
	r.GET("/api/ready", a.ready)
	a.authRoutes(r.Group("/api/v1"))
	r.Use(a.protect)
	registerSwagger(r.Group("", require("admin")))
	v1 := r.Group("/api/v1")
	a.registerAccess(v1)
	a.register(v1)
	a.registerCombat(v1.Group("", require("combat")))
	a.registerErrorAdmin(v1.Group("/admin/errors", require("admin")))
	a.registerSupplementAdmin(v1.Group("/admin/supplements", require("admin")))
	return r, nil
}

func keys(m map[string]bool) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	return out
}

func requestLog(logger *slog.Logger, service *observability.Service) gin.HandlerFunc {
	return func(c *gin.Context) {
		b := make([]byte, 12)
		if _, err := rand.Read(b); err != nil {
			c.AbortWithStatus(http.StatusInternalServerError)
			return
		}
		id := hex.EncodeToString(b)
		c.Set("request_id", id)
		c.Header("X-Request-ID", id)
		start := time.Now()
		requestHeaders := safeRequestHeaders(c.Request.Header)
		bodyCapture := &requestBodyCapture{ReadCloser: c.Request.Body}
		if !strings.HasPrefix(c.GetHeader("Content-Type"), "multipart/") {
			c.Request.Body = bodyCapture
		}
		writer := &captureWriter{ResponseWriter: c.Writer}
		if !strings.HasSuffix(c.Request.URL.Path, "/changes") {
			c.Writer = writer
		}
		c.Next()
		status := c.Writer.Status()
		route := c.FullPath()
		if route == "" {
			route = "[unmatched]"
		}
		level := slog.LevelInfo
		if status >= 400 && status < 500 && status != statusClientClosedRequest {
			level = slog.LevelWarn
		} else if status >= 500 {
			level = slog.LevelError
		}
		attrs := []any{"request_id", id, "method", c.Request.Method, "route", route, "status", status, "duration_ms", time.Since(start).Milliseconds()}
		logger.Log(c.Request.Context(), level, "http request", attrs...)
		if os.Getenv("KC_INTERNAL_ORIGIN") != "" || strings.HasPrefix(route, "/api/v1/auth/") || strings.HasPrefix(route, "/api/v1/admin/users") || status == 401 || status < 400 || status == statusClientClosedRequest {
			return
		}
		requestBody, requestBodyErr := captureJSONBytes(bodyCapture.body.Bytes(), bodyCapture.truncated)
		responseBody, responseBodyErr := captureJSONBytes(writer.body.Bytes(), writer.truncated)
		code := responseErrorCode(responseBody, status)
		failureKind, message, panicStack := failureDetails(c, status)
		if requestBodyErr != nil {
			requestBody = omittedBody(requestBodyErr.Error())
		}
		if responseBodyErr != nil {
			responseBody = omittedBody(responseBodyErr.Error())
		}
		input := observability.OccurrenceInput{
			RequestID: id, UserID: c.GetString("actor"), Method: c.Request.Method, Route: route,
			Status: status, ErrorCode: code, FailureKind: failureKind, ErrorMessage: message,
			PanicStack: panicStack, RequestHeaders: requestHeaders,
			ResponseHeaders: safeResponseHeaders(c.Writer.Header()), RequestBody: requestBody, ResponseBody: responseBody,
		}
		if err := service.Record(c.Request.Context(), input); err != nil {
			logger.Error("http error persistence failed", "request_id", id, "status", status, "error_type", fmt.Sprintf("%T", err))
		}
	}
}

func recoverRequest(logger *slog.Logger) gin.RecoveryFunc {
	return func(c *gin.Context, recovered any) {
		stack := debug.Stack()
		c.Set("panic_stack", string(stack))
		c.Set("failure_kind", "panic")
		c.Set("failure_message", fmt.Sprintf("panic (%T)", recovered))
		requestID, _ := c.Get("request_id")
		logger.Error("http panic recovered", "request_id", requestID, "route", c.FullPath(), "panic_type", fmt.Sprintf("%T", recovered), "stack", string(stack))
		c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": gin.H{"code": "INTERNAL_ERROR", "message": errorMessage("INTERNAL_ERROR")}})
	}
}

func localRequest(allowed map[string]bool) gin.HandlerFunc {
	if os.Getenv("KC_INTERNAL_ORIGIN") != "" {
		public := os.Getenv("NEXUS_ORIGIN")
		return func(c *gin.Context) {
			host, path := c.Request.Host, c.FullPath()
			health := host == "127.0.0.1:8080" && path == "/api/ready"
			logout := host == "api:8080" && path == "/api/v1/auth/backchannel-logout"
			if !health && !logout && ("https://"+host != public || !allowed[public] || path == "/api/v1/auth/backchannel-logout") {
				writeError(c, 400, "INVALID_REQUEST")
				c.Abort()
				return
			}
			if origin := c.GetHeader("Origin"); origin != "" && origin != public {
				writeError(c, 403, "INVALID_REQUEST")
				c.Abort()
				return
			}
			c.Next()
		}
	}
	return func(c *gin.Context) {
		host := c.Request.Host
		if !(c.FullPath() == "/api/v1/auth/backchannel-logout" && host == "host.docker.internal:8080") && !strings.HasPrefix(host, "127.0.0.1:") && !strings.HasPrefix(host, "localhost:") {
			writeError(c, http.StatusBadRequest, "INVALID_REQUEST")
			c.Abort()
			return
		}
		origin := c.GetHeader("Origin")
		// Swagger UI sends Origin on same-origin writes. Only cross-origin
		// requests need an explicit entry in the frontend allowlist.
		if origin != "" && origin != "http://"+host && !allowed[origin] {
			writeError(c, http.StatusForbidden, "INVALID_REQUEST")
			c.Abort()
			return
		}
		c.Next()
	}
}

func bodyLimit(n int64) gin.HandlerFunc {
	return func(c *gin.Context) {
		limit := n
		if c.Request.Method == http.MethodPost && c.Request.URL.Path == "/api/v1/media/images" {
			limit = media.MaxBytes + (64 << 10)
		}
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, limit)
		c.Next()
	}
}

func writeError(c *gin.Context, status int, code string) {
	c.JSON(status, gin.H{"error": gin.H{"code": code, "message": errorMessage(code)}})
}

func errorMessage(code string) string {
	switch code {
	case "UNAUTHENTICATED":
		return "Entre novamente para continuar."
	case "INVALID_REQUEST":
		return "Confira os campos informados."
	case "USER_NOT_FOUND":
		return "Perfil não encontrado."
	case "CAMPAIGN_NOT_FOUND":
		return "Campanha não encontrada."
	case "COMBAT_NOT_FOUND":
		return "Combate não encontrado."
	case "CHARACTER_NOT_FOUND":
		return "Ficha não encontrada."
	case "RPG_SYSTEM_NOT_FOUND":
		return "Sistema não encontrado."
	case "SYSTEM_MISMATCH":
		return "A ficha e a campanha precisam usar o mesmo sistema."
	case "CONTENT_NOT_FOUND":
		return "Este conteúdo não está mais disponível."
	case "CONTENT_IN_USE":
		return "Este conteúdo ainda está em uso por uma ou mais fichas."
	case "CONTENT_ALREADY_ADDED":
		return "Este conteúdo já foi adicionado à ficha."
	case "CONFLICT":
		return "Esta alteração conflita com os dados existentes."
	case "FORBIDDEN":
		return "Você não tem permissão para acessar esta área."
	case "ERROR_LOG_NOT_FOUND":
		return "Este registro de erro não está mais disponível."
	default:
		return "Não foi possível concluir a operação."
	}
}

func (a *API) ready(c *gin.Context) {
	ctx := c.Request.Context()
	var n int
	if err := a.store.DB.WithContext(ctx).Raw("SELECT 1").Scan(&n).Error; err != nil {
		writeError(c, http.StatusServiceUnavailable, "INTERNAL_ERROR")
		return
	}
	c.JSON(http.StatusOK, gin.H{"status": "ready"})
}
