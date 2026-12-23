package domain

// IdempotencyRepository keeps the first answer to a request sent with an
// Idempotency-Key (the app's outbox may send it twice).
type IdempotencyRepository interface {
	// Begin claims key for the user. claimed false: it was seen before, and
	// status/body are its answer (status 0: the first attempt still runs).
	Begin(userID, key, path string) (claimed bool, status int, body []byte, err error)
	// Finish stores the answer of a claimed key.
	Finish(userID, key string, status int, body []byte) error
	// Release forgets a claimed key (the attempt failed on our side: it may be retried).
	Release(userID, key string) error
	// Prune forgets keys older than the replay window.
	Prune() error
}
