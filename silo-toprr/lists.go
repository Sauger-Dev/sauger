package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"
)

const imageBase = "https://image.tmdb.org/t/p/"

// Title is one card. Media uses Silo's names: "movie" or "series".
type Title struct {
	ID      int    `json:"id"`
	Media   string `json:"media"`
	Name    string `json:"name"`
	Year    string `json:"year,omitempty"`
	Poster  string `json:"poster,omitempty"`
	Library string `json:"library,omitempty"` // Silo media id when already in the library
}

// Page is one page of titles.
type Page struct {
	Titles []Title `json:"titles"`
	Page   int     `json:"page"`
	Pages  int     `json:"pages"`
	Source string  `json:"source,omitempty"` // "top10" or "popular"
}

type settings struct{ TMDBKey, Region, Top10Key string }

type cached struct {
	body []byte
	at   time.Time
}

// Lists reads TMDB and Streaming Availability, keeping answers for a while.
type Lists struct {
	client   *http.Client
	tmdbBase string
	topBase  string

	mu    sync.Mutex
	cfg   settings
	cache map[string]cached
}

func newLists() *Lists {
	return &Lists{
		client:   &http.Client{Timeout: 20 * time.Second},
		tmdbBase: "https://api.themoviedb.org/3",
		topBase:  "https://api.movieofthenight.com/v4",
		cfg:      settings{Region: "GB"},
		cache:    map[string]cached{},
	}
}

func (l *Lists) configure(s settings) {
	s.Region = strings.ToUpper(strings.TrimSpace(s.Region))
	if len(s.Region) != 2 {
		s.Region = "GB"
	}
	s.TMDBKey, s.Top10Key = strings.TrimSpace(s.TMDBKey), strings.TrimSpace(s.Top10Key)
	l.mu.Lock()
	defer l.mu.Unlock()
	l.cfg, l.cache = s, map[string]cached{}
}

func (l *Lists) settings() settings {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.cfg
}

var errNoKey = errors.New("an administrator needs to add a TMDB API key in the Silo Toprr plugin settings")

func (l *Lists) get(ctx context.Context, key string, ttl time.Duration, req func() (*http.Request, error), out any) error {
	l.mu.Lock()
	hit, ok := l.cache[key]
	l.mu.Unlock()
	if ok && time.Since(hit.at) < ttl {
		return json.Unmarshal(hit.body, out)
	}
	r, err := req()
	if err != nil {
		return err
	}
	res, err := l.client.Do(r.WithContext(ctx))
	if err != nil {
		// The request URL can carry the API key, so the error text must not.
		return fmt.Errorf("could not reach %s", r.URL.Host)
	}
	defer res.Body.Close()
	body, err := io.ReadAll(io.LimitReader(res.Body, 4<<20))
	if err != nil {
		return err
	}
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("%s answered %d", r.URL.Host, res.StatusCode)
	}
	if err := json.Unmarshal(body, out); err != nil {
		return fmt.Errorf("%s sent an unreadable answer", r.URL.Host)
	}
	l.mu.Lock()
	if len(l.cache) > 2000 {
		l.cache = map[string]cached{}
	}
	l.cache[key] = cached{body: body, at: time.Now()}
	l.mu.Unlock()
	return nil
}

func (l *Lists) tmdb(ctx context.Context, path string, query url.Values, out any) error {
	cfg := l.settings()
	if cfg.TMDBKey == "" {
		return errNoKey
	}
	if query == nil {
		query = url.Values{}
	}
	key := "tmdb " + path + "?" + query.Encode()
	return l.get(ctx, key, 6*time.Hour, func() (*http.Request, error) {
		// A read access token is a long JWT; the short form is a v3 API key.
		bearer := len(cfg.TMDBKey) > 40
		if !bearer {
			query.Set("api_key", cfg.TMDBKey)
		}
		r, err := http.NewRequest(http.MethodGet, l.tmdbBase+path+"?"+query.Encode(), nil)
		if err == nil && bearer {
			r.Header.Set("Authorization", "Bearer "+cfg.TMDBKey)
		}
		return r, err
	}, out)
}

type tmdbItem struct {
	ID           int    `json:"id"`
	Title        string `json:"title"`
	Name         string `json:"name"`
	PosterPath   string `json:"poster_path"`
	ReleaseDate  string `json:"release_date"`
	FirstAirDate string `json:"first_air_date"`
}

func (i tmdbItem) title(media string) Title {
	name, date := i.Title, i.ReleaseDate
	if media == "series" {
		name, date = i.Name, i.FirstAirDate
	}
	t := Title{ID: i.ID, Media: media, Name: name}
	if len(date) >= 4 {
		t.Year = date[:4]
	}
	if i.PosterPath != "" {
		t.Poster = imageBase + "w342" + i.PosterPath
	}
	return t
}

func tmdbKind(media string) string {
	if media == "series" {
		return "tv"
	}
	return "movie"
}

