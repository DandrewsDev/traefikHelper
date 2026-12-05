package auth

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"os"
	"time"
	"traefikHelper2/internal/helpers"
	"traefikHelper2/internal/logging"

	"github.com/coreos/go-oidc/v3/oidc"
	"github.com/gin-gonic/gin"
	"golang.org/x/oauth2"
)

var CodeState = "state"

type Authenticator struct {
	*oidc.Provider
	oauth2.Config
}

// Discovery retry settings. After a host reboot the identity provider (or the proxy
// in front of it) often starts after this service, so the first attempts can fail
// with "connection refused".
const (
	discoveryTimeout    = 5 * time.Minute
	discoveryFirstDelay = 2 * time.Second
	discoveryMaxDelay   = 30 * time.Second
)

// New instantiates the *Authenticator, retrying OIDC discovery with backoff until
// discoveryTimeout runs out.
func New() (*Authenticator, error) {
	ctx, cancel := context.WithTimeout(context.Background(), discoveryTimeout)
	defer cancel()

	issuer := "https://" + os.Getenv("AUTH_DOMAIN")
	provider, err := discoverProvider(ctx, issuer)
	if err != nil {
		return nil, err
	}

	conf := oauth2.Config{
		ClientID:     os.Getenv("AUTH_CLIENT_ID"),
		ClientSecret: os.Getenv("AUTH_CLIENT_SECRET"),
		RedirectURL:  os.Getenv("AUTH_CALLBACK_URL"),
		Endpoint:     provider.Endpoint(),
		Scopes:       []string{oidc.ScopeOpenID, "profile"},
	}

	return &Authenticator{
		Provider: provider,
		Config:   conf,
	}, nil
}

func discoverProvider(ctx context.Context, issuer string) (*oidc.Provider, error) {
	delay := discoveryFirstDelay
	for attempt := 1; ; attempt++ {
		provider, err := oidc.NewProvider(ctx, issuer)
		if err == nil {
			if attempt > 1 {
				logging.Logger.Info("OIDC provider reachable", "issuer", issuer, "attempt", attempt)
			}
			return provider, nil
		}

		logging.Logger.Warn("OIDC provider not reachable yet, retrying",
			"issuer", issuer, "attempt", attempt, "retry_in", delay.String(), "error", err.Error())

		select {
		case <-ctx.Done():
			return nil, fmt.Errorf("OIDC provider %s unreachable after %d attempts over %s: %w",
				issuer, attempt, discoveryTimeout, err)
		case <-time.After(delay):
		}
		delay = min(delay*2, discoveryMaxDelay)
	}
}

func (a *Authenticator) VerifyIDToken(ctx context.Context, token *oauth2.Token) (*oidc.IDToken, error) {
	rawIDToken, ok := token.Extra("id_token").(string)
	if !ok {
		return nil, errors.New("no id_token field in oauth2 token")
	}

	oidcConfig := &oidc.Config{
		ClientID: a.ClientID,
	}

	return a.Verifier(oidcConfig).Verify(ctx, rawIDToken)
}

func (a *Authenticator) Handler() gin.HandlerFunc {
	return func(ctx *gin.Context) {
		// Exchange an authorization code for a token.
		token, err := a.Exchange(ctx.Request.Context(), ctx.Query("code"))
		if err != nil {
			ctx.String(http.StatusUnauthorized, "Failed to exchange an authorization code for a token.")
			return
		}

		idToken, err := a.VerifyIDToken(ctx.Request.Context(), token)
		if err != nil {
			ctx.String(http.StatusInternalServerError, "Failed to verify ID Token.")
			return
		}

		var profile map[string]interface{}
		if err := idToken.Claims(&profile); err != nil {
			ctx.String(http.StatusInternalServerError, err.Error())
			return
		}

		var newJwt string
		if profile["picture"] != nil {
			newJwt, err = GenerateToken(idToken.Subject, profile["given_name"].(string), profile["picture"].(string), "User")
		} else {
			newJwt, err = GenerateToken(idToken.Subject, profile["given_name"].(string), "", "User")
		}

		if err != nil {
			logging.HandleError("auth", err.Error(), 6)
			ctx.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate token"})
			return
		}

		// Redirect to logged in page.
		ctx.SetCookie("traefikHelper", newJwt, 3600*24*7, "/", os.Getenv("ROOT_DOMAIN"), true, true)
		ctx.Redirect(http.StatusTemporaryRedirect, "/")
	}
}

func (a *Authenticator) LoginRedirect() gin.HandlerFunc {
	return func(ctx *gin.Context) {
		ctx.Redirect(http.StatusTemporaryRedirect, a.AuthCodeURL(CodeState))
		CodeState = helpers.RandomString(6)
	}
}
