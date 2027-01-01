package characters

import (
	"context"
	"strings"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/dbscope"
	"RPG-manager/backend/internal/domain"

	"gorm.io/gorm"
)

var ErrSystemMismatch = apperr.ErrSystemMismatch

type ImageValidator interface {
	ValidateAssociation(context.Context, string, string, string) error
}

type Character struct {
	repo   *Repository
	images ImageValidator
	actor  string
}

func NewCharacterWithJournal(store *dbscope.Scope, images ImageValidator, journal SheetJournal) *Character {
	service := NewCharacter(store, images)
	service.repo.journal = journal
	return service
}

func NewCharacter(store *dbscope.Scope, images ...ImageValidator) *Character {
	var validator ImageValidator
	if len(images) > 0 {
		validator = images[0]
	}
	return &Character{repo: NewRepository(store.DB, store.UserID), images: validator}
}

func (s *Character) SetActor(id string) { s.actor = id }
func (s *Character) List(ctx context.Context) ([]domain.Character, error) {
	return s.ListAllowed(ctx, true, true)
}
func (s *Character) ListAllowed(ctx context.Context, standalone, linked bool) ([]domain.Character, error) {
	ids, err := s.repo.allowedIDs(ctx, standalone, linked)
	if err != nil {
		return nil, err
	}
	out := make([]domain.Character, 0, len(ids))
	for _, id := range ids {
		value, err := s.repo.Character(ctx, id)
		if err != nil {
			return nil, err
		}
		out = append(out, value)
	}
	return out, nil
}
func (s *Character) Get(ctx context.Context, id string) (domain.Character, error) {
	return s.repo.Character(ctx, id)
}
func (s *Character) CatalogVisibility(ctx context.Context, characterID, category string) ([]string, error) {
	character, err := s.repo.Character(ctx, characterID)
	if err != nil {
		return nil, err
	}
	access, err := s.repo.SupplementAccess(ctx, character.SystemID, character.RuleCampaignID(), character.SupplementID, character.SupplementRuleIDs, character.SupplementIDs)
	if err != nil {
		return nil, err
	}
	ids := []string{}
	for _, id := range access.IDs {
		if access.Allows(id, category) {
			ids = append(ids, id)
		}
	}
	return ids, nil
}
func (s *Character) Options(ctx context.Context) (domain.CharacterOptions, error) {
	systems, err := s.repo.Systems(ctx)
	if err != nil {
		return domain.CharacterOptions{}, err
	}
	for _, system := range systems {
		if system.Slug == "ordem-paranormal" {
			return s.repo.CharacterOptions(ctx, system.ID)
		}
	}
	return domain.CharacterOptions{}, apperr.ErrNotFound
}
func (s *Character) Create(ctx context.Context, in domain.CharacterInput) (domain.Character, error) {
	var saved domain.Character
	err := s.repo.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		repo := NewRepository(tx, s.repo.UserID)
		service := &Character{repo: repo, actor: s.actor, images: s.images}
		var err error
		saved, err = service.createPreparedCharacter(ctx, in)
		if err != nil {
			return err
		}
		if saved.AssistedLevelUp {
			// The plain POST has no skill selections. Require the guided,
			// atomic endpoint rather than persisting an incomplete character.
			return apperr.ErrCampaignRestriction
		}
		return nil
	})
	return saved, err
}

// Persist the base sheet inside the caller's transaction. Guided creation
// records its initial event only after the wizard selections are persisted.
func (s *Character) createPreparedCharacter(ctx context.Context, in domain.CharacterInput) (domain.Character, error) {
	in.NPC = false
	if in.CampaignID != nil {
		if err := s.repo.lockAssistedCreationCampaign(ctx, *in.CampaignID, in.SystemID); err != nil {
			return domain.Character{}, err
		}
	}
	if err := s.initializeAssistedProgression(ctx, &in); err != nil {
		return domain.Character{}, err
	}
	if in.CampaignID != nil && in.SystemData.TrailID != nil {
		cfg, err := s.repo.readAssistedSettings(ctx, *in.CampaignID)
		if err != nil {
			return domain.Character{}, err
		}
		if cfg != nil && !assistedCreationTrailAvailable(in.SystemData) {
			return domain.Character{}, apperr.ErrCampaignRestriction
		}
	}
	if err := s.prepare(ctx, &in, nil); err != nil {
		return domain.Character{}, err
	}
	return s.repo.CreateCharacter(ctx, in)
}

