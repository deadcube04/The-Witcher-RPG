package domain

type Resistances struct {
	Damage      int `json:"damage"`
	Ballistic   int `json:"ballistic"`
	Slashing    int `json:"slashing"`
	Impact      int `json:"impact"`
	Piercing    int `json:"piercing"`
	Fire        int `json:"fire"`
	Cold        int `json:"cold"`
	Electricity int `json:"electricity"`
	Chemical    int `json:"chemical"`
	Mental      int `json:"mental"`
	Blood       int `json:"blood"`
	Death       int `json:"death"`
	Knowledge   int `json:"knowledge"`
	Energy      int `json:"energy"`
	Fear        int `json:"fear"`
}

func (r Resistances) Valid() bool {
	for _, value := range []int{r.Damage, r.Ballistic, r.Slashing, r.Impact, r.Piercing, r.Fire, r.Cold, r.Electricity, r.Chemical, r.Mental, r.Blood, r.Death, r.Knowledge, r.Energy, r.Fear} {
		if value < 0 || value > 999 {
			return false
		}
	}
	return true
}
