package characters

import (
	"RPG-manager/backend/internal/domain"
	"fmt"
	"testing"
)

type growthFixture struct {
	slug          string
	rule          domain.ClassRule
	initial, gain [4]int
}

func growthFixtures(vigor, presence int) []growthFixture {
	vig, pre := "VIG", "PRE"
	return []growthFixture{
		{"combatente", domain.ClassRule{InitialPVBase: 20, PVPerNEXBase: 4, InitialPEBase: 2, PEPerNEXBase: 2, InitialSAN: 12, SANPerNEX: 3, InitialPVAttribute: &vig, PVPerNEXAttribute: &vig, InitialPEAttribute: &pre, PEPerNEXAttribute: &pre}, [4]int{20 + vigor, 2 + presence, 12, 6 + presence}, [4]int{4 + vigor, 2 + presence, 3, 3 + presence}},
		{"especialista", domain.ClassRule{InitialPVBase: 16, PVPerNEXBase: 3, InitialPEBase: 3, PEPerNEXBase: 3, InitialSAN: 16, SANPerNEX: 4, InitialPVAttribute: &vig, PVPerNEXAttribute: &vig, InitialPEAttribute: &pre, PEPerNEXAttribute: &pre}, [4]int{16 + vigor, 3 + presence, 16, 8 + presence}, [4]int{3 + vigor, 3 + presence, 4, 4 + presence}},
		{"ocultista", domain.ClassRule{InitialPVBase: 12, PVPerNEXBase: 2, InitialPEBase: 4, PEPerNEXBase: 4, InitialSAN: 20, SANPerNEX: 5, InitialPVAttribute: &vig, PVPerNEXAttribute: &vig, InitialPEAttribute: &pre, PEPerNEXAttribute: &pre}, [4]int{12 + vigor, 4 + presence, 20, 10 + presence}, [4]int{2 + vigor, 4 + presence, 5, 5 + presence}},
	}
}

var resourceNames = [4]string{"PV", "PE", "SAN", "PD"}

func resourceValues(r *domain.Resources) [4]*domain.Resource {
	return [4]*domain.Resource{&r.Health, &r.Effort, &r.Sanity, r.Determination}
}

func isActiveResource(i int, pd bool) bool {
	return i == 0 || (pd && i == 3) || (!pd && (i == 1 || i == 2))
}

func copyProgressionData(d domain.OrdemData) domain.OrdemData {
	if d.Resources.Determination != nil {
		pd := *d.Resources.Determination
		d.Resources.Determination = &pd
	}
	return d
}

func checkProgressionResources(t *testing.T, d domain.OrdemData, fixture growthFixture, stage int, pd bool, spent, adjustment, temporary [4]int) {
	t.Helper()
	for i, r := range resourceValues(&d.Resources) {
		if !isActiveResource(i, pd) {
			if i == 3 {
				if r != nil {
					t.Fatalf("PD inactive: %+v", r)
				}
			} else if r == nil || *r != (domain.Resource{}) {
				t.Fatalf("%s inactive: %+v", resourceNames[i], r)
			}
			continue
		}
		base := fixture.initial[i] + stage*fixture.gain[i]
		want := domain.Resource{BaseMaximum: base, Maximum: base + adjustment[i], Current: base + adjustment[i] - spent[i], MaxAdjustment: adjustment[i], Temporary: temporary[i]}
		if r == nil || *r != want {
			t.Fatalf("%s: got %+v want %+v", resourceNames[i], r, want)
		}
	}
}

func advanceForTest(d *domain.OrdemData, mode string, stage int) {
	if mode == "level-nex" {
		level := stage + 1
		d.Level = &level
		return
	}
	d.NEX = (stage + 1) * 5
	if stage == 19 {
		d.NEX = 99
	}
}

