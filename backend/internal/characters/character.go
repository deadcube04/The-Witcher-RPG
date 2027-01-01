package characters

import (
	"context"
	"strings"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/dbscope"
	"RPG-manager/backend/internal/domain"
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
	in.NPC = false
	if err := s.prepare(ctx, &in, nil); err != nil {
		return domain.Character{}, err
	}
	return s.repo.CreateCharacter(ctx, in)
}
func (s *Character) Update(ctx context.Context, id string, in domain.CharacterInput) (domain.Character, error) {
	old, err := s.repo.Character(ctx, id)
	if err != nil {
		return domain.Character{}, err
	}
	if in.ExpectedRevision != old.Revision {
		return domain.Character{}, apperr.ErrConflict
	}
	if (old.CampaignID == nil) != (in.CampaignID == nil) || old.CampaignID != nil && *old.CampaignID != *in.CampaignID {
		return domain.Character{}, ErrInvalid
	}
	if in.SystemID != old.SystemID {
		return domain.Character{}, ErrSystemMismatch
	}
	in.NPC = old.NPC
	if err := s.prepare(ctx, &in, &old); err != nil {
		return domain.Character{}, err
	}
	return s.repo.UpdateCharacter(ctx, id, in)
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
	steps := 0
	switch d.ProgressionMode {
	case "nex":
		if d.Level != nil || d.Patent != nil || d.SurvivorClassID != nil || d.SurvivorStage != nil {
			return ErrInvalid
		}
		steps = d.NEX/5 - 1
		if d.NEX == 99 {
			steps = 19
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
		steps = *d.Level - 1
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
		ranks := map[string]int{"recruta": 0, "operador": 1, "agente-especial": 2, "oficial-de-operacoes": 3, "agente-de-elite": 4}
		rank, ok := ranks[*d.Patent]
		if !ok {
			return ErrInvalid
		}
		steps = rank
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
		steps = *d.SurvivorStage - 1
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
	pv := rule.InitialPVBase + attribute(rule.InitialPVAttribute, d.Attributes) + steps*(rule.PVPerNEXBase+attribute(rule.PVPerNEXAttribute, d.Attributes))
	pe := rule.InitialPEBase + attribute(rule.InitialPEAttribute, d.Attributes) + steps*(rule.PEPerNEXBase+attribute(rule.PEPerNEXAttribute, d.Attributes))
	san := rule.InitialSAN + steps*rule.SANPerNEX
	if d.ProgressionMode == "survivor" {
		pv = survivor.InitialPV + d.Attributes.Vigor + steps*(survivor.PVPerStage+d.Attributes.Vigor)
		pe = survivor.InitialPE + d.Attributes.Presence + steps*survivor.PEPerStage
		san = survivor.InitialSAN + steps*survivor.SANPerStage
	}
	if d.ProgressionMode == "patent" {
		slug, err := s.repo.ClassSlug(ctx, d.ClassID)
		if err != nil {
			return err
		}
		switch slug {
		case "combatente":
			pv = 20 + d.Attributes.Vigor + steps*(10+d.Attributes.Vigor)
		case "especialista":
			pv = 16 + d.Attributes.Vigor + steps*(8+d.Attributes.Vigor)
		case "ocultista":
			pv = 12 + d.Attributes.Vigor + steps*(6+d.Attributes.Vigor)
		default:
			return ErrInvalid
		}
	}
	useDetermination := d.ProgressionMode == "patent" || access.Rules["jogando-sem-sanidade"]
	if useDetermination {
		if d.Resources.Determination == nil {
			d.Resources.Determination = &domain.Resource{}
		}
		var base int
		if d.ProgressionMode == "survivor" {
			base = 4 + d.Attributes.Presence + steps*2
		} else {
			slug, err := s.repo.ClassSlug(ctx, d.ClassID)
			if err != nil {
				return err
			}
			if d.ProgressionMode == "patent" {
				switch slug {
				case "combatente":
					base = 8 + d.Attributes.Presence + steps*(4+d.Attributes.Presence)
				case "especialista":
					base = 12 + d.Attributes.Presence + steps*(6+d.Attributes.Presence)
				case "ocultista":
					base = 16 + d.Attributes.Presence + steps*(8+d.Attributes.Presence)
				default:
					return ErrInvalid
				}
			} else {
				switch slug {
				case "combatente":
					base = 6 + d.Attributes.Presence + steps*(3+d.Attributes.Presence)
				case "especialista":
					base = 8 + d.Attributes.Presence + steps*(4+d.Attributes.Presence)
				case "ocultista":
					base = 10 + d.Attributes.Presence + steps*(5+d.Attributes.Presence)
				default:
					return ErrInvalid
				}
			}
		}
		var oldDetermination *domain.Resources
		if old != nil {
			oldDetermination = &old.SystemData.Resources
		}
		if err := calculateResource(d.Resources.Determination, base, oldDetermination, func(r *domain.Resources) *domain.Resource { return r.Determination }); err != nil {
			return err
		}
		pe, san = 0, 0
	} else {
		d.Resources.Determination = nil
	}
	var oldResources *domain.Resources
	if old != nil {
		oldResources = &old.SystemData.Resources
	}
	if err := calculateHealth(&d.Resources.Health, pv, oldResources); err != nil {
		return err
	}
	if err := calculateResource(&d.Resources.Effort, pe, oldResources, func(r *domain.Resources) *domain.Resource { return &r.Effort }); err != nil {
		return err
	}
	if err := calculateResource(&d.Resources.Sanity, san, oldResources, func(r *domain.Resources) *domain.Resource { return &r.Sanity }); err != nil {
		return err
	}
	return nil
}

func attribute(code *string, a domain.Attributes) int {
	if code == nil {
		return 0
	}
	switch *code {
	case "AGI":
		return a.Agility
	case "FOR":
		return a.Strength
	case "INT":
		return a.Intellect
	case "PRE":
		return a.Presence
	case "VIG":
		return a.Vigor
	default:
		return 0
	}
}

func calculateHealth(r *domain.Resource, base int, old *domain.Resources) error {
	if r.Temporary != 0 || r.MaxAdjustment < -base || r.MaxAdjustment > 99999999-base || r.Current < 0 || r.Current > 99999999 {
		return ErrInvalid
	}
	r.BaseMaximum = base
	r.Maximum = base + r.MaxAdjustment
	if old == nil {
		r.Current = r.Maximum
	} else if r.Current == old.Health.Current && r.Maximum > old.Health.Maximum {
		r.Current += r.Maximum - old.Health.Maximum
	}
	if r.Current > 99999999 {
		return ErrInvalid
	}
	return nil
}

func calculateResource(r *domain.Resource, base int, old *domain.Resources, pick func(*domain.Resources) *domain.Resource) error {
	maximum := base + r.MaxAdjustment
	if maximum < 0 || r.Temporary < 0 || r.Current < 0 {
		return ErrInvalid
	}
	if old == nil {
		r.Current = maximum
	} else {
		previous := pick(old)
		if previous == nil {
			previous = &domain.Resource{}
		}
		if r.Current == previous.Current {
			if maximum > previous.Maximum {
				r.Current += maximum - previous.Maximum
			}
		}
		if r.Current > maximum {
			r.Current = maximum
		}
	}
	r.BaseMaximum = base
	r.Maximum = maximum
	return nil
}
