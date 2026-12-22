package main

import (
	"RPG-manager/backend/internal/media"
	"context"
	"errors"
	"fmt"
	"os"
	"time"

	"github.com/joho/godotenv"
)

func main() {
	if err := godotenv.Load(); err != nil && !errors.Is(err, os.ErrNotExist) {
		fmt.Fprintln(os.Stderr, "Invalid environment")
		os.Exit(1)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 45*time.Second)
	defer cancel()
	storage, err := media.New(ctx)
	if err == nil {
		err = storage.Provision(ctx)
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, "Storage initialization failed.")
		os.Exit(1)
	}
	fmt.Println("Private media bucket ready.")
}
