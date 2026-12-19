package main

import (
	"RPG-manager/backend/internal/httpserver"
	"context"
	"crypto/tls"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"net/netip"
	"os"
	"time"
)

func tableListener(api http.Handler) (*http.Server, net.Listener, *os.Root, error) {
	addr, err := netip.ParseAddrPort(os.Getenv("TABLE_ADDR"))
	pass := os.Getenv("TABLE_PASSWORD")
	if err != nil || !addr.Addr().IsPrivate() || addr.Port() == 0 || len(pass) < 20 {
		return nil, nil, nil, errors.New("invalid table configuration")
	}
	cert, err := tls.LoadX509KeyPair(os.Getenv("TABLE_CERT"), os.Getenv("TABLE_KEY"))
	if err != nil {
		return nil, nil, nil, fmt.Errorf("load table certificate: %w", err)
	}
	if cert.Leaf == nil || cert.Leaf.VerifyHostname(addr.Addr().String()) != nil || time.Now().Before(cert.Leaf.NotBefore) || time.Now().After(cert.Leaf.NotAfter) {
		return nil, nil, nil, errors.New("certificate must cover table address")
	}
	root, err := os.OpenRoot(os.Getenv("TABLE_DIST"))
	if err != nil {
		return nil, nil, nil, err
	}
	if _, err = root.Stat("index.html"); err != nil {
		return nil, nil, nil, errors.Join(err, root.Close())
	}
	ln, err := net.Listen("tcp", addr.String())
	if err != nil {
		return nil, nil, nil, errors.Join(err, root.Close())
	}
	server := &http.Server{Addr: addr.String(), Handler: httpserver.TableHandler(api, root.FS(), addr.String(), pass),
		TLSConfig:         &tls.Config{Certificates: []tls.Certificate{cert}, MinVersion: tls.VersionTLS12},
		ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 1 << 20}
	return server, ln, root, nil
}
func serve(ctx context.Context, local *http.Server, logger *slog.Logger) (result error) {
	stopped := make(chan error, 2)
	live := []*http.Server{local}
	local.BaseContext = func(net.Listener) context.Context { return ctx }
	if os.Getenv("TABLE_ENABLED") == "true" {
		table, listener, root, err := tableListener(local.Handler)
		if err != nil {
			logger.Error("table disabled: check private address, certificate, credential and frontend build", "error_type", fmt.Sprintf("%T", err))
		} else {
			defer func() { result = errors.Join(result, root.Close()) }()
			table.BaseContext = local.BaseContext
			live = append(live, table)
			go func() { stopped <- table.ServeTLS(listener, "", "") }()
			logger.Info("table listening", "address", table.Addr)
		}
	}
	go func() { stopped <- local.ListenAndServe() }()
	logger.Info("api listening", "address", local.Addr)
	select {
	case err := <-stopped:
		if !errors.Is(err, http.ErrServerClosed) {
			result = err
		}
	case <-ctx.Done():
	}
	shutdown, cancel := context.WithTimeout(context.WithoutCancel(ctx), 25*time.Second)
	defer cancel()
	for _, srv := range live {
		if err := srv.Shutdown(shutdown); err != nil {
			result = errors.Join(result, err, srv.Close())
		}
	}
	return result
}
