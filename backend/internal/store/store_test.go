package store

import (
	"context"
	"testing"
)

func TestGetAllTraefikKeyValues(t *testing.T) {
	// Attempt to connect using the hardcoded credentials in NewRedisStore
	s, err := NewRedisStore("192.168.1.193:6379", "bW2lPuNOZ4wyY87SHy")
	if err != nil {
		t.Skipf("Could not create Redis store: %v", err)
	}

	// Verify connection
	ctx := context.Background()
	if err := s.rdb.Ping(ctx).Err(); err != nil {
		t.Skipf("Redis is not reachable, skipping test: %v", err)
	}

	// Setup data using SaveGeneric
	routerName := "test-router-grouping"
	initialConfig := map[string]string{
		"traefik/http/routers/" + routerName + "/rule":    "Host(`test.example.com`)",
		"traefik/http/routers/" + routerName + "/service": "test-container",
	}
	if err := s.SaveTraefikConfig(context.Background(), routerName, initialConfig); err != nil {
		t.Fatalf("Failed to setup data: %v", err)
	}

	// Execute
	results, err := s.GetAllTraefikKeyValues(context.Background())
	if err != nil {
		t.Fatalf("GetAllTraefikKeyValues failed: %v", err)
	}

	// Verify
	group, ok := results[routerName]
	if !ok {
		t.Errorf("Expected router '%s' to be in results", routerName)
	}

	expectedKey := "traefik/http/routers/" + routerName + "/rule"
	if _, found := group[expectedKey]; !found {
		t.Errorf("Expected key '%s' to be present in group for router '%s'", expectedKey, routerName)
	}

	// Cleanup (optional, but good practice if we want to leave the DB clean)
	// For now, we leave it as the environment might be persistent/shared
}
