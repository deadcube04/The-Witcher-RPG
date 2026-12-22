package httpserver

import (
	"RPG-manager/backend/internal/media"
	"errors"
	"io"
	"mime"
	"net/http"
	"regexp"
	"strings"

	"github.com/gin-gonic/gin"
)

func (a *API) uploadImage(c *gin.Context) {
	kind, _, err := mime.ParseMediaType(c.GetHeader("Content-Type"))
	if err != nil || kind != "multipart/form-data" {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	// Keep the bounded form in memory; do not leave uploaded temporary files.
	if err := c.Request.ParseMultipartForm(media.MaxBytes + (64 << 10)); err != nil {
		var tooLarge *http.MaxBytesError
		status := http.StatusBadRequest
		if errors.As(err, &tooLarge) {
			status = http.StatusRequestEntityTooLarge
		}
		writeError(c, status, "INVALID_REQUEST")
		return
	}
	form := c.Request.MultipartForm
	if form == nil || len(form.File) != 1 || len(form.File["file"]) != 1 || len(form.Value) != 1 || len(form.Value["purpose"]) != 1 {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	purpose := form.Value["purpose"][0]
	if purpose != "profile" && purpose != "character" && purpose != "campaign" {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	p := principal(c)
	if purpose == "campaign" && !p.Can("campaigns") || purpose == "character" && !p.Can("linked") && !p.Can("sheets") && !p.Can("master") {
		writeError(c, 403, "FORBIDDEN")
		return
	}
	if _, err := a.account.Profile(c.Request.Context()); err != nil {
		a.failure(c, err, "USER_NOT_FOUND")
		return
	}
	file, err := form.File["file"][0].Open()
	if err != nil {
		a.failure(c, err, "CONTENT_NOT_FOUND")
		return
	}
	data, readErr := io.ReadAll(io.LimitReader(file, media.MaxBytes+1))
	closeErr := file.Close()
	if readErr != nil {
		a.failure(c, readErr, "CONTENT_NOT_FOUND")
		return
	}
	if closeErr != nil {
		a.failure(c, closeErr, "CONTENT_NOT_FOUND")
		return
	}
	if len(data) > media.MaxBytes {
		writeError(c, 413, "INVALID_REQUEST")
		return
	}
	imageURL, _, err := a.media.PutImage(c.Request.Context(), "users/"+a.userID+"/"+purpose, data)
	if err != nil {
		a.failure(c, err, "CONTENT_NOT_FOUND")
		return
	}
	c.JSON(http.StatusCreated, gin.H{"imageUrl": imageURL})
}

var objectName = regexp.MustCompile("^[a-f0-9]{64}[.](jpeg|png|webp)$")

func (a *API) privateImage(c *gin.Context) {
	key := strings.TrimPrefix(c.Param("key"), "/")
	parts := strings.Split(key, "/")
	if len(parts) == 2 && parts[0] == "bestiary" && objectName.MatchString(parts[1]) {
		if !principal(c).Can("bestiary") {
			writeError(c, 403, "FORBIDDEN")
			return
		}
		a.sendImage(c, key)
		return
	}
	if len(parts) != 4 || parts[0] != "users" || !validID(parts[1]) || !objectName.MatchString(parts[3]) {
		writeError(c, 404, "CONTENT_NOT_FOUND")
		return
	}
	p := principal(c)
	ok := parts[1] == p.ID && (parts[2] == "profile" || parts[2] == "campaign" && p.Can("campaigns") || parts[2] == "character" && (p.Can("sheets") || p.Can("linked") || p.Can("master")))
	if !ok && parts[2] == "character" {
		var err error
		ok, err = a.resources.Image(c.Request.Context(), p, a.media.URL(key))
		if err != nil {
			a.failure(c, err, "CONTENT_NOT_FOUND")
			return
		}
	}
	if !ok {
		writeError(c, 403, "FORBIDDEN")
		return
	}
	a.sendImage(c, key)
}
func (a *API) sendImage(c *gin.Context, key string) {
	data, mime, err := a.media.Read(c.Request.Context(), key)
	if err != nil {
		writeError(c, 404, "CONTENT_NOT_FOUND")
		return
	}
	c.Data(200, mime, data)
}
