package characters

import "RPG-manager/backend/internal/domain"

// progressionSteps converts the selected progress mode into the number of gains
// after the initial class or survivor stage. It is independent of persistence.
func progressionSteps(d *domain.OrdemData) (int, error) {
	switch d.ProgressionMode {
	case "nex":
		if d.NEX == 99 {
			return 19, nil
		}
		if d.NEX < 5 || d.NEX > 95 || d.NEX%5 != 0 {
			return 0, ErrInvalid
		}
		return d.NEX/5 - 1, nil
	case "level-nex":
		if d.Level == nil || *d.Level < 1 || *d.Level > 20 || d.NEX < 0 || d.NEX > 99 {
			return 0, ErrInvalid
		}
		return *d.Level - 1, nil
	case "patent":
		if d.Patent == nil {
			return 0, ErrInvalid
		}
		ranks := map[string]int{"recruta": 0, "operador": 1, "agente-especial": 2, "oficial-de-operacoes": 3, "agente-de-elite": 4}
		rank, ok := ranks[*d.Patent]
		if !ok {
			return 0, ErrInvalid
		}
		return rank, nil
	case "survivor":
		if d.SurvivorStage == nil || *d.SurvivorStage < 1 || *d.SurvivorStage > 5 {
			return 0, ErrInvalid
		}
		return *d.SurvivorStage - 1, nil
	default:
		return 0, ErrInvalid
	}
}

// applyProgressionResources uses the already resolved class and supplement
// rules to compute the actual resource state. No repository is required.
func applyProgressionResources(d *domain.OrdemData, old *domain.Character, rule domain.ClassRule, survivor survivorRule, classSlug string, useDetermination bool) error {
	steps, err := progressionSteps(d)
	if err != nil {
		return err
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
		switch classSlug {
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
	advanced := progressionAdvanced(old, d)
	if useDetermination {
		if d.Resources.Determination == nil {
			d.Resources.Determination = &domain.Resource{}
		}
		var base int
		if d.ProgressionMode == "survivor" {
			base = 4 + d.Attributes.Presence + steps*2
		} else {
			if d.ProgressionMode == "patent" {
				switch classSlug {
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
				switch classSlug {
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
		if err := calculateResourceUpdate(d.Resources.Determination, base, oldDetermination, func(r *domain.Resources) *domain.Resource { return r.Determination }, advanced); err != nil {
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
	if err := calculateHealth(&d.Resources.Health, pv, oldResources, advanced); err != nil {
		return err
	}
	if err := calculateResourceUpdate(&d.Resources.Effort, pe, oldResources, func(r *domain.Resources) *domain.Resource { return &r.Effort }, advanced); err != nil {
		return err
	}
	if err := calculateResourceUpdate(&d.Resources.Sanity, san, oldResources, func(r *domain.Resources) *domain.Resource { return &r.Sanity }, advanced); err != nil {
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

// Progression is governed by level when the optional split rule is active.
func progressionAdvanced(old *domain.Character, next *domain.OrdemData) bool {
	if old == nil {
		return false
	}
	previous := old.SystemData
	switch next.ProgressionMode {
	case "nex":
		return previous.ProgressionMode == "nex" && next.NEX > previous.NEX
	case "level-nex":
		if next.Level == nil {
			return false
		}
		if previous.ProgressionMode == "level-nex" && previous.Level != nil {
			return *next.Level > *previous.Level
		}
		if previous.ProgressionMode == "nex" {
			return *next.Level > max(1, (previous.NEX+4)/5)
		}
	}
	return false
}

func calculateHealth(r *domain.Resource, base int, old *domain.Resources, advanced bool) error {
	if r.Temporary != 0 || r.MaxAdjustment < -base || r.MaxAdjustment > 99999999-base || r.Current < 0 || r.Current > 99999999 {
		return ErrInvalid
	}
	r.BaseMaximum = base
	r.Maximum = base + r.MaxAdjustment
	if old == nil {
		r.Current = r.Maximum
	} else if (advanced || r.Current == old.Health.Current) && r.Maximum > old.Health.Maximum {
		r.Current += r.Maximum - old.Health.Maximum
	}
	if r.Current > 99999999 {
		return ErrInvalid
	}
	return nil
}

func calculateResource(r *domain.Resource, base int, old *domain.Resources, pick func(*domain.Resources) *domain.Resource) error {
	return calculateResourceUpdate(r, base, old, pick, false)
}

// A simultaneous manual edit is expressed against the previous maximum.
func calculateResourceUpdate(r *domain.Resource, base int, old *domain.Resources, pick func(*domain.Resources) *domain.Resource, advanced bool) error {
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
		if advanced || r.Current == previous.Current {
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
