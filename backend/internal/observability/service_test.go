package observability

import (
	"context"
	"errors"
	"testing"
	"time"
)

type recordingRepo struct {
	Repository
	err      error
	input    OccurrenceInput
	deadline time.Time
}

func (r *recordingRepo) Record(ctx context.Context, in OccurrenceInput) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	r.deadline, _ = ctx.Deadline()
	r.input = in
	return r.err
}

func TestRecordSurvivesRequestCancellationAndHasDeadline(t *testing.T) {
	failure := errors.New("write failed")
	r := &recordingRepo{err: failure}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	start := time.Now()
	err := NewService(r).Record(ctx, OccurrenceInput{})
	if !errors.Is(err, failure) {
		t.Fatal(err)
	}
	if r.deadline.Before(start) || r.deadline.After(start.Add(time.Second)) {
		t.Fatal("missing bounded deadline")
	}
	if r.input.RequestHeaders == nil || r.input.ResponseHeaders == nil || r.input.RequestBody == nil || r.input.ResponseBody == nil {
		t.Fatal("nil metadata reaches repository")
	}
}

func TestInvalidMaintenanceDoesNotReachRepository(t *testing.T) {
	s := NewService(nil)
	ctx := context.Background()
	if err := s.SetGroupState(ctx, "", "unknown"); err == nil {
		t.Fatal("invalid state accepted")
	}
	for _, n := range []int{0, 101} {
		if err := s.UpdateOccurrences(ctx, OccurrenceUpdate{IDs: make([]string, n)}); err == nil {
			t.Fatal("invalid batch accepted")
		}
	}
	for _, n := range []int{0, 1001} {
		if _, err := s.CleanupExpired(ctx, n); err == nil {
			t.Fatal("invalid cleanup accepted")
		}
	}
	zero := 0
	large := 36501
	one := 1
	for _, rules := range [][]RetentionRule{nil, {{Category: "http_4xx", Days: &one}, {Category: "http_500"}, {Category: "unknown"}}, {{Category: "http_4xx", Days: &one}, {Category: "http_4xx", Days: &one}, {Category: "http_500"}}, {{Category: "http_4xx"}, {Category: "http_500"}, {Category: "http_other_5xx"}}, {{Category: "http_4xx", Days: &zero}, {Category: "http_500"}, {Category: "http_other_5xx"}}, {{Category: "http_4xx", Days: &large}, {Category: "http_500"}, {Category: "http_other_5xx"}}} {
		if err := s.UpdateRetentionRules(ctx, rules); err == nil {
			t.Fatal("invalid retention accepted")
		}
	}
}
