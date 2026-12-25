package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	pluginv1 "github.com/Silo-Server/silo-plugin-sdk/pkg/pluginproto/silo/plugin/v1"
	"google.golang.org/protobuf/types/known/structpb"
)

func fixture(t *testing.T) *routes {
	t.Helper()
	api := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		switch {
		case r.URL.Path == "/discover/movie" && q.Get("with_watch_providers") == "8|1796" && q.Get("watch_region") == "GB":
			_, _ = w.Write([]byte(`{"page":1,"total_pages":900,"results":[{"id":603,"title":"The Matrix","release_date":"1999-03-31","poster_path":"/m.jpg"}]}`))
		case r.URL.Path == "/discover/tv" && q.Get("with_companies") == "3":
			_, _ = w.Write([]byte(`{"page":1,"total_pages":1,"results":[{"id":7,"name":"Show","first_air_date":"2020-01-01"}]}`))
		case r.URL.Path == "/shows/top" && r.Header.Get("X-API-Key") == "top-key":
			_, _ = w.Write([]byte(`[{"tmdbId":"tv/1","showType":"series"},{"tmdbId":"movie/550","showType":"movie"}]`))
		case r.URL.Path == "/movie/550":
			_, _ = w.Write([]byte(`{"id":550,"title":"Fight Club"}`))
		default:
			w.WriteHeader(http.StatusUnauthorized)
		}
	}))
	t.Cleanup(api.Close)
	lists := newLists()
	lists.tmdbBase, lists.topBase = api.URL, api.URL
	lists.configure(settings{TMDBKey: "secret-key"})
	return &routes{lists: lists, present: func(_ context.Context, kind string, ids []string) map[string]string {
		if kind == "movie" {
			return map[string]string{"603": "abc"}
		}
		return nil
	}}
}

func call(t *testing.T, s *routes, path string, query map[string]any) (int32, string) {
	t.Helper()
	q, err := structpb.NewStruct(query)
	if err != nil {
		t.Fatal(err)
	}
	res, err := s.Handle(context.Background(), &pluginv1.HandleHTTPRequest{Method: "GET", Path: path, Query: q})
	if err != nil {
		t.Fatal(err)
	}
	return res.StatusCode, string(res.Body)
}

func TestListsAndLibraryMarks(t *testing.T) {
	s := fixture(t)
	status, body := call(t, s, "/toprr/api/browse", map[string]any{"kind": "service", "slug": "netflix"})
	if status != 200 || !strings.Contains(body, `"library":"abc"`) || !strings.Contains(body, `"pages":500`) || !strings.Contains(body, `"year":"1999"`) {
		t.Fatal(status, body)
	}
	status, body = call(t, s, "/toprr/api/browse", map[string]any{"kind": "studio", "slug": "pixar", "media": "series"})
	if status != 200 || !strings.Contains(body, `"name":"Show"`) {
		t.Fatal(status, body)
	}
}

func TestTop10WhenKeySetElsePopular(t *testing.T) {
	s := fixture(t)
	_, body := call(t, s, "/toprr/api/top", map[string]any{"slug": "netflix"})
	if !strings.Contains(body, `"source":"popular"`) {
		t.Fatal(body)
	}
	s.lists.configure(settings{TMDBKey: "secret-key", Top10Key: "top-key"})
	_, body = call(t, s, "/toprr/api/top", map[string]any{"slug": "netflix"})
	if !strings.Contains(body, `"source":"top10"`) || !strings.Contains(body, "Fight Club") {
		t.Fatal(body)
	}
}

func TestErrorsNeverCarryTheKey(t *testing.T) {
	s := fixture(t)
	status, body := call(t, s, "/toprr/api/browse", map[string]any{"kind": "studio", "slug": "a24"})
	if status != 502 || strings.Contains(body, "secret-key") {
		t.Fatal(status, body)
	}
	s.lists.tmdbBase = "http://127.0.0.1:1"
	_, body = call(t, s, "/toprr/api/browse", map[string]any{"kind": "studio", "slug": "disney"})
	if strings.Contains(body, "secret-key") {
		t.Fatal(body)
	}
	s.lists.configure(settings{})
	if status, _ = call(t, s, "/toprr/api/top", map[string]any{"slug": "netflix"}); status != 409 {
		t.Fatal(status)
	}
}
