package httpserver

import (
	"context"
	"net/http"
	"net/url"
	"strconv"
	"time"

	"RPG-manager/backend/internal/encyclopedia"

	"github.com/gin-gonic/gin"
)

func (a *API) listEncyclopedia(c *gin.Context) {
	c.Header("Cache-Control", "private, no-store")
	in := encyclopedia.ListInput{Category: c.Param("category"), Limit: 24}
	query, parseErr := url.ParseQuery(c.Request.URL.RawQuery)
	if parseErr != nil {
		writeError(c, http.StatusBadRequest, "INVALID_REQUEST")
		return
	}
	for key, values := range query {
		if len(values) != 1 {
			writeError(c, http.StatusBadRequest, "INVALID_REQUEST")
			return
		}
		switch key {
		case "q":
			in.Query = values[0]
		case "provenance":
			if values[0] == "" {
				writeError(c, http.StatusBadRequest, "INVALID_REQUEST")
				return
			}
			in.Provenance = values[0]
		case "cursor":
			if values[0] == "" {
				writeError(c, http.StatusBadRequest, "INVALID_REQUEST")
				return
			}
			in.Cursor = values[0]
		case "limit":
			limit, err := strconv.Atoi(values[0])
			if err != nil || limit < 1 || limit > 50 || strconv.Itoa(limit) != values[0] {
				writeError(c, http.StatusBadRequest, "INVALID_REQUEST")
				return
			}
			in.Limit = limit
		default:
			writeError(c, http.StatusBadRequest, "INVALID_REQUEST")
			return
		}
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), 10*time.Second)
	defer cancel()
	value, err := a.encyclopedia.List(ctx, in)
	if err != nil {
		a.failure(c, err, "CONTENT_NOT_FOUND")
		return
	}
	c.JSON(http.StatusOK, value)
}
func (a *API) getEncyclopediaDetail(c *gin.Context) {
	c.Header("Cache-Control", "private, no-store")
	query, parseErr := url.ParseQuery(c.Request.URL.RawQuery)
	if parseErr != nil || len(query) != 0 {
		writeError(c, http.StatusBadRequest, "INVALID_REQUEST")
		return
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), 10*time.Second)
	defer cancel()
	value, err := a.encyclopedia.Detail(ctx, c.Param("category"), c.Param("id"))
	if err != nil {
		a.failure(c, err, "CONTENT_NOT_FOUND")
		return
	}
	c.JSON(http.StatusOK, value)
}