func (s *Character) Update(ctx context.Context, id string, in domain.CharacterInput) (domain.Character, error) {
	var saved domain.Character
	err := s.repo.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		repo := NewRepository(tx, s.repo.UserID)
		repo.journal = s.repo.journal
		service := &Character{repo: repo, actor: s.actor, images: s.images}
		old, err := repo.Character(ctx, id)
		if err != nil {
			return err
		}
		if old.CampaignID != nil && !old.NPC {
			if _, err := repo.lockAssistedCharacterCampaign(ctx, old); err != nil {
				return err
			}
			old, err = repo.Character(ctx, id)
			if err != nil {
				return err
			}
		}
		if in.ExpectedRevision != old.Revision {
			return apperr.ErrConflict
		}
		if (old.CampaignID == nil) != (in.CampaignID == nil) || old.CampaignID != nil && *old.CampaignID != *in.CampaignID {
			return ErrInvalid
		}
		if in.SystemID != old.SystemID {
			return ErrSystemMismatch
		}
		in.NPC = old.NPC
		if err := service.checkAssistedProgression(ctx, old, in.SystemData); err != nil {
			return err
		}
		if err := service.prepare(ctx, &in, &old); err != nil {
			return err
		}
		saved, err = repo.UpdateCharacter(ctx, id, in)
		if err != nil {
			return err
		}
		if old.AssistedLevelUp && old.CampaignID != nil && !old.NPC && deref(old.SystemData.TrailID) != deref(in.SystemData.TrailID) {
			_, err = repo.grantFixedProgression(ctx, saved, 0, equivalentNEX(saved.SystemData))
		}
		return err
	})
	return saved, err
}
func (s *Character) Delete(ctx context.Context, id string) error {
	return s.repo.DeleteCharacter(ctx, id)
}

