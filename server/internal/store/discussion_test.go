package store

import (
	"context"
	"path/filepath"
	"testing"
)

func TestDiscussionAdminDeletesThread(t *testing.T) {
	ctx := context.Background()
	s, err := Connect(filepath.Join(t.TempDir(), "d.db"))
	if err != nil {
		t.Fatal(err)
	}
	top, err := s.CreateDiscussionPost(ctx, "b", "", "u1", "a")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.CreateDiscussionPost(ctx, "b", top, "u2", "r"); err != nil {
		t.Fatal(err)
	}
	if err := s.DeleteDiscussionPost(ctx, "b", top, "admin", true); err != nil {
		t.Fatal(err)
	}
	if posts, _, err := s.DiscussionPosts(ctx, "b", 0); err != nil || len(posts) != 0 {
		t.Fatalf("posts=%v err=%v", posts, err)
	}
}
