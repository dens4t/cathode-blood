BLOOD ?= blood
export BLOOD_CPU ?= generic

.PHONY: all arm64 assets serve test
all: player assets
	mkdir -p dist/cgi-bin
	cp player dist/cgi-bin/catalog

player: main.blood package.blood
	$(BLOOD) build -o player

arm64: assets
	$(BLOOD) build --target linux-arm64 -o player-arm64
	mkdir -p dist-arm64/cgi-bin
	cp dist/*.* dist-arm64/
	cp player-arm64 dist-arm64/cgi-bin/catalog

node_modules/.package-lock.json: package-lock.json package.json
	npm ci --ignore-scripts

assets: node_modules/.package-lock.json
	mkdir -p dist
	cp web/* dist/
	cp node_modules/hls.js/dist/hls.min.js dist/
	cp node_modules/dashjs/dist/modern/umd/dash.all.min.js node_modules/dashjs/dist/modern/umd/dash.all.min.js.LICENSE.txt dist/
	cp node_modules/hls.js/LICENSE dist/hls-LICENSE.txt
	cp node_modules/dashjs/LICENSE.md dist/dash-LICENSE.txt

serve: all
	./serve dist

test:
	$(BLOOD) test
	$(BLOOD) check
	$(BLOOD) lint
