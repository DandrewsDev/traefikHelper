package main

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"time"
	"traefikHelper2/internal/api"
	"traefikHelper2/internal/auth"
	"traefikHelper2/internal/helpers"
	"traefikHelper2/internal/logging"
	"traefikHelper2/internal/store"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"

	"github.com/gin-contrib/static"
)

func main() {

	// A .env file is optional: in Docker the variables come from compose.
	if err := godotenv.Load(); err != nil && !errors.Is(err, fs.ErrNotExist) {
		logging.HandleError("config", fmt.Sprintf("Failed to load the env vars: %v", err), 1)
	}

	redisAddr := os.Getenv("REDIS_ADDRESS")
	redisPass := os.Getenv("REDIS_PASS")

	dataStore, err := store.NewRedisStore(redisAddr, redisPass)
	handler := api.NewHandler(dataStore)

	router := gin.New()
	router.Use(gin.Recovery())

	// Structured Logger Middleware
	router.Use(func(c *gin.Context) {
		start := time.Now()
		path := c.Request.URL.Path
		raw := c.Request.URL.RawQuery

		c.Next()

		latency := time.Since(start)
		clientIP := c.ClientIP()
		method := c.Request.Method
		statusCode := c.Writer.Status()

		if raw != "" {
			path = path + "?" + raw
		}

		logging.Logger.Info("Request",
			"status", statusCode,
			"method", method,
			"path", path,
			"ip", clientIP,
			"latency", latency,
		)
	})

	router.GET("/ping", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"message": "pong",
		})
	})

	auth.CodeState = helpers.RandomString(6)
	oauth, err := auth.New()
	if err != nil {
		logging.HandleError("auth", err.Error(), 6)
		return
	}
	oauth.AuthCodeURL(auth.CodeState)

	// Public routes
	router.GET("/login", oauth.LoginRedirect())
	router.GET("/callback", oauth.Handler())
	router.Use(static.Serve("/docs", static.LocalFile("./assets/", false)))

	// Serve frontend static files
	router.Use(static.Serve("/", static.LocalFile("./dist", false)))

	// Handle SPA routing (fallback to index.html)
	router.NoRoute(func(c *gin.Context) {
		c.File("./dist/index.html")
	})

	// Protected routes
	protected := router.Group("/api")
	protected.Use(auth.Middleware())
	{
		protected.GET("/profile", auth.ProfileMiddleware)
		protected.GET("/config", handler.GetConfig)
		protected.GET("/routers", handler.GetAllRouters)
		protected.POST("/routers/:name", handler.SaveConfig)
		protected.DELETE("/routers/:name", handler.DeleteRouter)
	}

	router.Run(":8042") // Non-blocking for main thread
}
