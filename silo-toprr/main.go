// Silo Toprr is a Silo plugin: top titles per streaming service and browsable
// studio and network collections.
package main

import (
	"context"
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"fmt"
	"os"
	goruntime "runtime"

	pluginv1 "github.com/Silo-Server/silo-plugin-sdk/pkg/pluginproto/silo/plugin/v1"
	publicmanifest "github.com/Silo-Server/silo-plugin-sdk/pkg/pluginsdk/manifest"
	sdkruntime "github.com/Silo-Server/silo-plugin-sdk/pkg/pluginsdk/runtime"
	"github.com/Silo-Server/silo-plugin-sdk/pkg/pluginsdk/runtimedefault"
	"github.com/hashicorp/go-hclog"
)

//go:embed manifest.json
var manifestJSON []byte

type runtimeServer struct {
	runtimedefault.Server
	manifest *pluginv1.PluginManifest
	lists    *Lists
}

func (s *runtimeServer) GetManifest(context.Context, *pluginv1.GetManifestRequest) (*pluginv1.GetManifestResponse, error) {
	return &pluginv1.GetManifestResponse{Manifest: s.manifest}, nil
}

func (s *runtimeServer) Configure(_ context.Context, req *pluginv1.ConfigureRequest) (*pluginv1.ConfigureResponse, error) {
	s.lists.configure(readSettings(req.GetConfig()))
	return &pluginv1.ConfigureResponse{}, nil
}

func readSettings(entries []*pluginv1.ConfigEntry) settings {
	var cfg settings
	for _, entry := range entries {
		if entry.GetKey() != "settings" {
			continue
		}
		fields := entry.GetValue().GetFields()
		cfg = settings{
			TMDBKey:  fields["tmdb_api_key"].GetStringValue(),
			Region:   fields["region"].GetStringValue(),
			Top10Key: fields["top10_api_key"].GetStringValue(),
		}
	}
	return cfg
}

func libraryPresence(ctx context.Context, mediaType string, ids []string) map[string]string {
	out := map[string]string{}
	host := sdkruntime.Host()
	if host == nil {
		return out
	}
	found, err := host.CheckMediaPresence(ctx, "tmdb", mediaType, ids)
	if err != nil {
		return out
	}
	for id, item := range found {
		out[id] = item.MediaID
	}
	return out
}

func main() {
	logger := hclog.New(&hclog.LoggerOptions{Name: "silo-toprr"})
	manifest, err := loadManifest()
	if err != nil {
		fmt.Fprintf(os.Stderr, "load manifest: %v\n", err)
		os.Exit(1)
	}
	lists := newLists()
	sdkruntime.Serve(sdkruntime.ServeConfig{
		Logger: logger,
		Servers: sdkruntime.CapabilityServers{
			Runtime:    &runtimeServer{manifest: manifest, lists: lists},
			HttpRoutes: &routes{lists: lists, present: libraryPresence},
		},
	})
}

func loadManifest() (*pluginv1.PluginManifest, error) {
	manifest, err := publicmanifest.Load(manifestJSON)
	if err != nil {
		return nil, fmt.Errorf("load embedded manifest: %w", err)
	}
	path, err := os.Executable()
	if err != nil {
		return nil, fmt.Errorf("resolve executable path: %w", err)
	}
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("read executable: %w", err)
	}
	sum := sha256.Sum256(data)
	manifest.Checksum = hex.EncodeToString(sum[:])
	if len(manifest.GetSupportedPlatforms()) == 0 {
		manifest.SupportedPlatforms = []*pluginv1.SupportedPlatform{{Os: goruntime.GOOS, Arch: goruntime.GOARCH}}
	}
	return manifest, nil
}
