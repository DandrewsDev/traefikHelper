package logging

import (
	"fmt"
	"log"
	"runtime"
)

func HandleError(errorType, message string, level int) {
	_, file, no, ok := runtime.Caller(1)
	var location string
	if ok && level > 0 {
		location = fmt.Sprintf("%s#%d", file, no)
	}
	if level >= 6 {
		log.Fatalf("%s - %s - %s", errorType, message, location)
	}
	// Handle centralized logging, currently just prints to stdout.
	fmt.Println(errorType, message, level, location)
}

func HandleMessage(message string) {
	HandleError("info", message, 0)
}
