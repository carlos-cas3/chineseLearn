package domain

import "errors"

var (
	ErrNotFound              = errors.New("no encontrado")
	ErrInvalidRating         = errors.New("calificación inválida: debe estar entre 1 y 4")
	ErrMissingClientReviewID = errors.New("falta client_review_id")
	ErrDuplicateReview       = errors.New("repaso duplicado")
)
