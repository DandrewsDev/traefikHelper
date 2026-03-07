package api

import (
	"net/http"
	"os"

	"github.com/gin-gonic/gin"
)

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

	if err := h.store.SaveTraefikConfig(c.Request.Context(), name, req.Config); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save config"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Config saved successfully"})
}
