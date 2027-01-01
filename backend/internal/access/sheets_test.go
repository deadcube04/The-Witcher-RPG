package access

import (
	"errors"
	"testing"

	"RPG-manager/backend/internal/apperr"
)

func TestPowerWriteSnapshotRejectsDetachedSheet(t *testing.T) {
	before := sheetAccessRow{Owner: "player", Master: "gm", Campaign: "campaign", Kind: "PLAYER"}
	if before.sceneOwner() != "gm" {
		t.Fatal("wrong linked advisory owner")
	}
	after := sheetAccessRow{Owner: "player", Kind: "PLAYER"}
	if after.sceneOwner() != "player" {
		t.Fatal("wrong standalone advisory owner")
	}
	if !errors.Is(checkLockedPowerSheet(before, after, ""), apperr.ErrConflict) {
		t.Fatal("detached sheet accepted after waiting on stale advisory lock")
	}
	if !errors.Is(checkLockedPowerSheet(before, before, ""), apperr.ErrConflict) {
		t.Fatal("campaign lock missing")
	}
	if err := checkLockedPowerSheet(before, before, "campaign"); err != nil {
		t.Fatal(err)
	}
	if err := checkLockedPowerSheet(after, after, ""); err != nil {
		t.Fatal(err)
	}
}
