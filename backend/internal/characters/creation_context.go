package characters

import (
	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/content"
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/supplements"
	"context"
	"errors"
)

type CreationContext struct {
	Options          domain.CharacterOptions       `json:"options"`
	Items            []content.InventoryDefinition `json:"items"`
	Rituals          []content.RitualDefinition    `json:"rituals"`
	Powers           []supplements.Power           `json:"powers"`
	Resources        *domain.Resources             `json:"resources"`
	AssistedCreation *AssistedCreation             `json:"assistedCreation"`
}

func (s *Character) CreationContext(ctx context.Context, in domain.CharacterInput) (CreationContext, error) {
	if err := s.initializeAssistedProgression(ctx, &in); err != nil {
		return CreationContext{}, err
	}
	out := CreationContext{Items: []content.InventoryDefinition{}, Rituals: []content.RitualDefinition{}, Powers: []supplements.Power{}}
	if in.CampaignID != nil {
		ok, err := s.repo.CampaignMatches(ctx, *in.CampaignID, in.SystemID)
		if err != nil {
			return out, err
		}
		if !ok {
			return out, ErrSystemMismatch
		}
	}
	access, err := s.repo.SupplementAccess(ctx, in.SystemID, in.CampaignID, in.SupplementID, in.SupplementRuleIDs, in.SupplementIDs)
	if err != nil {
		return out, err
	}
	out.Options, err = s.repo.CharacterOptions(ctx, in.SystemID)
	if err != nil {
		return out, err
	}
	c := domain.Character{SystemID: in.SystemID, CampaignID: in.CampaignID, SupplementID: in.SupplementID, SupplementIDs: in.SupplementIDs, SupplementRuleIDs: in.SupplementRuleIDs}
	classes := []domain.Option{}
	for _, option := range out.Options.Classes {
		if in.CampaignID != nil {
			allowed, err := s.repo.CampaignAllows(ctx, *in.CampaignID, option.ID, nil)
			if err != nil {
				return out, err
			}
			if !allowed {
				continue
			}
		}
		classes = append(classes, option)
	}
	out.Options.Classes = classes
	origins := []domain.Option{}
	for _, option := range out.Options.Origins {
		if in.CampaignID != nil {
			allowed, err := s.repo.CampaignAllows(ctx, *in.CampaignID, "", &option.ID)
			if err != nil {
				return out, err
			}
			if !allowed {
				continue
			}
		}
		if err := s.repo.SupplementDefinitionAllowed(ctx, c, "core.origin_definition", option.ID, ""); err != nil {
			if errors.Is(err, apperr.ErrCampaignRestriction) {
				continue
			}
			return out, err
		}
		origins = append(origins, option)
	}
	out.Options.Origins = origins
	assisted := false
	if in.CampaignID != nil && !in.NPC {
		cfg, e := s.repo.readAssistedSettings(ctx, *in.CampaignID)
		if e != nil {
			return out, e
		}
		assisted = cfg != nil
	}
	trails := []domain.TrailOption{}
	for _, option := range out.Options.Trails {
		if option.ClassID != in.SystemData.ClassID || assisted && !assistedCreationTrailAvailable(in.SystemData) {
			continue
		}
		if err := s.repo.SupplementDefinitionAllowed(ctx, c, "core.archetype_definition", option.ID, "trails"); err != nil {
			if errors.Is(err, apperr.ErrCampaignRestriction) {
				continue
			}
			return out, err
		}
		trails = append(trails, option)
	}
	out.Options.Trails = trails
	if assisted {
		out.AssistedCreation, err = s.assistedCreationPreview(ctx, in, out.Options)
		if err != nil {
			return out, err
		}
	}
	items, err := s.repo.InventoryCatalog(ctx, in.SystemID, "", "", access.IDsFor("items"))
	if err != nil {
		return out, err
	}
	for _, item := range items {
		err := s.repo.SupplementDefinitionAllowed(ctx, c, "core.item_definition", item.ID, "items")
		if err == nil {
			out.Items = append(out.Items, item)
		} else if !errors.Is(err, apperr.ErrCampaignRestriction) {
			return out, err
		}
	}
	rituals, err := s.repo.RitualCatalog(ctx, in.SystemID, "", "", access.IDsFor("rituals"))
	if err != nil {
		return out, err
	}
	for _, item := range rituals {
		err := s.repo.SupplementDefinitionAllowed(ctx, c, "core.ability_definition", item.ID, "rituals")
		if err == nil {
			out.Rituals = append(out.Rituals, item)
		} else if !errors.Is(err, apperr.ErrCampaignRestriction) {
			return out, err
		}
	}
	out.Powers, err = supplements.NewService(s.repo.DB, s.repo.UserID).PowersForSources(ctx, access.PowerSources(), "00000000-0000-0000-0000-000000000000", in.SystemData)
	if err != nil {
		return out, err
	}
	in.Name = "Prévia"
	progression := in.SystemData.NEX
	if in.SystemData.ProgressionMode == "level-nex" && in.SystemData.Level != nil {
		progression = *in.SystemData.Level * 5
	}
	powers := []supplements.Power{}
	for _, power := range out.Powers {
		effective := progression
		if power.NEXBased {
			effective = in.SystemData.NEX
		}
		if out.AssistedCreation != nil {
			if !assistedCreationPowerAllowed(power, in.SystemData) {
				continue
			}
			automatic := false
			for _, p := range out.AssistedCreation.AutomaticPowers {
				if p.ID == power.ID {
					automatic = true
					break
				}
			}
			if automatic {
				continue
			}
		}
		if power.RequiredProgression == nil || *power.RequiredProgression <= float64(effective) {
			powers = append(powers, power)
		}
	}
	out.Powers = powers
	if err := s.prepare(ctx, &in, nil); err == nil {
		out.Resources = &in.SystemData.Resources
	} else if !errors.Is(err, apperr.ErrInvalid) && !errors.Is(err, apperr.ErrCampaignRestriction) && !errors.Is(err, apperr.ErrNotFound) && !errors.Is(err, ErrPreview) {
		return out, err
	}
	return out, nil
}
