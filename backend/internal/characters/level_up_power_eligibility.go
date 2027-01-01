package characters

import (
	"regexp"
	"strconv"
	"strings"

	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/supplements"
)

// In traditional progression the milestone is the character's NEX when this
// award was earned. In separated progression the event stores the independent
// exposure at that instant, including when several level choices are pending.
func historicalChoiceNEX(event LevelUpEvent, gain LevelUpGain) int {
	if event.ToLevel != nil {
		return event.ToNEX
	}
	return min(event.ToNEX, gain.Milestone)
}

func historicalChoiceData(event LevelUpEvent, gain LevelUpGain, current domain.OrdemData) domain.OrdemData {
	current.NEX = historicalChoiceNEX(event, gain)
	current.ProgressionMode = "nex"
	current.Level = nil
	if event.ToLevel != nil {
		current.ProgressionMode = "level-nex"
		level := min(*event.ToLevel, (gain.Milestone+4)/5)
		current.Level = &level
	}
	return current
}

var explicitNEXThreshold = regexp.MustCompile(`(?i)\bnex[[:space:]]*([0-9]{1,3})[[:space:]]*%`)
var alternativePrerequisite = regexp.MustCompile(`(?i)\bou\b`)

// Only recognize explicit numerical NEX requirements from the catalog. Textual
// alternatives and prerequisites that need a player/GM's interpretation remain
// manual; never infer a number from the descriptive effect text.
func explicitNEXMinimum(text string) int {
	minimum := 0
	for _, clause := range strings.FieldsFunc(text, func(r rune) bool { return r == ',' || r == ';' }) {
		if alternativePrerequisite.MatchString(clause) {
			continue
		}
		for _, match := range explicitNEXThreshold.FindAllStringSubmatch(clause, -1) {
			value, err := strconv.Atoi(match[1])
			if err != nil || value > 100 {
				continue
			}
			minimum = max(minimum, value)
		}
	}
	return minimum
}

func assistedPowerEligibleAt(power supplements.Power, milestone, actualNEX int) bool {
	if power.RequiredProgression != nil && *power.RequiredProgression > float64(milestone) {
		return false
	}
	return power.PrerequisiteText == nil || actualNEX >= explicitNEXMinimum(*power.PrerequisiteText)
}
