package auth

import (
	"encoding/base64"
	"fmt"
	"net/http"
	"os"
	"strings"
	"time"
	"traefikHelper2/internal/models"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
)

// GenerateToken creates a new JWT token for a user.
func GenerateToken(userID, userName, picture, role string) (string, error) {
	claims := jwt.MapClaims{
		"user_id":  userID,
		"username": userName,
		"picture":  picture,
		"role":     role,
		"exp":      time.Now().Add(time.Hour * 24).Unix(),
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	var secretKey, keyErr = base64.StdEncoding.DecodeString(os.Getenv("JWT_SECRET"))
	if keyErr != nil {
		return "", keyErr
	}
	return token.SignedString(secretKey)
}

// Middleware validates the JWT token.
func Middleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			authHeader, _ = c.Cookie("traefikHelper")
		}
		if authHeader == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "Authorization header required"})
			return
		}

		tokenString := strings.TrimPrefix(authHeader, "Bearer ")
		var secretKey, keyErr = base64.StdEncoding.DecodeString(os.Getenv("JWT_SECRET"))
		if keyErr != nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "E12 Invalid Key"})
			return
		}
		token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
			if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
				return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
			}
			return secretKey, nil
		})

		if err != nil || !token.Valid {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "E13 Invalid token"})
			return
		}

		c.Next()
	}
}

// ParseClaims parses a JWT token and returns its claims.
func ParseClaims(tokenString string) (jwt.MapClaims, error) {
	secretKey, err := base64.StdEncoding.DecodeString(os.Getenv("JWT_SECRET"))
	if err != nil {
		return nil, fmt.Errorf("invalid secret key: %w", err)
	}

	// Parse the token
	token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return secretKey, nil
	})

	if err != nil {
		return nil, err
	}

	if claims, ok := token.Claims.(jwt.MapClaims); ok && token.Valid {
		return claims, nil
	}

	return nil, fmt.Errorf("invalid token")
}

func ProfileMiddleware(c *gin.Context) {
	authHeader := c.GetHeader("Authorization")
	if authHeader == "" {
		authHeader, _ = c.Cookie("traefikHelper")
	}

	tokenString := strings.TrimPrefix(authHeader, "Bearer ")

	claims, err := ParseClaims(tokenString)
	if err != nil {
		c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
		return
	}

	role, _ := claims["role"].(string)

	c.JSON(http.StatusOK, gin.H{
		"profile": models.UserData{
			Name:    claims["username"].(string),
			Picture: claims["picture"].(string),
			Role:    role,
		},
	})
}
