package api

import (
	"net/http"
	"os"

	"github.com/gin-gonic/gin"
)

// Store defines the interface for data persistence required by the handler.
type Store interface {
	GetAllTraefikKeyValues() (map[string]map[string]string, error)
	SaveTraefikConfig(routerName string, config map[string]string) error
	DeleteTraefikConfig(routerName string) error
}

type Handler struct {
	store Store
}

func NewHandler(store Store) *Handler {
	return &Handler{
		store: store,
	}
}

func (h *Handler) GetAllRouters(c *gin.Context) {
	configs, err := h.store.GetAllTraefikKeyValues()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch configs"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"configs": configs,
		"total":   len(configs),
	})
}

func (h *Handler) GetConfig(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"domain":         os.Getenv("ROOT_DOMAIN"),
		"default_target": os.Getenv("DEFAULT_TARGET"),
	})
}

func (h *Handler) SaveConfig(c *gin.Context) {
	name := c.Param("name")
	var req struct {
		Config map[string]string `json:"config"`
	}
	if err := c.BindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body"})
		return
	}

	if err := h.store.SaveTraefikConfig(name, req.Config); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save config"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Config saved successfully"})
}

func (h *Handler) DeleteRouter(c *gin.Context) {
	name := c.Param("name")
	if err := h.store.DeleteTraefikConfig(name); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete config"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Router deleted successfully"})
}
