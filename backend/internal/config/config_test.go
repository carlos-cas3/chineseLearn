package config

import (
	"os"
	"testing"
)

func TestApplyDotEnvLoadsValuesWithoutOverriding(t *testing.T) {
	t.Setenv("EXISTING_KEY", "keep")
	content := "# comentario\n" +
		"EXISTING_KEY=otro\n" +
		"NEW_KEY = valor con espacios \n" +
		"QUOTED=\"con comillas\"\n" +
		"SINGLE='simples'\n" +
		"LINEA_SIN_IGUAL\n"

	applyDotEnv(content)

	cases := map[string]string{
		"EXISTING_KEY": "keep",
		"NEW_KEY":      "valor con espacios",
		"QUOTED":       "con comillas",
		"SINGLE":       "simples",
	}
	for key, want := range cases {
		if got := os.Getenv(key); got != want {
			t.Errorf("%s = %q, quiero %q", key, got, want)
		}
	}
}
