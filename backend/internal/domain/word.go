// Package domain contiene las entidades y reglas puras del negocio.
// No importa nada fuera de la biblioteca estándar.
package domain

// Word es la unidad de estudio: una palabra del HSK 1 (tabla word).
type Word struct {
	ID            int64
	Hanzi         string
	PinyinToned   string
	PinyinNumeric *string
	POS           *string
	GlossES       *string
	GlossEN       *string
	AudioURL      *string
	HSKLevel      int
	FreqRank      *int
	Notes         *string
}
