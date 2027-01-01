package apperr

import "errors"

var (
	ErrNotFound               = errors.New("not found")
	ErrConflict               = errors.New("conflict")
	ErrInUse                  = errors.New("content in use")
	ErrAlreadyAdded           = errors.New("content already added")
	ErrInvalid                = errors.New("invalid request")
	ErrAssistedCreationSkills = errors.New("invalid assisted creation skills")
	ErrPreview                = errors.New("preview system")
	ErrSystemMismatch         = errors.New("system mismatch")
	ErrCampaignRestriction    = errors.New("campaign option unavailable")
)