func (s *Character) prepare(ctx context.Context, in *domain.CharacterInput, old *domain.Character) error {
	ruleCampaign := in.CampaignID
	if in.NPC {
		ruleCampaign = nil
	}
	in.Name = strings.TrimSpace(in.Name)
	if in.ImageURL != "" && (old == nil || old.ImageURL != in.ImageURL) {
		if s.images == nil {
			return ErrInvalid
		}
		actor := s.actor
		if actor == "" {
			actor = s.repo.UserID
		}
		if err := s.images.ValidateAssociation(ctx, in.ImageURL, actor, "character"); err != nil {
			return err
		}
	}
	if in.Name == "" || len(in.Name) > 160 {
		return ErrInvalid
	}
	slug, err := s.repo.SystemSlug(ctx, in.SystemID)
	if err != nil {
		return err
	}
	if slug != "ordem-paranormal" || in.SystemData.Kind != "ordem-paranormal" {
		return ErrPreview
	}
	d := &in.SystemData
	if d.ProgressionMode == "" {
		d.ProgressionMode = "nex"
	}
	if !in.NPC && old != nil && old.SystemData.ProgressionMode == "survivor" && d.ProgressionMode != "survivor" && (old.SystemData.SurvivorStage == nil || *old.SystemData.SurvivorStage < 5) {
		return ErrInvalid
	}
	if ruleCampaign != nil {
		if old == nil {
			ok, err := s.repo.CampaignMatches(ctx, *ruleCampaign, in.SystemID)
			if err != nil {
				return err
			}
			if !ok {
				return ErrSystemMismatch
			}
		}
		allowed, err := s.repo.CampaignAllows(ctx, *ruleCampaign, d.ClassID, d.OriginID)
		if err != nil {
			return err
		}
		if !allowed {
			return apperr.ErrCampaignRestriction
		}
	}
	if ruleCampaign == nil {
		if in.SupplementIDs == nil && in.SupplementID != nil {
			in.SupplementIDs = []string{*in.SupplementID}
		}
		expanded, err := s.repo.ExpandSelectedRules(ctx, in.SupplementIDs, in.SupplementRuleIDs)
		if err != nil {
			return err
		}
		in.SupplementRuleIDs = expanded
	}
	access, err := s.repo.SupplementAccess(ctx, in.SystemID, ruleCampaign, in.SupplementID, in.SupplementRuleIDs, in.SupplementIDs)
	if err != nil {
		return err
	}
	if old != nil {
		if err := s.repo.ExistingSupplementContentAllowed(ctx, old.ID, access); err != nil {
			return err
		}
	}
	if ruleCampaign != nil && d.ProgressionMode != "survivor" {
		required := "nex"
		if access.Rules["evolucao-por-patentes"] {
			required = "patent"
		} else if access.Rules["nex-experiencia-p100-separando-nivel-e-nex"] {
			required = "level-nex"
		}
		if d.ProgressionMode != required {
			return apperr.ErrCampaignRestriction
		}
	}
	if d.ProgressionMode != "survivor" && d.ClassID == "" {
		return ErrInvalid
	}
	if !d.Resistances.Valid() {
		return ErrInvalid
	}
	if d.DefenseAbilities < -999 || d.DefenseAbilities > 999 || d.DefenseConditions < -999 || d.DefenseConditions > 999 {
		return ErrInvalid
	}
	// A detached NPC keeps its original scores, but a player cannot raise them beyond five.
	scores := func(a domain.Attributes) [5]int {
		return [5]int{a.Agility, a.Strength, a.Intellect, a.Presence, a.Vigor}
	}
	var previous [5]int
	if old != nil && old.CampaignID == nil {
		previous = scores(old.SystemData.Attributes)
	}
	for index, value := range scores(d.Attributes) {
		if value < 0 || value > 99 || (!in.NPC && value > 5 && value > previous[index]) {
			return ErrInvalid
		}
	}
	var rule domain.ClassRule
	var survivor survivorRule
	switch d.ProgressionMode {
	case "nex":
		if d.Level != nil || d.Patent != nil || d.SurvivorClassID != nil || d.SurvivorStage != nil {
			return ErrInvalid
		}
		limit, err := s.repo.NEXLimit(ctx, d.NEX)
		if err != nil {
			return ErrInvalid
		}
		d.PELimit = limit
	case "level-nex":
		if len(access.IDs) == 0 || !access.Rules["nex-experiencia-p100-separando-nivel-e-nex"] || d.Level == nil || *d.Level < 1 || *d.Level > 20 || d.NEX < 0 || d.NEX > 99 || d.Patent != nil || d.SurvivorClassID != nil {
			return ErrInvalid
		}
		equivalent := *d.Level * 5
		if equivalent >= 100 {
			equivalent = 99
		}
		limit, err := s.repo.NEXLimit(ctx, equivalent)
		if err != nil {
			return ErrInvalid
		}
		d.PELimit = limit
	case "patent":
		if len(access.IDs) == 0 || !access.Rules["evolucao-por-patentes"] || !access.Rules["jogando-sem-sanidade"] || d.Patent == nil || d.Level != nil || d.SurvivorClassID != nil || d.NEX < 0 || d.NEX > 99 {
			return ErrInvalid
		}
		rank, err := progressionSteps(d)
		if err != nil {
			return err
		}
		d.PELimit = []int{1, 3, 6, 10, 15}[rank]
	case "survivor":
		if len(access.IDs) == 0 || !access.Categories["survivor"] || d.SurvivorClassID == nil || d.SurvivorStage == nil || *d.SurvivorStage < 1 || *d.SurvivorStage > 5 || d.ClassID != "" || d.NEX != 0 || d.Level != nil || d.Patent != nil {
			return ErrInvalid
		}
		source, err := s.repo.SurvivorSource(ctx, *d.SurvivorClassID, access)
		if err != nil {
			return err
		}
		survivor, err = s.repo.SurvivorRule(ctx, *d.SurvivorClassID, source)
		if err != nil {
			return err
		}
		if *d.SurvivorStage >= 2 {
			if d.SurvivorTrailID == nil {
				return ErrInvalid
			}
			valid, err := s.repo.SurvivorTrailValid(ctx, *d.SurvivorTrailID, *d.SurvivorClassID, source)
			if err != nil {
				return err
			}
			if !valid {
				return ErrInvalid
			}
		} else if d.SurvivorTrailID != nil {
			return ErrInvalid
		}
		d.PELimit = 1
	default:
		return ErrInvalid
	}
	if d.ProgressionMode != "survivor" {
		rule, err = s.repo.ClassRule(ctx, d.ClassID, in.SystemID)
		if err != nil {
			return err
		}
		if d.TrailID != nil {
			trailSupplement, err := s.repo.Trail(ctx, *d.TrailID, d.ClassID, in.SystemID)
			if err != nil {
				return ErrInvalid
			}
			if trailSupplement != "" && !access.Allows(trailSupplement, "trails") {
				return apperr.ErrCampaignRestriction
			}
			if err := s.repo.SupplementDefinitionAllowed(ctx, domain.Character{SystemID: in.SystemID, CampaignID: ruleCampaign, SupplementID: in.SupplementID, SupplementIDs: in.SupplementIDs, SupplementRuleIDs: in.SupplementRuleIDs}, "core.archetype_definition", *d.TrailID, "trails"); err != nil {
				return err
			}
		}
	} else if d.TrailID != nil {
		return ErrInvalid
	}
	if d.OriginID != nil {
		ok, err := s.repo.OriginExists(ctx, *d.OriginID, in.SystemID)
		if err != nil {
			return err
		}
		if !ok {
			return ErrInvalid
		}
		originSupplement, err := s.repo.OriginSupplement(ctx, *d.OriginID)
		if err != nil {
			return err
		}
		if originSupplement != "" && !access.Allows(originSupplement, "") {
			return apperr.ErrCampaignRestriction
		}
		if err := s.repo.SupplementDefinitionAllowed(ctx, domain.Character{SystemID: in.SystemID, CampaignID: ruleCampaign, SupplementID: in.SupplementID, SupplementIDs: in.SupplementIDs, SupplementRuleIDs: in.SupplementRuleIDs}, "core.origin_definition", *d.OriginID, ""); err != nil {
			return err
		}
	}
	useDetermination := d.ProgressionMode == "patent" || access.Rules["jogando-sem-sanidade"]
	classSlug := ""
	if d.ProgressionMode != "survivor" && useDetermination {
		classSlug, err = s.repo.ClassSlug(ctx, d.ClassID)
		if err != nil {
			return err
		}
	}
	return applyProgressionResources(d, old, rule, survivor, classSlug, useDetermination)
}
