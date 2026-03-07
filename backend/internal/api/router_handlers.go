package api

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

func (h *Handler) GetAllRouters(c *gin.Context) {
	configs, err := h.store.GetAllTraefikKeyValues(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch configs"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"configs": configs,
		"total":   len(configs),
	})
}

func (h *Handler) DeleteRouter(c *gin.Context) {
	name := c.Param("name")
	if err := h.store.DeleteTraefikConfig(c.Request.Context(), name); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete config"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Router deleted successfully"})
}
