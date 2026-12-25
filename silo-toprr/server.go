package main

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"strconv"
	"strings"

	pluginv1 "github.com/Silo-Server/silo-plugin-sdk/pkg/pluginproto/silo/plugin/v1"
)

//go:embed web/page.html
var pageHTML []byte

// presence says which TMDB ids the Silo library already holds, keyed by id.
type presence func(ctx context.Context, mediaType string, ids []string) map[string]string

type routes struct {
	pluginv1.UnimplementedHttpRoutesServer
	lists   *Lists
	present presence
}

func (s *routes) Handle(ctx context.Context, req *pluginv1.HandleHTTPRequest) (*pluginv1.HandleHTTPResponse, error) {
	if req.GetMethod() != "GET" {
		return reply(405, "text/plain", []byte("method not allowed")), nil
	}
	arg := func(name string) string { return req.GetQuery().GetFields()[name].GetStringValue() }
	switch strings.TrimSuffix(req.GetPath(), "/") {
	case "/toprr":
		res := reply(200, "text/html; charset=utf-8", pageHTML)
		res.Headers["Content-Security-Policy"] = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https://image.tmdb.org; connect-src 'self'; base-uri 'none'"
		return res, nil
	case "/toprr/api/ping":
		return jsonReply(map[string]bool{"ok": true}, nil), nil
	case "/toprr/api/brands":
		return jsonReply(map[string]any{
			"services": s.lists.ServiceLogos(ctx),
			"studios":  withImageURLs(studios),
			"networks": withImageURLs(networks),
			"ready":    s.lists.settings().TMDBKey != "",
		}, nil), nil
	case "/toprr/api/top":
		page, err := s.lists.Top(ctx, arg("slug"), arg("media"))
		s.mark(ctx, page.Titles)
		return jsonReply(page, err), nil
	case "/toprr/api/browse":
		n, _ := strconv.Atoi(arg("page"))
		page, err := s.lists.Browse(ctx, arg("kind"), arg("slug"), arg("media"), n)
		s.mark(ctx, page.Titles)
		return jsonReply(page, err), nil
	}
	return reply(404, "text/plain", []byte("not found")), nil
}

// mark fills Library on the titles Silo already has. All titles share one media type.
func (s *routes) mark(ctx context.Context, titles []Title) {
	if len(titles) == 0 || s.present == nil {
		return
	}
	ids := make([]string, len(titles))
	for i, t := range titles {
		ids[i] = strconv.Itoa(t.ID)
	}
	found := s.present(ctx, tmdbKind(titles[0].Media), ids)
	for i := range titles {
		titles[i].Library = found[strconv.Itoa(titles[i].ID)]
	}
}

func reply(status int32, contentType string, body []byte) *pluginv1.HandleHTTPResponse {
	return &pluginv1.HandleHTTPResponse{StatusCode: status, Body: body, Headers: map[string]string{
		"Content-Type":           contentType,
		"Cache-Control":          "private, no-cache",
		"X-Content-Type-Options": "nosniff",
	}}
}

func jsonReply(value any, err error) *pluginv1.HandleHTTPResponse {
	status := int32(200)
	if err != nil {
		status = 502
		if errors.Is(err, errNoKey) {
			status = 409
		}
		value = map[string]string{"error": err.Error()}
	}
	body, _ := json.Marshal(value)
	return reply(status, "application/json", body)
}
