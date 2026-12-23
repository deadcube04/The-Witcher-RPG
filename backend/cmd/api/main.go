package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/joho/godotenv"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"

	"RPG-manager/backend/internal/access"
	"RPG-manager/backend/internal/bestiary"
	"RPG-manager/backend/internal/dbscope"
	"RPG-manager/backend/internal/httpserver"
	"RPG-manager/backend/internal/media"
	"RPG-manager/backend/internal/observability"
	"RPG-manager/backend/internal/systems"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	if err := run(logger); err != nil {
		logger.Error("api stopped", "error_type", fmt.Sprintf("%T", err))
		os.Exit(1)
	}
}

func run(logger *slog.Logger) error {
	if err := godotenv.Load(); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	url := os.Getenv("DATABASE_URL")

	addr := os.Getenv("HTTP_ADDR")
	if addr == "" {
		addr = "127.0.0.1:8080"
	}
	validAddr := strings.HasPrefix(addr, "127.0.0.1:")
	if os.Getenv("KC_INTERNAL_ORIGIN") != "" {
		validAddr = addr == "0.0.0.0:8080" && os.Getenv("TABLE_ENABLED") == "false" && os.Getenv("CORS_ALLOWED_ORIGINS") == os.Getenv("NEXUS_ORIGIN")
	}
	if url == "" || !validAddr {
		return errors.New("DATABASE_URL and valid HTTP_ADDR are required")
	}
	db, err := gorm.Open(postgres.Open(url), &gorm.Config{TranslateError: true, Logger: observability.NewGORMLogger(logger)})
	if err != nil {
		return errors.New("database connection failed")
	}
	sqlDB, err := db.DB()
	if err != nil {
		return err
	}
	defer func() {
		if closeErr := sqlDB.Close(); closeErr != nil {
			logger.Error("close database", "error_type", fmt.Sprintf("%T", closeErr))
		}
	}()
	configurePool(sqlDB)
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	store := dbscope.New(db, "")
	auth, err := access.New(ctx, access.NewRepository(db))
	if err != nil {
		return err
	}
	imageStorage, err := media.New(ctx)
	if err != nil {
		return err
	}
	systemService := systems.NewService(systems.NewRepository(db))
	bestiaryService := bestiary.NewService(bestiary.NewRepository(db))
	errorRepository := observability.NewGORMRepository(db)
	errorService := observability.NewService(errorRepository)
	if _, err := errorService.CleanupExpired(ctx, 500); err != nil {
		logger.Error("expired error cleanup failed", "error_type", "database")
	}
	maintenanceCtx, stopMaintenance := context.WithCancel(ctx)
	var maintenanceDone = make(chan struct{})
	go func() {
		defer close(maintenanceDone)
		cleanupTicker := time.NewTicker(time.Hour)
		defer cleanupTicker.Stop()
		for {
			select {
			case <-maintenanceCtx.Done():
				return
			case <-cleanupTicker.C:
				if _, err := errorService.CleanupExpired(maintenanceCtx, 500); err != nil && maintenanceCtx.Err() == nil {
					logger.Error("expired error cleanup failed", "error_type", "database")
				}
			}
		}
	}()
	defer func() { stopMaintenance(); <-maintenanceDone }()
	origins := strings.Split(os.Getenv("CORS_ALLOWED_ORIGINS"), ",")
	handler, err := httpserver.New(httpserver.Dependencies{
		Media: imageStorage, Store: store, Logger: logger, Errors: errorService, Systems: systemService, Bestiary: bestiaryService, Auth: auth, Session: auth.Session,
	}, origins)
	if err != nil {
		return err
	}
	server := &http.Server{
		Addr: addr, Handler: handler,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    1 << 20,
	}
	return serve(ctx, server, logger)
}

func configurePool(db *sql.DB) {
	db.SetMaxOpenConns(10)
	db.SetMaxIdleConns(5)
	db.SetConnMaxLifetime(30 * time.Minute)
	db.SetConnMaxIdleTime(5 * time.Minute)
}
