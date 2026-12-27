// Portable loopback server for release archives. The catalog runs only on import.
package main

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"time"
)

const maxPlaylist = 32 << 20

func catalogHandler(binary string) http.HandlerFunc {
	imports := make(chan struct{}, 2)
	return func(w http.ResponseWriter, r *http.Request) {
		select {
		case imports <- struct{}{}:
			defer func() { <-imports }()
		default:
			http.Error(w, "Another import is in progress", http.StatusTooManyRequests)
			return
		}
		data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxPlaylist))
		if err != nil {
			http.Error(w, "Invalid or oversized playlist", http.StatusRequestEntityTooLarge)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
		defer cancel()
		cmd := exec.CommandContext(ctx, binary)
		cmd.Stdin = bytes.NewReader(data)
		output, err := cmd.Output()
		if err != nil {
			http.Error(w, "Cannot parse playlist", http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		w.Write(output)
	}
}

func main() {
	exe, err := os.Executable()
	if err != nil {
		log.Fatal(err)
	}
	root := filepath.Join(filepath.Dir(exe), "dist")
	catalog := filepath.Join(root, "cgi-bin", "catalog")
	if runtime.GOOS == "windows" {
		catalog += ".exe"
	}
	if _, err := os.Stat(catalog); err != nil {
		log.Fatal(err)
	}

	mux := http.NewServeMux()
	mux.Handle("GET /index.html", http.RedirectHandler("/", http.StatusMovedPermanently))
	mux.HandleFunc("POST /cgi-bin/catalog", catalogHandler(catalog))
	for _, asset := range []string{"index.html", "style.css", "app.js", "xtream.js", "hls.min.js", "dash.all.min.js"} {
		route := "GET /" + asset
		if asset == "index.html" {
			route = "GET /{$}"
		}
		mux.HandleFunc(route, func(w http.ResponseWriter, r *http.Request) {
			if filepath.Ext(asset) == ".js" {
				w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
			}
			http.ServeFile(w, r, filepath.Join(root, asset))
		})
	}
	addr := os.Getenv("LISTEN")
	if addr == "" {
		addr = "127.0.0.1:8080"
	}
	listener, err := net.Listen("tcp", addr)
	if err != nil {
		log.Fatal(err)
	}
	fmt.Printf("Cathode Blood: http://%s/\n", listener.Addr())
	server := &http.Server{Handler: mux, ReadTimeout: 30 * time.Second, WriteTimeout: 65 * time.Second, IdleTimeout: 30 * time.Second}
	log.Fatal(server.Serve(listener))
}
