package main

import "testing"

func TestLocalAPI(t *testing.T) {
	for _, u := range []string{"http://localhost:8190", "http://127.0.0.1:8291/", "http://[::1]:8190"} {
		if _, err := localAPI(u); err != nil {
			t.Errorf("%s 要接受:%v", u, err)
		}
	}
	for _, u := range []string{"https://evoleap.io", "http://localhost.evil.com", "http://localhost@evil.com", "http://192.168.1.5:8190", "localhost:8190", "http://localhost:8190/x"} {
		if _, err := localAPI(u); err == nil {
			t.Errorf("%s 要拒絕", u)
		}
	}
}
