package helpers

import (
	"crypto/rand"
	"log"
	"math/big"
)

const charset = "abcdefghijklmnopqrstuvwxyz" +
	"ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"

func stringWithCharset(length int, charset string) string {
	b := make([]byte, length)
	for i := range b {
		b[i] = charset[cryptoRandSecure(int64(len(charset)))]
	}
	return string(b)
}

func cryptoRandSecure(limit int64) int64 {
	nBig, err := rand.Int(rand.Reader, big.NewInt(limit))
	if err != nil {
		log.Println(err)
	}
	return nBig.Int64()
}

func RandomString(length int) string {
	return stringWithCharset(length, charset)
}
