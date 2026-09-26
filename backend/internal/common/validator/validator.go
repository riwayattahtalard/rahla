package validator

import (
	"reflect"
	"strings"
	"sync"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/go-playground/validator/v10"
)

var (
	instance *validator.Validate
	once     sync.Once
)

func get() *validator.Validate {
	once.Do(func() {
		instance = validator.New()
		// Use json field names in validation error messages instead of Go struct field names.
		instance.RegisterTagNameFunc(func(fld reflect.StructField) string {
			name := strings.SplitN(fld.Tag.Get("json"), ",", 2)[0]
			if name == "-" || name == "" {
				return fld.Name
			}
			return name
		})
	})
	return instance
}

// Struct validates s and returns a VALIDATION_ERROR AppError on failure.
func Struct(s any) error {
	if err := get().Struct(s); err != nil {
		if errs, ok := err.(validator.ValidationErrors); ok {
			msgs := make([]string, 0, len(errs))
			for _, e := range errs {
				msgs = append(msgs, e.Field()+": "+e.Tag())
			}
			return apperror.Validation(strings.Join(msgs, "; "))
		}
		return apperror.Validation(err.Error())
	}
	return nil
}
