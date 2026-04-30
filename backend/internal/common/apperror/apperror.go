package apperror

import (
	"errors"
	"net/http"
)

// AppError is a typed error that carries an HTTP status and a machine-readable code.
// Return these from service/repository layers; the global error handler in main.go maps them to JSON.
type AppError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
	Status  int    `json:"-"`
}

func (e *AppError) Error() string { return e.Message }

func New(status int, code, message string) *AppError {
	return &AppError{Status: status, Code: code, Message: message}
}

func NotFound(msg string) *AppError {
	return New(http.StatusNotFound, "NOT_FOUND", msg)
}

func Conflict(msg string) *AppError {
	return New(http.StatusConflict, "CONFLICT", msg)
}

func Unauthorized(msg string) *AppError {
	return New(http.StatusUnauthorized, "UNAUTHORIZED", msg)
}

func Forbidden(msg string) *AppError {
	return New(http.StatusForbidden, "FORBIDDEN", msg)
}

func Validation(msg string) *AppError {
	return New(http.StatusBadRequest, "VALIDATION_ERROR", msg)
}

func Internal(msg string) *AppError {
	return New(http.StatusInternalServerError, "INTERNAL_ERROR", msg)
}

func BadRequest(msg string) *AppError {
	return New(http.StatusBadRequest, "BAD_REQUEST", msg)
}

// As unwraps err into *AppError. Use this in handlers to branch on typed errors.
func As(err error) (*AppError, bool) {
	var ae *AppError
	if errors.As(err, &ae) {
		return ae, true
	}
	return nil, false
}
