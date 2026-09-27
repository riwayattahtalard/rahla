package service

import "github.com/SafraouOussema/quarn-backend/internal/domain"

type LearnService interface {
	ListCourses(userID string) ([]domain.LearnCourse, error)
	ListLessons(userID string, courseID int) ([]domain.LearnLesson, error)
	GetLesson(userID string, lessonID int) (*domain.LearnLesson, error)
	SubmitSession(userID string, s domain.LearnSession) (*domain.LearnSessionResult, error)
	ReviewQueue(userID string, limit int) (*domain.ReviewQueue, error)
	// Path is the learning map: sections, units and their state.
	Path(userID string) (*domain.Path, error)
	Mistakes(userID string, limit int) ([]domain.MistakeAyah, error)

	// Admin
	Stats() (*domain.LearnStats, error)
	AdminListCourses() ([]domain.LearnCourse, error)
	AdminListLessons(courseID int) ([]domain.LearnLesson, error)
	CreateCourse(c *domain.LearnCourse) error
	UpdateCourse(c *domain.LearnCourse) error
	DeleteCourse(id int) error
	CreateLesson(l *domain.LearnLesson) error
	UpdateLesson(l *domain.LearnLesson) error
	DeleteLesson(id int) error
}
