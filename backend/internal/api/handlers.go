package api

import (
	"context"
)

// Store defines the interface for data persistence required by the handler.
type Store interface {
	GetAllTraefikKeyValues(ctx context.Context) (map[string]map[string]string, error)
	SaveTraefikConfig(ctx context.Context, routerName string, config map[string]string) error
	DeleteTraefikConfig(ctx context.Context, routerName string) error
}

type Handler struct {
	store Store
}

func NewHandler(store Store) *Handler {
	return &Handler{
		store: store,
	}
}
