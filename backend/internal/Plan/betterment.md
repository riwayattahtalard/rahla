# Backend Betterment Plan

## 1. Architectural Improvements
- [x] **Service Layer Refactoring**: Transition from `usecase` to `service` and `service/impl` structure. This separates interfaces from implementations, allowing for better mocking and cleaner dependency injection.
- [x] **Repository Layer Interfaces**: All repositories have interfaces defined in `domain/`. All 11 repository constructors now accept `*sqlx.DB` (sqlx embeds `*sql.DB`, so existing query code continues to work).
- [x] **Validation Layer**: `internal/common/validator` wraps `go-playground/validator/v10` as a singleton. All auth request structs have `validate` tags (email, min length, required). Returns typed `VALIDATION_ERROR` AppError.

## 2. Observability & Reliability
- [x] **Structured Logging**: `zerolog` via `internal/common/logger`. All `fmt.Print` and `log.Printf` removed from handlers and middleware.
- [x] **Error Handling**: `internal/common/apperror` provides typed `AppError{Code, Message, Status}`. Services return AppErrors; the global error handler in `main.go` maps them to JSON. Sentinel constructors: `NotFound`, `Conflict`, `Unauthorized`, `Forbidden`, `Validation`, `Internal`, `BadRequest`.
- [x] **Request Tracing**: `fiber/v2/middleware/requestid` attaches `X-Request-ID` to every request. The zerolog `RequestLogger` middleware emits it on every log line. JWTMiddleware logs include the request ID.
- [x] **Panic Recovery**: `fiber/v2/middleware/recover` (with stack trace) is the first middleware, wrapping the entire app.

## 3. Performance & Resource Management
- [x] **Database Connection Pooling**: `sqlx` replaces raw `database/sql`. Pool settings in `database.go`: `MaxOpenConns=25`, `MaxIdleConns=5`, `ConnMaxLifetime=5m`, `ConnMaxIdleTime=1m`.
- [x] **Auth repository upgraded to full sqlx**: Uses `GetContext`, `NamedExecContext`, and proper `AS` aliases for COALESCE columns so sqlx struct scanning works correctly.
- [ ] **Caching**: Redis layer for Quran verses/translations. Design decision needed: TTL policy and invalidation strategy before implementation.
- [ ] **Memory Management**: Profile with `pprof` to identify hot paths.

## 4. Implementation Timeline

### Phase 1: Foundation ✅ Complete
- zerolog + `internal/common/logger`
- Service/impl structure
- sqlx + connection pooling
- Panic recovery middleware
- Request ID tracing
- Typed error system (`apperror`)
- Input validation (`go-playground/validator/v10`)

### Phase 2: Standardization (Next)
- Apply AppError pattern to remaining 10 service implementations (circle, goal, azkar, quran, audio, analytics, search, innovation, transcendence, alphabet)
- Apply validation tags to all handler request structs
- Consider `pgx/v5` driver for higher throughput if profiling shows DB as bottleneck

### Phase 3: Optimization
- Redis caching for Quran verses (design TTL and invalidation first)
- `pprof`-guided memory optimization
- Comprehensive unit tests for service implementations
