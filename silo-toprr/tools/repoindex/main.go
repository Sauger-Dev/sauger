// Command repoindex writes repository.json, the catalog Silo reads, from
// manifest.json and the binaries in dist. Run it from the plugin folder.
package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"log"
	"os"

	pluginv1 "github.com/Silo-Server/silo-plugin-sdk/pkg/pluginproto/silo/plugin/v1"
	publicmanifest "github.com/Silo-Server/silo-plugin-sdk/pkg/pluginsdk/manifest"
)

func main() {
	data, err := os.ReadFile("manifest.json")
	if err != nil {
		log.Fatal(err)
	}
	manifest, err := publicmanifest.Load(data)
	if err != nil {
		log.Fatal(err)
	}
	manifest.Checksum = ""
	binaries := map[string]map[string]string{}
	for _, arch := range []string{"amd64", "arm64"} {
		path := "dist/silo-toprr-linux-" + arch
		binary, err := os.ReadFile(path)
		if err != nil {
			log.Fatal(err)
		}
		sum := sha256.Sum256(binary)
		binaries["linux/"+arch] = map[string]string{"url": path, "checksum": hex.EncodeToString(sum[:])}
		manifest.SupportedPlatforms = append(manifest.SupportedPlatforms, &pluginv1.SupportedPlatform{Os: "linux", Arch: arch})
	}
	// Silo decodes the catalog with encoding/json, so write it the same way:
	// snake_case names and numeric enums, not protojson.
	out, err := json.MarshalIndent(map[string]any{"plugins": []any{map[string]any{
		"manifest": manifest,
		"repo_url": "https://github.com/Sauger-Dev/sauger",
		"binaries": binaries,
	}}}, "", "  ")
	if err != nil {
		log.Fatal(err)
	}
	if err := os.WriteFile("repository.json", append(out, '\n'), 0o644); err != nil {
		log.Fatal(err)
	}
}
