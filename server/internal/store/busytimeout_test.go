package store

import "testing"

func TestWithBusyTimeout(t *testing.T) {
	cases := map[string]string{
		"/tmp/a.db":                         "/tmp/a.db?_pragma=busy_timeout(5000)&_txlock=immediate",
		"file:/tmp/a.db?cache=shared":       "file:/tmp/a.db?cache=shared&_pragma=busy_timeout(5000)&_txlock=immediate",
		":memory:":                          ":memory:",
		"file::memory:?cache=shared":        "file::memory:?cache=shared",
		"/tmp/a.db?_pragma=busy_timeout(1)": "/tmp/a.db?_pragma=busy_timeout(1)",
	}
	for in, want := range cases {
		if got := withBusyTimeout(in); got != want {
			t.Errorf("withBusyTimeout(%q) = %q, want %q", in, got, want)
		}
	}
}
