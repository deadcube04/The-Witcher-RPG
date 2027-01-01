package characters

import (
	"context"
	"fmt"
	"sort"
	"strings"

	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/supplements"
)

type initialRitualSelection struct {
	ID, Name string
	Circle   int
}
type initialTrainingSelection struct {
	Name  string
	Bonus int
}
type initialProgressionSelections struct {
	Rituals   []initialRitualSelection
	Powers    []supplements.Power
	Training  []initialTrainingSelection
	TrailName string
}

func creationClassPower(p supplements.Power) bool {
	return !p.Automatic && !p.NEXBased && p.ChoiceKind == "" && (p.AbilityType == "CLASS_POWER" || p.AbilityType == "CLASS_POWER_SHARED")
}

// Reconcile only choices that the wizard already persisted. Earlier slots
// consume only choices eligible at that historical milestone; selected content
// outside the automatic schedule stays as an explicit manual reference.
func reconcileInitialGains(event LevelUpEvent, d domain.OrdemData, selections initialProgressionSelections) LevelUpEvent {
	if !event.Initial {
		return event
	}
	event.Gains = append([]LevelUpGain(nil), event.Gains...)
	earned := []LevelUpGain{}
	rituals := append([]initialRitualSelection(nil), selections.Rituals...)
	sort.SliceStable(rituals, func(i, j int) bool { return rituals[i].Circle < rituals[j].Circle })
	usedRituals := map[string]bool{}
	usedPowers := map[string]bool{}
	for i := range event.Gains {
		gain := &event.Gains[i]
		if gain.Resolved != "" {
			continue
		}
		switch gain.Kind {
		case "ritual":
			names := []string{}
			for _, ritual := range rituals {
				if len(names) >= gain.Count {
					break
				}
				if usedRituals[ritual.ID] || ritual.Circle < 1 || ritual.Circle > gain.MaxCircle {
					continue
				}
				usedRituals[ritual.ID] = true
				names = append(names, ritual.Name)
				earned = append(earned, LevelUpGain{Kind: "automatic", Name: ritual.Name, Detail: "Ritual já escolhido na criação.", Milestone: gain.Milestone, AbilityID: ritual.ID})
			}
			if len(names) > 0 {
				gain.Count -= len(names)
				if gain.Count == 0 {
					gain.Resolved = "Escolhido na criação: " + strings.Join(names, ", ")
				}
				gain.Detail = fmt.Sprintf("Já registrados na criação: %s. Faltam %d rituais até o %dº círculo.", strings.Join(names, ", "), gain.Count, gain.MaxCircle)
			}
		case "power", "versatility":
			for _, power := range selections.Powers {
				if usedPowers[power.ID] || !creationClassPower(power) || !assistedPowerEligibleAt(power, gain.Milestone, historicalChoiceNEX(event, *gain)) {
					continue
				}
				usedPowers[power.ID] = true
				gain.Resolved = "Escolhido na criação: " + power.Name
				earned = append(earned, LevelUpGain{Kind: "automatic", Name: power.Name, Detail: "Poder já registrado na criação.", Milestone: gain.Milestone, AbilityID: power.ID})
				break
			}
		case "training":
			// A skill already at the awarded grade consumes a choice from that grade,
			// not another skill upgrade. A later Expert award is independent.
			threshold := 10
			if gain.Milestone >= 70 {
				threshold = 15
			}
			limit := max(0, gain.Count+d.Attributes.Intellect)
			names := []string{}
			for _, skill := range selections.Training {
				if len(names) >= limit {
					break
				}
				if skill.Bonus >= threshold {
					names = append(names, skill.Name)
				}
			}
			if len(names) > 0 {
				if len(names) == limit {
					gain.Resolved = "Registrado na criação: " + strings.Join(names, ", ")
				}
				gain.Count -= len(names)
				gain.Detail += fmt.Sprintf(" %d aumentos já registrados na criação: %s.", len(names), strings.Join(names, ", "))
			}
		}
	}
	for _, ritual := range rituals {
		if usedRituals[ritual.ID] {
			continue
		}
		usedRituals[ritual.ID] = true
		earned = append(earned, LevelUpGain{Kind: "reference", Name: ritual.Name, Detail: "Ritual escolhido na criação fora do ganho automático deste patamar; confirme a origem com o mestre.", AbilityID: ritual.ID})
	}
	for _, power := range selections.Powers {
		if usedPowers[power.ID] {
			continue
		}
		usedPowers[power.ID] = true
		earned = append(earned, LevelUpGain{Kind: "reference", Name: power.Name, Detail: "Poder escolhido na criação fora do ganho automático deste patamar; confirme a origem com o mestre.", AbilityID: power.ID})
	}
	if selections.TrailName != "" {
		earned = append(earned, LevelUpGain{Kind: "reference", Name: selections.TrailName, Detail: "Trilha escolhida na criação. Habilidades fixas entram nos patamares correspondentes."})
	}
	event.Gains = append(event.Gains, earned...)
	return event
}

func (r *Repository) initialProgressionSelections(ctx context.Context, ch domain.Character, ritualIDs, powerIDs []string, powerSources []supplements.Power) (initialProgressionSelections, error) {
	out := initialProgressionSelections{}
	for _, id := range ritualIDs {
		definition, err := r.homebrewRitual(ctx, id)
		if err != nil {
			return out, err
		}
		out.Rituals = append(out.Rituals, initialRitualSelection{ID: id, Name: definition.Name, Circle: definition.Circle})
	}
	powers := map[string]supplements.Power{}
	for _, p := range powerSources {
		powers[p.ID] = p
	}
	seen := map[string]bool{}
	for _, id := range powerIDs {
		if p, ok := powers[id]; ok && !seen[id] {
			out.Powers = append(out.Powers, p)
			seen[id] = true
		}
	}
	skills, err := r.Skills(ctx, ch.ID, ch.SystemID, ch.SystemData.Attributes)
	if err != nil {
		return out, err
	}
	for _, skill := range skills {
		if skill.TrainingBonus > 5 {
			out.Training = append(out.Training, initialTrainingSelection{Name: skill.Name, Bonus: skill.TrainingBonus})
		}
	}
	if ch.SystemData.TrailID != nil {
		if err := r.DB.WithContext(ctx).Table("core.archetype_definition").Select("name").Where("id=?", *ch.SystemData.TrailID).Scan(&out.TrailName).Error; err != nil {
			return out, err
		}
	}
	return out, nil
}
