package service

import "github.com/SafraouOussema/quarn-backend/internal/domain"

type AssignmentService interface {
	List(circleID, userID string) ([]domain.CircleAssignment, bool, error) // bool: requester is the teacher
	Assign(circleID, userID string, a *domain.CircleAssignment) error
	Remove(circleID, userID string, id int) error
	Report(circleID, userID string, id int) (*domain.AssignmentReport, error)
	// ClassProgress: the teacher's view of each member on the Path.
	ClassProgress(circleID, userID string) ([]domain.StudentProgress, error)
}