// Browse returns a page of a service's, studio's or network's titles, most popular first.
func (l *Lists) Browse(ctx context.Context, kind, slug, media string, page int) (Page, error) {
	if media != "series" {
		media = "movie"
	}
	page = min(max(page, 1), 500)
	q := url.Values{"sort_by": {"popularity.desc"}, "include_adult": {"false"}, "page": {strconv.Itoa(page)}}
	switch kind {
	case "service":
		b, ok := find(services, slug)
		if !ok {
			return Page{}, errors.New("unknown streaming service")
		}
		ids := make([]string, len(b.Providers))
		for i, id := range b.Providers {
			ids[i] = strconv.Itoa(id)
		}
		q.Set("with_watch_providers", strings.Join(ids, "|"))
		q.Set("watch_region", l.settings().Region)
		q.Set("with_watch_monetization_types", "flatrate|free|ads")
	case "studio":
		b, ok := find(studios, slug)
		if !ok {
			return Page{}, errors.New("unknown studio")
		}
		q.Set("with_companies", strconv.Itoa(b.TMDBID))
	case "network":
		b, ok := find(networks, slug)
		if !ok {
			return Page{}, errors.New("unknown network")
		}
		media = "series"
		q.Set("with_networks", strconv.Itoa(b.TMDBID))
	default:
		return Page{}, errors.New("unknown list")
	}
	var body struct {
		Page    int        `json:"page"`
		Pages   int        `json:"total_pages"`
		Results []tmdbItem `json:"results"`
	}
	if err := l.tmdb(ctx, "/discover/"+tmdbKind(media), q, &body); err != nil {
		return Page{}, err
	}
	out := Page{Page: page, Pages: min(body.Pages, 500), Titles: []Title{}, Source: "popular"}
	for _, item := range body.Results {
		out.Titles = append(out.Titles, item.title(media))
	}
	return out, nil
}

// Top returns a service's ten leading movies or series: its own Top 10 when
// a Streaming Availability key is set and the service publishes one, else the
// most popular on TMDB.
func (l *Lists) Top(ctx context.Context, slug, media string) (Page, error) {
	b, ok := find(services, slug)
	if !ok {
		return Page{}, errors.New("unknown streaming service")
	}
	if media != "series" {
		media = "movie"
	}
	cfg := l.settings()
	if cfg.TMDBKey == "" {
		return Page{}, errNoKey
	}
	if cfg.Top10Key != "" && b.Top10 != "" {
		if titles := l.top10(ctx, cfg, b.Top10, media); len(titles) > 0 {
			return Page{Titles: titles, Page: 1, Pages: 1, Source: "top10"}, nil
		}
	}
	page, err := l.Browse(ctx, "service", slug, media, 1)
	if len(page.Titles) > 10 {
		page.Titles = page.Titles[:10]
	}
	return page, err
}

// top10 is empty on any failure, so Top falls back to TMDB.
func (l *Lists) top10(ctx context.Context, cfg settings, service, media string) []Title {
	q := url.Values{"country": {strings.ToLower(cfg.Region)}, "service": {service}}
	var shows []struct {
		TMDBID   string `json:"tmdbId"` // "movie/603" or "tv/1396"
		ShowType string `json:"showType"`
	}
	err := l.get(ctx, "top "+q.Encode(), 24*time.Hour, func() (*http.Request, error) {
		r, err := http.NewRequest(http.MethodGet, l.topBase+"/shows/top?"+q.Encode(), nil)
		if err == nil {
			r.Header.Set("X-API-Key", cfg.Top10Key)
		}
		return r, err
	}, &shows)
	if err != nil {
		return nil
	}
	var titles []Title
	for _, show := range shows {
		kind, id, _ := strings.Cut(show.TMDBID, "/")
		n, err := strconv.Atoi(id)
		if err != nil || kind != tmdbKind(media) || len(titles) == 10 {
			continue
		}
		var item tmdbItem
		if l.tmdb(ctx, "/"+kind+"/"+strconv.Itoa(n), nil, &item) == nil {
			titles = append(titles, item.title(media))
		}
	}
	return titles
}

// ServiceLogos fills the logos Silo does not bundle from TMDB's provider list.
func (l *Lists) ServiceLogos(ctx context.Context) []Brand {
	var body struct {
		Results []struct {
			ID   int    `json:"provider_id"`
			Logo string `json:"logo_path"`
		} `json:"results"`
	}
	region := l.settings().Region
	_ = l.tmdb(ctx, "/watch/providers/tv", url.Values{"watch_region": {region}}, &body)
	logos := map[int]string{}
	for _, p := range body.Results {
		logos[p.ID] = p.Logo
	}
	out := []Brand{}
	for _, b := range services {
		offered := false
		for _, id := range b.Providers {
			if logo, ok := logos[id]; ok {
				offered = true
				if b.Logo == "" {
					b.Logo = logo
				}
			}
		}
		// With no provider list to go by, show every service.
		if offered || len(logos) == 0 {
			out = append(out, b)
		}
	}
	return withImageURLs(out)
}

func withImageURLs(list []Brand) []Brand {
	out := make([]Brand, len(list))
	for i, b := range list {
		if b.Logo != "" {
			b.Logo = imageBase + "w300" + b.Logo
		}
		out[i] = b
	}
	return out
}