func TestProgressionResourcesEveryAdvance(t *testing.T) {
	for _, attributes := range []domain.Attributes{{}, {Vigor: 1, Presence: 3}, {Vigor: 5, Presence: 5}} {
		for _, fixture := range growthFixtures(attributes.Vigor, attributes.Presence) {
			for _, mode := range []string{"nex", "level-nex"} {
				for _, pd := range []bool{false, true} {
					for state := 0; state < 3; state++ {
						t.Run(fmt.Sprintf("%s/%s/PD=%t/VIG=%d/PRE=%d/state=%d", fixture.slug, mode, pd, attributes.Vigor, attributes.Presence, state), func(t *testing.T) {
							d := domain.OrdemData{Kind: "ordem-paranormal", Attributes: attributes, ProgressionMode: mode}
							advanceForTest(&d, mode, 0)
							if pd {
								d.Resources.Determination = &domain.Resource{}
							}
							adjustment, temporary := [4]int{3, 2, 1, 4}, [4]int{0, 2, 3, 4}
							for i, r := range resourceValues(&d.Resources) {
								if isActiveResource(i, pd) {
									r.MaxAdjustment, r.Temporary = adjustment[i], temporary[i]
								}
							}
							if err := applyProgressionResources(&d, nil, fixture.rule, survivorRule{}, fixture.slug, pd); err != nil {
								t.Fatal(err)
							}
							checkProgressionResources(t, d, fixture, 0, pd, [4]int{}, adjustment, temporary)
							for stage := 1; stage <= 19; stage++ {
								t.Run(fmt.Sprintf("advance_%02d", stage), func(t *testing.T) {
									previous := domain.Character{SystemData: copyProgressionData(d)}
									spent := [4]int{}
									for i, r := range resourceValues(&d.Resources) {
										if !isActiveResource(i, pd) {
											continue
										}
										switch state {
										case 0:
											r.Current = 0
										case 1:
											r.Current = r.Maximum
										case 2:
											r.Current = r.Maximum - 1
										}
										spent[i] = r.Maximum - r.Current
									}
									advanceForTest(&d, mode, stage)
									if err := applyProgressionResources(&d, &previous, fixture.rule, survivorRule{}, fixture.slug, pd); err != nil {
										t.Fatal(err)
									}
									checkProgressionResources(t, d, fixture, stage, pd, spent, adjustment, temporary)
									previous.SystemData = copyProgressionData(d)
									if err := applyProgressionResources(&d, &previous, fixture.rule, survivorRule{}, fixture.slug, pd); err != nil {
										t.Fatal(err)
									}
									checkProgressionResources(t, d, fixture, stage, pd, spent, adjustment, temporary)
								})
							}
						})
					}
				}
			}
		}
	}
}

func TestSeparatedNEXNeverIncreasesResources(t *testing.T) {
	for _, fixture := range growthFixtures(2, 3) {
		for _, pd := range []bool{false, true} {
			t.Run(fmt.Sprintf("%s/PD=%t", fixture.slug, pd), func(t *testing.T) {
				for level := 1; level <= 20; level++ {
					d := domain.OrdemData{Kind: "ordem-paranormal", Attributes: domain.Attributes{Vigor: 2, Presence: 3}, ProgressionMode: "level-nex", Level: &level}
					if err := applyProgressionResources(&d, nil, fixture.rule, survivorRule{}, fixture.slug, pd); err != nil {
						t.Fatal(err)
					}
					for _, r := range resourceValues(&d.Resources) {
						if r != nil && r.Current > 0 {
							r.Current--
						}
					}
					previous := domain.Character{SystemData: copyProgressionData(d)}
					for nex := 0; nex <= 99; nex++ {
						d.NEX = nex
						if err := applyProgressionResources(&d, &previous, fixture.rule, survivorRule{}, fixture.slug, pd); err != nil {
							t.Fatal(err)
						}
						for i, got := range resourceValues(&d.Resources) {
							want := resourceValues(&previous.SystemData.Resources)[i]
							if (got == nil) != (want == nil) || got != nil && *got != *want {
								t.Fatalf("level %d NEX %d %s: got %+v want %+v", level, nex, resourceNames[i], got, want)
							}
						}
						previous.SystemData = copyProgressionData(d)
					}
				}
			})
		}
	}
}

func TestProgressionResourcesInvalidStages(t *testing.T) {
	for _, d := range []domain.OrdemData{
		{ProgressionMode: "nex", NEX: 0}, {ProgressionMode: "nex", NEX: 6}, {ProgressionMode: "nex", NEX: 100},
		{ProgressionMode: "level-nex", Level: nil}, {ProgressionMode: "level-nex", Level: progressionInt(0)},
		{ProgressionMode: "level-nex", Level: progressionInt(21)}, {ProgressionMode: "level-nex", Level: progressionInt(1), NEX: 100},
	} {
		if err := applyProgressionResources(&d, nil, growthFixtures(0, 0)[0].rule, survivorRule{}, "combatente", false); err == nil {
			t.Fatalf("invalid progression accepted: %+v", d)
		}
	}
}
func progressionInt(value int) *int { return &value }

