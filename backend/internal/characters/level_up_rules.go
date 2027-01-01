package characters

import (
	"RPG-manager/backend/internal/domain"
	"fmt"
)

type LevelUpGain struct {
	Kind      string `json:"kind"`
	Name      string `json:"name"`
	Detail    string `json:"detail"`
	Milestone int    `json:"milestone"`
	AbilityID string `json:"abilityId,omitempty"`
	Resolved  string `json:"resolved,omitempty"`
	Count     int    `json:"count,omitempty"`
	MaxCircle int    `json:"maxCircle,omitempty"`
}

func nextAssistedProgression(d domain.OrdemData, kind string) (domain.OrdemData, error) {
	if d.ProgressionMode != "nex" && d.ProgressionMode != "level-nex" {
		return d, ErrInvalid
	}
	if kind == "level" {
		if d.ProgressionMode != "level-nex" || d.Level == nil || *d.Level < 1 || *d.Level >= 20 {
			return d, ErrInvalid
		}
		next := *d.Level + 1
		d.Level = &next
		return d, nil
	}
	if kind != "nex" || d.NEX >= 99 || d.NEX < 0 {
		return d, ErrInvalid
	}
	if d.ProgressionMode == "nex" && (d.NEX < 5 || d.NEX%5 != 0) {
		return d, ErrInvalid
	}
	d.NEX = min(99, (d.NEX/5+1)*5)
	return d, nil
}

func equivalentNEX(d domain.OrdemData) int {
	if d.ProgressionMode == "level-nex" && d.Level != nil {
		return min(99, *d.Level*5)
	}
	return d.NEX
}

func sameProgression(a, b domain.OrdemData) bool {
	if a.ProgressionMode != b.ProgressionMode || a.NEX != b.NEX {
		return false
	}
	if (a.Level == nil) != (b.Level == nil) || a.Level != nil && *a.Level != *b.Level {
		return false
	}
	if (a.Patent == nil) != (b.Patent == nil) || a.Patent != nil && *a.Patent != *b.Patent {
		return false
	}
	if (a.SurvivorStage == nil) != (b.SurvivorStage == nil) || a.SurvivorStage != nil && *a.SurvivorStage != *b.SurvivorStage {
		return false
	}
	return true
}

// The base schedule is shared by the three agent classes; choices are
// described separately from automatic, catalog-backed abilities.
func milestoneChoices(slug string, d domain.OrdemData, from, to int, restrictedRituals bool) []LevelUpGain {
	out := []LevelUpGain{}
	for _, step := range []int{5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 99} {
		if step <= from || step > to {
			continue
		}
		add := func(kind, name, detail string) {
			out = append(out, LevelUpGain{Kind: kind, Name: name, Detail: detail, Milestone: step})
		}
		if step == 10 && d.TrailID == nil {
			add("trail", "Escolha de trilha", "Escolha uma trilha da sua classe no aviso de evolução. As habilidades fixas daquela trilha entram automaticamente após a escolha.")
		}
		if (step == 40 || step == 65 || step == 99) && d.TrailID == nil {
			add("reference", "Habilidade de trilha", "A habilidade fixa deste patamar será adicionada quando a trilha for escolhida.")
		}
		if step >= 15 && step <= 90 && step%15 == 0 {
			add("power", "Poder de classe", "Na aba Ações / Poderes, escolha um poder de classe disponível cujos pré-requisitos você cumpre.")
		}
		if step == 20 || step == 50 || step == 80 || step == 95 {
			add("attribute", "Aumento de atributo", "Aumente um atributo à sua escolha em +1, até o máximo de 5. Os recursos derivados serão recalculados.")
		}
		if step == 35 || step == 70 {
			base := map[string]int{"combatente": 2, "especialista": 5, "ocultista": 3}[slug]
			add("training", "Grau de treinamento", fmt.Sprintf("Aumente em um grau até %d perícias elegíveis (%d + Intelecto), conforme o patamar e os atributos após as escolhas anteriores.", base+d.Attributes.Intellect, base))
			out[len(out)-1].Count = base
		}
		if step == 50 {
			add("versatility", "Versatilidade", "Escolha um poder de classe ou a habilidade inicial de outra trilha da sua classe. Consulte o mestre para a segunda opção.")
		}
		if slug == "ocultista" {
			if restrictedRituals && step != 5 {
				add("reference", "Aprendizado de rituais", "A campanha utiliza regras opcionais de estudo: confira se há ganho neste patamar com o mestre antes de adicionar um ritual.")
			} else if step == 5 {
				add("ritual", "Rituais iniciais", "Escolha três rituais de 1º círculo, descontando os que já selecionou na criação.")
				out[len(out)-1].Count = 3
				out[len(out)-1].MaxCircle = 1
			} else {
				add("ritual", "Novo ritual", "Escolha um ritual de um círculo que você já pode conjurar.")
				out[len(out)-1].Count = 1
				out[len(out)-1].MaxCircle = ritualCircleForMilestone(step)
			}
		}
	}
	return out
}

func resourceChanges(before, after domain.OrdemData) []LevelUpGain {
	out := []LevelUpGain{}
	add := func(name string, old, next *domain.Resource) {
		if next == nil {
			return
		}
		if old == nil {
			old = &domain.Resource{}
		}
		if old.Maximum != next.Maximum || old.Current != next.Current {
			out = append(out, LevelUpGain{Kind: "resource", Name: name, Detail: fmt.Sprintf("%d/%d → %d/%d", old.Current, old.Maximum, next.Current, next.Maximum)})
		}
	}
	add("PV", &before.Resources.Health, &after.Resources.Health)
	add("PE", &before.Resources.Effort, &after.Resources.Effort)
	add("SAN", &before.Resources.Sanity, &after.Resources.Sanity)
	add("PD", before.Resources.Determination, after.Resources.Determination)
	if before.PELimit != after.PELimit {
		out = append(out, LevelUpGain{Kind: "resource", Name: "Limite por turno", Detail: fmt.Sprintf("%d → %d", before.PELimit, after.PELimit)})
	}
	return out
}

func requiresLevelUpChoice(kind string) bool {
	switch kind {
	case "trail", "power", "attribute", "training", "versatility", "ritual":
		return true
	}
	return false
}
func pendingLevelUpChoices(event LevelUpEvent) bool {
	for _, g := range event.Gains {
		if requiresLevelUpChoice(g.Kind) && g.Resolved == "" {
			return true
		}
	}
	return false
}

func ritualCircleForMilestone(nex int) int {
	switch {
	case nex >= 85:
		return 4
	case nex >= 55:
		return 3
	case nex >= 25:
		return 2
	default:
		return 1
	}
}
func eligibleTrainingBonus(bonus, milestone int) bool {
	return bonus == 5 || milestone >= 70 && bonus == 10
}
