package domain

import "fmt"

// Noorani Qaida curriculum for kids mode. It is generated from the alphabet
// (not stored in the database): lesson keys are stable, so progress rows keep
// pointing at the same lesson, and the whole course is covered by unit tests.

// QaidaItem is one thing the child sees and hears.
type QaidaItem struct {
	Text   string `json:"text"`            // what is shown (Arabic, voweled)
	Say    string `json:"say"`             // what text-to-speech reads when there is no recording
	Latin  string `json:"latin"`           // transliteration, for the parent
	Audio  string `json:"audio,omitempty"` // recorded audio path, when one exists
	Letter int    `json:"letter"`          // base letter 1..28 (0 for words): distractors avoid it
}

// QaidaLesson is one short session (a few minutes).
type QaidaLesson struct {
	Key        string      `json:"key"`
	Unit       string      `json:"unit"`
	Order      int         `json:"order"` // position in the whole course, from 1
	Items      []QaidaItem `json:"items"`
	Activities []string    `json:"activities"` // played in this order
}

// QaidaUnit groups lessons on one skill; finishing it earns its sticker.
type QaidaUnit struct {
	Key     string        `json:"key"`
	Sticker string        `json:"sticker"`
	Lessons []QaidaLesson `json:"lessons"`
}

// Activities the app knows how to play.
const (
	ActivityDiscover   = "discover"    // tap each card to hear it
	ActivityListenPick = "listen_pick" // hear a sound, pick the right card
	ActivityPop        = "pop"         // tap every card showing the target letter
)

type qaidaLetter struct {
	char, nameAr, latin string
	connects            bool // joins the following letter
	name                string
}

// The 28 letters in alphabetical order; index+1 is the recording number
// (static/audio/alphabet/{n}.mp3).
var qaidaLetters = []qaidaLetter{
	{"ا", "أَلِف", "'", false, "Alif"}, {"ب", "بَاء", "b", true, "Ba"}, {"ت", "تَاء", "t", true, "Ta"}, {"ث", "ثَاء", "th", true, "Tha"},
	{"ج", "جِيم", "j", true, "Jeem"}, {"ح", "حَاء", "ḥ", true, "Ḥa"}, {"خ", "خَاء", "kh", true, "Kha"}, {"د", "دَال", "d", false, "Dal"},
	{"ذ", "ذَال", "dh", false, "Dhal"}, {"ر", "رَاء", "r", false, "Ra"}, {"ز", "زَاي", "z", false, "Zay"}, {"س", "سِين", "s", true, "Seen"},
	{"ش", "شِين", "sh", true, "Sheen"}, {"ص", "صَاد", "ṣ", true, "Ṣad"}, {"ض", "ضَاد", "ḍ", true, "Ḍad"}, {"ط", "طَاء", "ṭ", true, "Ṭa"},
	{"ظ", "ظَاء", "ẓ", true, "Ẓa"}, {"ع", "عَيْن", "ʿ", true, "ʿAyn"}, {"غ", "غَيْن", "gh", true, "Ghayn"}, {"ف", "فَاء", "f", true, "Fa"},
	{"ق", "قَاف", "q", true, "Qaf"}, {"ك", "كَاف", "k", true, "Kaf"}, {"ل", "لَام", "l", true, "Lam"}, {"م", "مِيم", "m", true, "Meem"},
	{"ن", "نُون", "n", true, "Noon"}, {"ه", "هَاء", "h", true, "Ha"}, {"و", "وَاو", "w", false, "Waw"}, {"ي", "يَاء", "y", true, "Ya"},
}

const (
	fatha        = "َ"
	kasra        = "ِ"
	damma        = "ُ"
	sukun        = "ْ"
	tanweenFath  = "ً"
	tanweenKasr  = "ٍ"
	tanweenDamm  = "ٌ"
	tatweel      = "ـ"
	hamzaAbove   = "أ"
	hamzaBelow   = "إ"
	lettersCount = 28
)

// vowelBase is the letter that carries a vowel: alif carries it as a hamza.
func vowelBase(n int, below bool) string {
	if n == 1 {
		if below {
			return hamzaBelow
		}
		return hamzaAbove
	}
	return qaidaLetters[n-1].char
}

func letterItem(n int) QaidaItem {
	l := qaidaLetters[n-1]
	return QaidaItem{Text: l.char, Say: l.nameAr, Latin: l.name, Audio: fmt.Sprintf("/static/audio/alphabet/%d.mp3", n), Letter: n}
}

// letterForms: isolated, initial, medial, final. Letters that do not join the
// next one (ا د ذ ر ز و) only have isolated and final shapes.
func letterForms(n int) []QaidaItem {
	l := qaidaLetters[n-1]
	base := letterItem(n)
	shapes := []string{l.char}
	if l.connects {
		shapes = append(shapes, l.char+tatweel, tatweel+l.char+tatweel)
	}
	shapes = append(shapes, tatweel+l.char)
	items := make([]QaidaItem, 0, len(shapes))
	for _, s := range shapes {
		it := base
		it.Text = s
		items = append(items, it)
	}
	return items
}

// syllable: consonant + short vowel ("ba", "bi", "bu") or tanween ("ban"…).
func syllable(n int, mark, vowel string) QaidaItem {
	below := mark == kasra || mark == tanweenKasr
	text := vowelBase(n, below) + mark
	return QaidaItem{Text: text, Say: text, Latin: consonantLatin(n) + vowel, Letter: n}
}

