package combat

import "testing"

func TestDamageMultipliesFixedBonus(t *testing.T) {
	for _, tt := range []struct {
		name           string
		natural, bonus int
		defense        Defense
		outcome        string
		want           int
	}{
		{"normal", 10, 3, Defense{}, "full", 13},
		{"critical", 20, 3, Defense{}, "full", 39},
		{"vulnerable", 10, 3, Defense{Vulnerable: true}, "full", 26},
		{"critical and vulnerable", 20, 3, Defense{Vulnerable: true}, "full", 78},
		{"resistance and reduction", 20, 3, Defense{Vulnerable: true, Resistant: true, Reduction: 5}, "full", 34},
		{"half outcome", 20, 3, Defense{Vulnerable: true}, "half", 39},
		{"immune", 20, 3, Defense{Vulnerable: true, Immune: true}, "full", 0},
		{"negative bonus", 20, -3, Defense{}, "full", 21},
		{"clamp negative", 20, -12, Defense{}, "full", 0},
	} {
		t.Run(tt.name, func(t *testing.T) {
			actor := &Participant{ID: "actor", Name: "Actor", Life: Life{Status: "alive"}}
			target := &Participant{ID: "target", Name: "Target", Life: Life{Status: "alive"}, Resources: map[string]Bar{"PV": {Current: 100, Maximum: 100}}}
			scene := &Scene{Participants: []*Participant{actor, target}}
			event := &Event{Action: &Action{AuthorID: actor.ID, Name: "Attack", Type: "attack", Outcome: "hit", Threshold: 19, Multiplier: 3, DiceCount: 1, Rolls: []int{tt.natural}, Natural: tt.natural, Parts: []Part{{Type: "impacto", Dice: []int{10}, Bonus: tt.bonus}}, Targets: []Target{{ID: target.ID, Outcome: tt.outcome, Defenses: []Defense{tt.defense}}}}}
			if err := applyAction(scene, event); err != nil {
				t.Fatal(err)
			}
			if len(event.Results) != 1 || event.Results[0].Damage != tt.want || target.Resources["PV"].Current != 100-tt.want {
				t.Fatalf("damage = %+v, want %d", event.Results, tt.want)
			}
		})
	}
}
