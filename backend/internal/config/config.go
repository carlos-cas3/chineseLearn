// Package config lee la configuración del proceso desde .env y variables de entorno.
package config

import (
	"os"
	"path/filepath"
	"strings"
)

type Config struct {
	Addr        string
	DatabaseURL string
}

func Load() Config {
	loadDotEnv()
	addr := os.Getenv("ADDR")
	if addr == "" {
		addr = "127.0.0.1:8080"
	}
	return Config{
		Addr:        addr,
		DatabaseURL: os.Getenv("DATABASE_URL"),
	}
}

// loadDotEnv busca un .env en el directorio actual y hasta tres padres
// (la raíz del repositorio cuando se corre desde backend/).
func loadDotEnv() {
	dir, err := os.Getwd()
	if err != nil {
		return
	}
	for range 4 {
		data, err := os.ReadFile(filepath.Join(dir, ".env"))
		if err == nil {
			applyDotEnv(string(data))
			return
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return
		}
		dir = parent
	}
}

// applyDotEnv carga KEY=VALUE sin sobreescribir lo que ya está en el entorno.
func applyDotEnv(content string) {
	for _, raw := range strings.Split(content, "\n") {
		line := strings.TrimSpace(raw)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		key, value, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		key = strings.TrimSpace(key)
		if key == "" {
			continue
		}
		value = strings.Trim(strings.TrimSpace(value), "\"'")
		if _, exists := os.LookupEnv(key); exists {
			continue
		}
		_ = os.Setenv(key, value)
	}
}
