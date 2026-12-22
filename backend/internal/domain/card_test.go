package domain

import "testing"

func TestCardRecognized(t *testing.T) {
	ptr := func(v float64) *float64 { return &v }
	cases := []struct {
		name      string
		stability *float64
		want      bool
	}{
		{"sin estabilidad no esta reconocida", nil, false},
		{"bajo el umbral", ptr(29.9), false},
		{"en el umbral", ptr(30), true},
		{"sobre el umbral", ptr(45), true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			c := Card{Stability: tc.stability}
			if got := c.Recognized(); got != tc.want {
				t.Fatalf("Recognized() = %v, want %v", got, tc.want)
			}
		})
	}
}