func TestProgressionResourcesJumpPreservesDeficit(t *testing.T) {
	for _, fixture := range growthFixtures(2, 3) {
		for _, mode := range []string{"nex", "level-nex"} {
			for _, pd := range []bool{false, true} {
				t.Run(fmt.Sprintf("%s/%s/PD=%t", fixture.slug, mode, pd), func(t *testing.T) {
					d := domain.OrdemData{Attributes: domain.Attributes{Vigor: 2, Presence: 3}, ProgressionMode: mode}
					advanceForTest(&d, mode, 0)
					if err := applyProgressionResources(&d, nil, fixture.rule, survivorRule{}, fixture.slug, pd); err != nil {
						t.Fatal(err)
					}
					spent, adjustments, temporary := [4]int{}, [4]int{-1, -1, -1, -1}, [4]int{}
					// Store a permanent penalty and partially spend the active resources.
					previous := domain.Character{SystemData: copyProgressionData(d)}
					for i, r := range resourceValues(&d.Resources) {
						if isActiveResource(i, pd) {
							r.MaxAdjustment = adjustments[i]
							r.Current -= 2
						}
					}
					if err := applyProgressionResources(&d, &previous, fixture.rule, survivorRule{}, fixture.slug, pd); err != nil {
						t.Fatal(err)
					}
					previous.SystemData = copyProgressionData(d)
					for i, r := range resourceValues(&d.Resources) {
						if isActiveResource(i, pd) {
							spent[i] = r.Maximum - r.Current
						}
					}
					advanceForTest(&d, mode, 19)
					if err := applyProgressionResources(&d, &previous, fixture.rule, survivorRule{}, fixture.slug, pd); err != nil {
						t.Fatal(err)
					}
					checkProgressionResources(t, d, fixture, 19, pd, spent, adjustments, temporary)
				})
			}
		}
	}
}

func TestSurvivorAtZeroNEXProgressesByStage(t *testing.T) {
	for _, pd := range []bool{false, true} {
		t.Run(fmt.Sprintf("PD=%t", pd), func(t *testing.T) {
			// Deliberately fictitious, explicit in-memory survivor rule.
			rule := survivorRule{InitialPV: 8, InitialPE: 2, InitialSAN: 8, PVPerStage: 2, PEPerStage: 1, SANPerStage: 2}
			fixture := growthFixture{initial: [4]int{9, 5, 8, 7}, gain: [4]int{3, 1, 2, 2}}
			d := domain.OrdemData{ProgressionMode: "survivor", SurvivorStage: progressionInt(1), Attributes: domain.Attributes{Vigor: 1, Presence: 3}}
			if err := applyProgressionResources(&d, nil, domain.ClassRule{}, rule, "", pd); err != nil {
				t.Fatal(err)
			}
			for stage := 1; stage <= 5; stage++ {
				if stage > 1 {
					previous := domain.Character{SystemData: copyProgressionData(d)}
					d.SurvivorStage = progressionInt(stage)
					if err := applyProgressionResources(&d, &previous, domain.ClassRule{}, rule, "", pd); err != nil {
						t.Fatal(err)
					}
				}
				checkProgressionResources(t, d, fixture, stage-1, pd, [4]int{}, [4]int{}, [4]int{})
			}
		})
	}
}

func TestPatentProgressionResources(t *testing.T) {
	ranks := []string{"recruta", "operador", "agente-especial", "oficial-de-operacoes", "agente-de-elite"}
	for index, fixture := range growthFixtures(1, 3) {
		t.Run(fixture.slug, func(t *testing.T) {
			fixture.initial[3] = []int{11, 15, 19}[index]
			fixture.gain[0] = []int{11, 9, 7}[index]
			fixture.gain[3] = []int{7, 9, 11}[index]
			d := domain.OrdemData{ProgressionMode: "patent", Patent: &ranks[0], Attributes: domain.Attributes{Vigor: 1, Presence: 3}}
			if err := applyProgressionResources(&d, nil, fixture.rule, survivorRule{}, fixture.slug, true); err != nil {
				t.Fatal(err)
			}
			for stage := 0; stage < len(ranks); stage++ {
				if stage > 0 {
					previous := domain.Character{SystemData: copyProgressionData(d)}
					d.Patent = &ranks[stage]
					if err := applyProgressionResources(&d, &previous, fixture.rule, survivorRule{}, fixture.slug, true); err != nil {
						t.Fatal(err)
					}
				}
				checkProgressionResources(t, d, fixture, stage, true, [4]int{}, [4]int{}, [4]int{})
			}
		})
	}
}

func TestProgressionAdvancedOnModeMigration(t *testing.T) {
	for _, test := range []struct {
		previousNEX, level int
		advanced           bool
	}{{5, 1, false}, {5, 2, true}, {95, 19, false}, {95, 20, true}, {99, 20, false}} {
		old := domain.Character{SystemData: domain.OrdemData{ProgressionMode: "nex", NEX: test.previousNEX}}
		next := domain.OrdemData{ProgressionMode: "level-nex", Level: progressionInt(test.level)}
		if got := progressionAdvanced(&old, &next); got != test.advanced {
			t.Fatalf("NEX %d level %d: %t", test.previousNEX, test.level, got)
		}
	}
}
