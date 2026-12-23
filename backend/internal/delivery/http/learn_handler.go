package http

import (
	"strconv"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
)

type LearnHandler struct {
	service service.LearnService
}

// NewLearnHandler registers the student routes under /learn (JWT-protected router).
func NewLearnHandler(router fiber.Router, svc service.LearnService) {
	h := &LearnHandler{service: svc}
	g := router.Group("/learn")
	g.Get("/courses", h.ListCourses)
	g.Get("/courses/:id/lessons", h.ListLessons)
	g.Get("/lessons/:id", h.GetLesson)
	g.Get("/review", h.ReviewQueue)
	g.Get("/path", h.Path)
	g.Get("/mistakes", h.Mistakes)
	g.Post("/sessions", h.SubmitSession)
}

// NewLearnAdminHandler registers course/lesson management under the admin group
// (already guarded by JWT + AdminMiddleware).
func NewLearnAdminHandler(admin fiber.Router, svc service.LearnService) {
	h := &LearnHandler{service: svc}
	g := admin.Group("/learn")
	g.Get("/stats", h.Stats)
	g.Get("/courses", h.AdminListCourses)
	g.Post("/courses", h.CreateCourse)
	g.Put("/courses/:id", h.UpdateCourse)
	g.Delete("/courses/:id", h.DeleteCourse)
	g.Get("/courses/:id/lessons", h.AdminListLessons)
	g.Post("/lessons", h.CreateLesson)
	g.Put("/lessons/:id", h.UpdateLesson)
	g.Delete("/lessons/:id", h.DeleteLesson)
}

func paramID(c *fiber.Ctx) (int, error) {
	id, err := strconv.Atoi(c.Params("id"))
	if err != nil || id <= 0 {
		return 0, apperror.BadRequest("invalid id")
	}
	return id, nil
}

// ── Student ──────────────────────────────────────────────────────────────────

// GET /api/learn/courses
func (h *LearnHandler) ListCourses(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	courses, err := h.service.ListCourses(userID)
	if err != nil {
		return err
	}
	return c.JSON(courses)
}

// GET /api/learn/courses/:id/lessons
func (h *LearnHandler) ListLessons(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	id, err := paramID(c)
	if err != nil {
		return err
	}
	lessons, err := h.service.ListLessons(userID, id)
	if err != nil {
		return err
	}
	return c.JSON(lessons)
}

// GET /api/learn/lessons/:id
func (h *LearnHandler) GetLesson(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	id, err := paramID(c)
	if err != nil {
		return err
	}
	lesson, err := h.service.GetLesson(userID, id)
	if err != nil {
		return err
	}
	return c.JSON(lesson)
}

// GET /api/learn/review?limit=20
func (h *LearnHandler) ReviewQueue(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	q, err := h.service.ReviewQueue(userID, c.QueryInt("limit", 20))
	if err != nil {
		return err
	}
	return c.JSON(q)
}

// GET /api/learn/path — the learning map (sections → units → steps).
func (h *LearnHandler) Path(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	path, err := h.service.Path(userID)
	if err != nil {
		return err
	}
	return c.JSON(path)
}

// GET /api/learn/mistakes?limit=10 — ayahs the user keeps stumbling on.
func (h *LearnHandler) Mistakes(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	items, err := h.service.Mistakes(userID, c.QueryInt("limit", 10))
	if err != nil {
		return err
	}
	return c.JSON(items)
}

// POST /api/learn/sessions
// The app scores each recited ayah on-device (word alignment against the
// expected text) and submits the whole session in one request.
func (h *LearnHandler) SubmitSession(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	var sess domain.LearnSession
	if err := c.BodyParser(&sess); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	sess.OccurredAt = occurredAt(c)
	res, err := h.service.SubmitSession(userID, sess)
	if err != nil {
		return err
	}
	return c.JSON(res)
}

// ── Admin ────────────────────────────────────────────────────────────────────

// GET /api/admin/learn/stats
func (h *LearnHandler) Stats(c *fiber.Ctx) error {
	st, err := h.service.Stats()
	if err != nil {
		return err
	}
	return c.JSON(st)
}

func (h *LearnHandler) AdminListCourses(c *fiber.Ctx) error {
	courses, err := h.service.AdminListCourses()
	if err != nil {
		return err
	}
	return c.JSON(courses)
}

func (h *LearnHandler) AdminListLessons(c *fiber.Ctx) error {
	id, err := paramID(c)
	if err != nil {
		return err
	}
	lessons, err := h.service.AdminListLessons(id)
	if err != nil {
		return err
	}
	return c.JSON(lessons)
}

func (h *LearnHandler) CreateCourse(c *fiber.Ctx) error {
	var course domain.LearnCourse
	if err := c.BodyParser(&course); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	if err := h.service.CreateCourse(&course); err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(course)
}

func (h *LearnHandler) UpdateCourse(c *fiber.Ctx) error {
	id, err := paramID(c)
	if err != nil {
		return err
	}
	var course domain.LearnCourse
	if err := c.BodyParser(&course); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	course.ID = id
	if err := h.service.UpdateCourse(&course); err != nil {
		return err
	}
	return c.JSON(course)
}

func (h *LearnHandler) DeleteCourse(c *fiber.Ctx) error {
	id, err := paramID(c)
	if err != nil {
		return err
	}
	if err := h.service.DeleteCourse(id); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *LearnHandler) CreateLesson(c *fiber.Ctx) error {
	var lesson domain.LearnLesson
	if err := c.BodyParser(&lesson); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	if err := h.service.CreateLesson(&lesson); err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(lesson)
}

func (h *LearnHandler) UpdateLesson(c *fiber.Ctx) error {
	id, err := paramID(c)
	if err != nil {
		return err
	}
	var lesson domain.LearnLesson
	if err := c.BodyParser(&lesson); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	lesson.ID = id
	if err := h.service.UpdateLesson(&lesson); err != nil {
		return err
	}
	return c.JSON(lesson)
}

func (h *LearnHandler) DeleteLesson(c *fiber.Ctx) error {
	id, err := paramID(c)
	if err != nil {
		return err
	}
	if err := h.service.DeleteLesson(id); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}
