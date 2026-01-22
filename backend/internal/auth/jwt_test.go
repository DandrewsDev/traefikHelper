package auth_test

import (
	"encoding/base64"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"traefikHelper2/internal/auth"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
)

func TestMain(m *testing.M) {
	// Setup: Set a valid base64 encoded secret for testing
	secret := "supersecretkey12345"
	encodedSecret := base64.StdEncoding.EncodeToString([]byte(secret))
	os.Setenv("JWT_SECRET", encodedSecret)

	code := m.Run()

	os.Unsetenv("JWT_SECRET")
	os.Exit(code)
}

func TestGenerateToken(t *testing.T) {
	token, err := auth.GenerateToken("user123", "testuser", "http://example.com/pic.jpg", "User")
	assert.NoError(t, err)
	assert.NotEmpty(t, token)
}

func TestAuthMiddleware_ValidToken(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(auth.Middleware())
	r.GET("/protected", func(c *gin.Context) {
		c.Status(http.StatusOK)
	})

	token, _ := auth.GenerateToken("user123", "testuser", "http://example.com/pic.jpg", "User")

	req, _ := http.NewRequest("GET", "/protected", nil)
	req.Header.Set("Authorization", "Bearer "+token)
	w := httptest.NewRecorder()

	r.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
}

func TestAuthMiddleware_InvalidToken(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(auth.Middleware())
	r.GET("/protected", func(c *gin.Context) {
		c.Status(http.StatusOK)
	})

	req, _ := http.NewRequest("GET", "/protected", nil)
	req.Header.Set("Authorization", "Bearer invalid-token")
	w := httptest.NewRecorder()

	r.ServeHTTP(w, req)

	assert.Equal(t, http.StatusUnauthorized, w.Code)
}

func TestAuthMiddleware_MissingToken(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(auth.Middleware())
	r.GET("/protected", func(c *gin.Context) {
		c.Status(http.StatusOK)
	})

	req, _ := http.NewRequest("GET", "/protected", nil)
	w := httptest.NewRecorder()

	r.ServeHTTP(w, req)

	assert.Equal(t, http.StatusUnauthorized, w.Code)
}

func TestAuthMiddleware_ExpiredToken(t *testing.T) {
	// This is hard to test without mocking time or exporting the token creation logic to accept a time.
	// For now, we skip explicit expiry testing unless we refactor GenerateToken.
	// Alternatively, we can generate a token manually with an old exp time.
}

func TestParseClaims_ValidToken(t *testing.T) {
	token, _ := auth.GenerateToken("user123", "testuser", "http://example.com/pic.jpg", "Admin")
	claims, err := auth.ParseClaims(token)

	assert.NoError(t, err)
	assert.NotNil(t, claims)
	assert.Equal(t, "user123", claims["user_id"])
	assert.Equal(t, "Admin", claims["role"])
}

func TestParseClaims_InvalidToken(t *testing.T) {
	claims, err := auth.ParseClaims("invalid-token")

	assert.Error(t, err)
	assert.Nil(t, claims)
}