// sukunPair: "ab" = alif with fatha, then the letter with sukun.
func sukunPair(n int) QaidaItem {
	text := hamzaAbove + fatha + qaidaLetters[n-1].char + sukun
	return QaidaItem{Text: text, Say: text, Latin: "a" + consonantLatin(n), Letter: n}
}

// madd: long vowels "baa", "bii", "buu".
func madd(n int) []QaidaItem {
	long := vowelBase(n, false) + fatha + "ا"
	if n == 1 {
		long = "آ" // hamza + alif is written as alif madda
	}
	return []QaidaItem{
		{Text: long, Latin: consonantLatin(n) + "aa", Letter: n},
		{Text: vowelBase(n, true) + kasra + "ي", Latin: consonantLatin(n) + "ii", Letter: n},
		{Text: vowelBase(n, false) + damma + "و", Latin: consonantLatin(n) + "uu", Letter: n},
	}
}

func consonantLatin(n int) string {
	if n == 1 {
		return ""
	}
	return qaidaLetters[n-1].latin
}

// First words: short, fully voweled three-letter verbs found in the Quran.
var qaidaWords = []QaidaItem{
	{Text: "كَتَبَ", Latin: "kataba"}, {Text: "خَلَقَ", Latin: "khalaqa"}, {Text: "جَعَلَ", Latin: "ja'ala"},
	{Text: "فَتَحَ", Latin: "fataḥa"}, {Text: "نَصَرَ", Latin: "naṣara"}, {Text: "صَدَقَ", Latin: "ṣadaqa"},
	{Text: "ذَهَبَ", Latin: "dhahaba"}, {Text: "قَرَأَ", Latin: "qara'a"}, {Text: "أَكَلَ", Latin: "akala"},
	{Text: "سَمِعَ", Latin: "sami'a"}, {Text: "عَلِمَ", Latin: "'alima"}, {Text: "حَفِظَ", Latin: "ḥafiẓa"},
}

// letterGroups splits 1..28 into consecutive groups of `size`.
func letterGroups(size int) [][]int {
	var groups [][]int
	for start := 1; start <= lettersCount; start += size {
		var g []int
		for n := start; n < start+size && n <= lettersCount; n++ {
			g = append(g, n)
		}
		groups = append(groups, g)
	}
	return groups
}

type unitSpec struct {
	key, sticker string
	groupSize    int
	activities   []string
	items        func(n int) []QaidaItem
	skipAlif     bool
}

var (
	pickActivities = []string{ActivityDiscover, ActivityListenPick}
	popActivities  = []string{ActivityDiscover, ActivityListenPick, ActivityPop}
)

func one(f func(int) QaidaItem) func(int) []QaidaItem {
	return func(n int) []QaidaItem { return []QaidaItem{f(n)} }
}

var qaidaUnits = []unitSpec{
	{"letters", "cat", 4, popActivities, one(letterItem), false},
	{"forms", "rabbit", 4, []string{ActivityDiscover, ActivityPop}, letterForms, false},
	{"fatha", "bird", 7, pickActivities, one(func(n int) QaidaItem { return syllable(n, fatha, "a") }), false},
	{"kasra", "fish", 7, pickActivities, one(func(n int) QaidaItem { return syllable(n, kasra, "i") }), false},
	{"damma", "turtle", 7, pickActivities, one(func(n int) QaidaItem { return syllable(n, damma, "u") }), false},
	{"harakat", "owl", 4, pickActivities, func(n int) []QaidaItem {
		return []QaidaItem{syllable(n, fatha, "a"), syllable(n, kasra, "i"), syllable(n, damma, "u")}
	}, false},
	{"tanween", "fox", 7, pickActivities, func(n int) []QaidaItem {
		return []QaidaItem{syllable(n, tanweenFath, "an"), syllable(n, tanweenKasr, "in"), syllable(n, tanweenDamm, "un")}
	}, false},
	{"sukun", "bear", 7, pickActivities, one(sukunPair), true},
	{"madd", "lion", 4, pickActivities, madd, false},
}

// QaidaCurriculum builds the whole course, in teaching order.
func QaidaCurriculum() []QaidaUnit {
	var units []QaidaUnit
	order := 0
	for _, spec := range qaidaUnits {
		u := QaidaUnit{Key: spec.key, Sticker: spec.sticker}
		for gi, group := range letterGroups(spec.groupSize) {
			var items []QaidaItem
			for _, n := range group {
				if spec.skipAlif && n == 1 {
					continue
				}
				for _, it := range spec.items(n) {
					if it.Say == "" {
						it.Say = it.Text
					}
					items = append(items, it)
				}
			}
			order++
			u.Lessons = append(u.Lessons, QaidaLesson{
				Key: fmt.Sprintf("%s-%d", spec.key, gi+1), Unit: spec.key, Order: order,
				Items: items, Activities: spec.activities,
			})
		}
		units = append(units, u)
	}

	words := QaidaUnit{Key: "words", Sticker: "star"}
	for i := 0; i < len(qaidaWords); i += 4 {
		var items []QaidaItem
		for _, w := range qaidaWords[i:min(i+4, len(qaidaWords))] {
			w.Say = w.Text
			items = append(items, w)
		}
		order++
		words.Lessons = append(words.Lessons, QaidaLesson{
			Key: fmt.Sprintf("words-%d", i/4+1), Unit: "words", Order: order,
			Items: items, Activities: pickActivities,
		})
	}
	return append(units, words)
}

// StarsFor rewards a finished lesson: every finished lesson earns at least one star.
func StarsFor(mistakes int) int {
	switch {
	case mistakes <= 0:
		return 3
	case mistakes <= 2:
		return 2
	default:
		return 1
	}
}
