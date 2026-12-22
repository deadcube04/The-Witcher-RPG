package access

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"testing"

	"github.com/gin-gonic/gin/binding"
	"golang.org/x/oauth2"
)

func TestPartialAccountChange(t *testing.T) {
	u := User{Name: "Before", Role: "ADMIN", Status: "SUSPENDED", Username: "existing", Email: "admin@example.com"}
	var patch Patch
	if err := binding.JSON.BindBody([]byte(`{"name":"After"}`), &patch); err != nil {
		t.Fatal(err)
	}
	i := patch.apply(u)
	if i.Name != "After" || i.Role != u.Role || i.Status != u.Status || i.Email != u.Email || i.Username != u.Username {
		t.Fatal("unexpected field modified")
	}
	if err := binding.JSON.BindBody([]byte(`{"email":""}`), &patch); err != nil || patch.apply(u).Email != "" {
		t.Fatal("could not clear email", err)
	}
	if err := binding.JSON.BindBody([]byte(`{"role":"owner"}`), &patch); err == nil {
		t.Fatal("invalid role accepted")
	}
}

func TestPasswordOnlyPreservesPasswordAndOtherRequiredActions(t *testing.T) {
	var removed []string
	var actions []string
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch {
		case r.URL.Path == "/token":
			_, err := w.Write([]byte(`{"access_token":"test","token_type":"Bearer","expires_in":60}`))
			if err != nil {
				t.Error(err)
			}
		case r.Method == "GET" && r.URL.Path == "/admin/realms/test/users/user":
			if err := json.NewEncoder(w).Encode(map[string]any{"requiredActions": []string{"CONFIGURE_TOTP", "UPDATE_PASSWORD"}}); err != nil {
				t.Error(err)
			}
		case r.Method == "PUT" && r.URL.Path == "/admin/realms/test/users/user":
			var profile struct{ RequiredActions []string }
			if err := json.NewDecoder(r.Body).Decode(&profile); err != nil {
				t.Error(err)
			}
			actions = profile.RequiredActions
			w.WriteHeader(204)
		case r.Method == "GET" && r.URL.Path == "/admin/realms/test/users/user/credentials":
			_, err := w.Write([]byte(`[{"id":"password-id","type":"password"},{"id":"otp-id","type":"otp"}]`))
			if err != nil {
				t.Error(err)
			}
		case r.Method == "DELETE":
			removed = append(removed, r.URL.Path)
			w.WriteHeader(204)
		default:
			t.Errorf("unexpected request %s %s", r.Method, r.URL.Path)
			w.WriteHeader(400)
		}
	}))
	defer server.Close()
	s := &Service{issuer: server.URL + "/realms/test", management: "test-secret", http: server.Client(), oauth: oauth2.Config{Endpoint: oauth2.Endpoint{TokenURL: server.URL + "/token"}}}
	if err := s.passwordOnly(context.Background(), "user"); err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(actions, []string{"UPDATE_PASSWORD"}) || !slices.Equal(removed, []string{"/admin/realms/test/users/user/credentials/otp-id"}) {
		t.Fatal("password-only configuration modified unrelated credentials or actions")
	}
}
