.PHONY: help setup generate build test lint clean dev
help:
	@echo "setup generate build test lint clean dev"
setup:
	npm ci
generate:
	npm run generate
build:
	npm run build
test:
	npm test
lint:
	npm run lint
clean:
	npm run clean
dev:
	npm run dev
