package media

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"image"
	"image/png"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
)

func TestStorageUploadAndAssociation(t *testing.T) {
	var mu sync.Mutex
	var putPath, contentType string
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		if r.Method == http.MethodPut {
			putPath = r.URL.Path
			contentType = r.Header.Get("Content-Type")
		}
		w.WriteHeader(http.StatusOK)
	}))
	defer server.Close()
	for key, value := range map[string]string{"S3_ENDPOINT": server.URL, "S3_PUBLIC_URL": server.URL + "/media", "S3_BUCKET": "media", "S3_ACCESS_KEY": "test-access", "S3_SECRET_KEY": "test-secret", "S3_REGION": "us-east-1"} {
		t.Setenv(key, value)
	}
	s, err := New(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	var data bytes.Buffer
	if err = png.Encode(&data, image.NewRGBA(image.Rect(0, 0, 2, 2))); err != nil {
		t.Fatal(err)
	}
	url, hash, err := s.PutImage(context.Background(), "users/test/profile", data.Bytes())
	if err != nil {
		t.Fatal(err)
	}
	sum := sha256.Sum256(data.Bytes())
	expectedHash := hex.EncodeToString(sum[:])
	if hash != expectedHash || url != server.URL+"/media/users/test/profile/"+expectedHash+".png" {
		t.Fatal("upload URL or content hash incorrect")
	}
	mu.Lock()
	path, mime := putPath, contentType
	mu.Unlock()
	if !strings.HasSuffix(path, expectedHash+".png") || mime != "image/png" {
		t.Fatal("incorrect storage request")
	}
	if err = s.ValidateAssociation(context.Background(), url, "test", "profile"); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	_, _, err = s.PutImage(ctx, "users/test/profile", data.Bytes())
	if !errors.Is(err, context.Canceled) {
		t.Fatal(err)
	}
	if err = s.Provision(context.Background()); err != nil {
		t.Fatal(err)
	}
}

func TestStorageConfigurationRejectsInvalidEndpoints(t *testing.T) {
	for _, endpoint := range []string{"", "file:///tmp/media", "http://user:password@example.com", "https://example.com?secret=true", "https://example.com#fragment"} {
		t.Run(endpoint, func(t *testing.T) {
			t.Setenv("S3_ENDPOINT", endpoint)
			t.Setenv("S3_PUBLIC_URL", "https://media.example.com")
			if _, err := New(context.Background()); err == nil {
				t.Fatal("invalid configuration accepted")
			}
		})
	}
}
