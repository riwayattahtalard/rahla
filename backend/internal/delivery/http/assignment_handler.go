package http

import (
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/gofiber/fiber/v2"
)

type AssignmentHandler struct {
	service service.AssignmentService
}

// NewAssignmentHandler registers /circles/:id/assignments (JWT-protected).
func NewAssignmentHandler(router fiber.Router, svc service.AssignmentService) {
	h := &AssignmentHandler{service: svc}
	g := router.Group("/circles/:id/assignments")
	g.Get("/", h.List)
	g.Post("/", h.Assign)
	g.Delete("/:aid", h.Remove)
	g.Get("/:aid/report", h.Report)
	router.Get("/circles/:id/class", h.ClassProgress)
}

// GET /api/circles/:id/class — teacher only: each member's progress on the Path.
func (h *AssignmentHandler) ClassProgress(c *fiber.Ctx) error {
	userID, err := currentUser(c)
	if err != nil {
		return err
	}
	students, err := h.service.ClassProgress(c.Params("id"), userID)
	if err != nil {
		return err
	}
	return c.JSON(students)
}

func (h *AssignmentHandler) List(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	list, isTeacher, err := h.service.List(c.Params("id"), userID)
	if err != nil {
		return err
	}
	return c.JSON(fiber.Map{"assignments": list, "is_teacher": isTeacher})
}

func (h *AssignmentHandler) Assign(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	var req struct {
		LessonID int    `json:"lesson_id"`
		DueDate  string `json:"due_date"` // YYYY-MM-DD, optional
		Note     string `json:"note"`
	}
	if err := c.BodyParser(&req); err != nil {
		return apperror.BadRequest("invalid request body")
	}
	a := &domain.CircleAssignment{LessonID: req.LessonID, Note: req.Note}
	if req.DueDate != "" {
		d, err := time.Parse("2006-01-02", req.DueDate)
		if err != nil {
			return apperror.Validation("due_date must be YYYY-MM-DD")
		}
		a.DueDate = &d
	}
	if err := h.service.Assign(c.Params("id"), userID, a); err != nil {
		return err
	}
	return c.Status(fiber.StatusCreated).JSON(a)
}

func (h *AssignmentHandler) Remove(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	aid, err := c.ParamsInt("aid")
	if err != nil {
		return apperror.BadRequest("invalid assignment id")
	}
	if err := h.service.Remove(c.Params("id"), userID, aid); err != nil {
		return err
	}
	return c.SendStatus(fiber.StatusNoContent)
}

func (h *AssignmentHandler) Report(c *fiber.Ctx) error {
	userID, err := GetUserID(c)
	if err != nil {
		return apperror.Unauthorized("unauthorized")
	}
	aid, err := c.ParamsInt("aid")
	if err != nil {
		return apperror.BadRequest("invalid assignment id")
	}
	rep, err := h.service.Report(c.Params("id"), userID, aid)
	if err != nil {
		return err
	}
	return c.JSON(rep)
}
