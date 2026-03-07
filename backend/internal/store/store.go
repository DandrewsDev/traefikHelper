package store

import (
	"context"
	"strings"

	"github.com/redis/go-redis/v9"
)

type RedisStore struct {
	rdb *redis.Client
}

var ctx = context.Background()

func NewRedisStore(address, password string) (*RedisStore, error) {
	rdb := redis.NewClient(&redis.Options{
		Addr:     address,
		Password: password,
		DB:       0,
	})
	return &RedisStore{
		rdb: rdb,
	}, nil
}

func (s *RedisStore) GetAllTraefikKeyValues(ctx context.Context) (map[string]map[string]string, error) {
	iter := s.rdb.Scan(ctx, 0, "traefik*", 0).Iterator()
	results := make(map[string]map[string]string)

	for iter.Next(ctx) {
		key := iter.Val()
		val, err := s.rdb.Get(ctx, key).Result()
		if err != nil {
			continue
		}

		parts := strings.Split(key, "/")
		var routerName string
		if len(parts) > 3 && (parts[2] == "routers" || parts[2] == "services" || parts[2] == "middlewares") {
			routerName = parts[3]
		} else {
			routerName = "global"
		}

		if _, ok := results[routerName]; !ok {
			results[routerName] = make(map[string]string)
		}
		results[routerName][key] = val
	}
	if err := iter.Err(); err != nil {
		return nil, err
	}
	return results, nil
}

func (s *RedisStore) SaveTraefikConfig(ctx context.Context, routerName string, config map[string]string) error {
	// Start a pipeline
	pipe := s.rdb.TxPipeline()

	// 1. Find existing keys for this routerName
	// Note: We need to use Scan+Pattern match logic similar to GetAll to be safe,
	// but strictly speaking, we are looking for keys containing "/routers/<name>/", "/services/<name>/", "/middlewares/<name>/"
	// This is a bit expensive to scan everything.
	// A more robust way in Redis is to scan "traefik*" and filter in application logic,
	// OR if we assume we own all keys for this router, we can try to guess them (impossible).
	// Let's use the Scan approach again because we need to clear old keys to support "Update/Delete" semantics.

	// We can't do Scan inside a Pipeline easily for logic flow. We do it before.

	iter := s.rdb.Scan(ctx, 0, "traefik*", 0).Iterator()
	existingKeys := make([]string, 0)

	for iter.Next(ctx) {
		key := iter.Val()
		parts := strings.Split(key, "/")
		if len(parts) > 3 && (parts[2] == "routers" || parts[2] == "services" || parts[2] == "middlewares") && parts[3] == routerName {
			existingKeys = append(existingKeys, key)
		}
	}
	if err := iter.Err(); err != nil {
		return err
	}

	// 2. Identify keys to delete (keys in existingKeys but NOT in new config)
	for _, key := range existingKeys {
		if _, ok := config[key]; !ok {
			pipe.Del(ctx, key)
		}
	}

	// 3. Set new/updated keys
	for k, v := range config {
		pipe.Set(ctx, k, v, 0)
	}

	// Execute pipeline
	_, err := pipe.Exec(ctx)
	return err
}

func (s *RedisStore) DeleteTraefikConfig(ctx context.Context, routerName string) error {
	pipe := s.rdb.TxPipeline()

	iter := s.rdb.Scan(ctx, 0, "traefik*", 0).Iterator()
	keysToDelete := make([]string, 0)

	for iter.Next(ctx) {
		key := iter.Val()
		parts := strings.Split(key, "/")
		if len(parts) > 3 && (parts[2] == "routers" || parts[2] == "services" || parts[2] == "middlewares") && parts[3] == routerName {
			keysToDelete = append(keysToDelete, key)
		}
	}
	if err := iter.Err(); err != nil {
		return err
	}

	for _, key := range keysToDelete {
		pipe.Del(ctx, key)
	}

	_, err := pipe.Exec(ctx)
	return err
}
