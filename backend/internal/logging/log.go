package logging

import (
	"log/slog"
	"os"
)

var Logger *slog.Logger

func init() {
	opts := &slog.HandlerOptions{
		Level: slog.LevelInfo,
	}
	// Use JSON handler for structured logs
	handler := slog.NewJSONHandler(os.Stdout, opts)
	Logger = slog.New(handler)
	slog.SetDefault(Logger)
}

func HandleError(errorType, message string, level int) {
	// Map our custom level to slog levels if needed, or just log as Error
	// Assuming level 6 is Critical/Fatal, but we'll log as Error with metadata
	Logger.Error(message,
		slog.String("type", errorType),
		slog.Int("severity", level),
	)

	if level >= 6 {
		os.Exit(1)
	}
}

func HandleMessage(message string) {
	Logger.Info(message)
}
