package services

import "time"

// SystemClock usa la hora del sistema en UTC (D11: fechas en UTC).
type SystemClock struct{}

func (SystemClock) Now() time.Time { return time.Now().UTC() }
