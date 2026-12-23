package main

import (
	"RPG-manager/backend/internal/access"
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"github.com/joho/godotenv"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, "Provisioning failed:", err)
		os.Exit(1)
	}
}
func run() (result error) {
	if err := godotenv.Load(); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	db, err := gorm.Open(postgres.Open(os.Getenv("DATABASE_URL")), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		return errors.New("database unavailable")
	}
	pool, err := db.DB()
	if err != nil {
		return err
	}
	defer func() { result = errors.Join(result, pool.Close()) }()
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
	service, err := access.New(ctx, access.NewRepository(db))
	if err != nil {
		return err
	}
	if len(os.Args) == 2 && os.Args[1] == "host-admin" {
		if os.Getenv("KC_INTERNAL_ORIGIN") != "http://keycloak:8080" || db.Name() != "postgres" {
			return errors.New("host mode required")
		}
		return db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
			if err := tx.Exec("SELECT pg_advisory_xact_lock(8176001)").Error; err != nil {
				return err
			}
			var clean bool
			if err := tx.Raw("SELECT current_database()='nexus' AND current_user='nexus' AND NOT EXISTS (SELECT FROM public.users)").Scan(&clean).Error; err != nil {
				return err
			}
			if !clean {
				return errors.New("not an empty host")
			}
			password, err := service.Create(ctx, "", "", access.Input{Name: "Anfitrião", Username: "nexusadmin", Role: "ADMIN", Status: "ACTIVE"})
			if err != nil {
				return err
			}
			return os.WriteFile("/tmp/first-admin.key", []byte(password), 0600)
		})
	}
	if len(os.Args) == 2 && os.Args[1] == "finalize" {
		return service.Finalize(ctx)
	}
	if len(os.Args) != 2 {
		return errors.New("usage: provision <private-directory|finalize>")
	}
	list, err := service.Users(ctx, "")
	if err != nil {
		return err
	}
	for _, u := range list {
		if u.Subject != "" {
			continue
		}
		if u.Username != "Aryelly" && u.Username != "arygaellindosprasempre" {
			return errors.New("unexpected account")
		}
		file, err := os.OpenFile(filepath.Join(os.Args[1], u.Username+".key"), os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
		if err != nil {
			return err
		}
		password, err := service.Create(ctx, "", u.ID, access.Input{Name: u.Name, Username: u.Username, Role: u.Role, Email: u.Email, Status: u.Status})
		if err != nil {
			return errors.Join(err, file.Close(), os.Remove(file.Name()))
		}
		_, err = file.WriteString(password)
		if err = errors.Join(err, file.Close()); err != nil {
			return err
		}
	}
	return nil
}
