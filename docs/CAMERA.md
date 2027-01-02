# Camera moves

Agave has 20 camera moves. Every move adds its words to the prompt. Video models follow those words some of the
time; Kling 3.0 image to video, the default, often does not (in our tests Dolly in left the camera still twice).

So on models that take an end picture (models.toml `end_frame`: Kling 3.0 image to video, and Kling 4.0, whose moves have not been
checked on a paid clip yet), some moves are
**keyframed**: Agave sends the start picture and a picture of where the move ends, and the model animates between
them, so the move should happen even when the words are ignored.

| Move | How the end picture is made | Extra cost |
|---|---|---|
| Dolly in | The middle 65% of the start picture, scaled back to its size | none (local) |
| Crash zoom | The middle 40% | none (local) |
| Dolly out | Nano Banana Edit: the same moment from a camera moved far back | that model's list price |
| Orbit left, Orbit right | Seedream 4 Edit: the same moment from a camera orbited about 35 degrees | that model's list price |

The studio says which kind a move is under the Camera chip, and the price before Generate includes the edit.
Every other move is sent as words only, and the studio says so.

Four of the five keyframed moves were checked on one paid clip each (Kling 3.0 Pro image to video, audio off,
2026-10-19). One clip is a first check, not a guarantee:

| Move | Clip | What happened |
|---|---|---|
| Dolly in | 5 s, a dancer | a clear push in (two clips with words alone had stood still) |
| Crash zoom | 3 s, a lighthouse in a storm | a strong push in over the whole clip, more a fast dolly than a snap zoom |
| Dolly out | 3 s, a courier on a bike in an alley | a clear, smooth pull back; the rider stays whole |
| Orbit left | 3 s, a dancer in an empty hall | a real arc around her, about 15 degrees, smaller than the edit's 35 |

Orbit right uses the same edit as Orbit left with the direction swapped and has not had its own clip.

How the models were picked (viewpoint tests on one still, 2026-10-19): Nano Banana Edit moved the camera back
cleanly but turned the subject instead of orbiting; Seedream 4 Edit made a real orbit. Neither raised the camera
for a crane shot, so Crane up and Crane down stay words.

Both pictures come from one upright decode of the start picture and leave at exactly its size (a crop, or the edit
scaled to cover the same frame), so they match in size and orientation. Only a real PNG, JPEG or WebP is decoded.
A view move's edit runs on the same fal key as the video. If the edit or the video then fails, the job fails, and
fal still charges for an edit that was made. Push through stays words: its words ask for a move into the next space,
which a crop of the same picture cannot show.

## Plain words against a written shot

2027-01-01, 25 plain ideas on fal, each made twice with one take and no redo: once from the plain words on Seedream 4,
Nano Banana Edit or Kling 3.0 Pro, once from a prompt the language model wrote. One person judged them blind, sides
shuffled. The plain words won 12, the written prompt 10, one pair was the same and two were bad on both sides. That is no
difference, so Agave keeps your words, and a rewrite is a choice that is off.

- Round 1, 12 pairs: 7 to 5 for the plain words. The writer moved to a cheaper model three times (FLUX schnell, Hailuo 02,
  Kling 2.5 Turbo) and lost all three. It now takes a cheaper model only when asked for something cheap, quick or a draft.
  On the same model it won 5 and lost 4. The four it lost had details added to the subject, an action made smaller, or
  new weather that was not allowed to touch the person. Why they lost is our reading; the judge gave no reasons.
- Round 2, 13 new ideas with those rules changed: 5 to 5, one the same, two bad on both sides. All of these were
  pictures, so the changes for clips have not been tested.

## Older models against newer ones

2027-01-01, 11 new ideas on fal, the same plain words on both sides, one take each, no redo, judged blind by one person.
The newer models won 7 and the older ones 4, but it depends on the job:

| Job | Older | Newer | Won by | Cost, older and newer |
|---|---|---|---|---|
| Picture from words (4) | Seedream 4 | Seedream 5.5 at 2K | older, 3 to 1 | $0.03 and $0.0525 |
| Edit of a picture (4) | Nano Banana Edit | Nano Banana 3 Edit at 2K | newer, 4 to 0 | $0.04 and about $0.07 |
| Clip from a picture, 4 s (3) | Kling 3.0 Pro, silent | Kling 4.0 at 1080p | newer, 2 to 1 | $0.45 and $0.94 |

Kling 4.0 won a woman turning and walking away and a cartoon animal jumping; Kling 3.0 Pro won a sword fight. So Set up
the shot takes Nano Banana 3 for most edits, Seedream 4 for pictures, Kling 4.0 when one character acts, and Kling 3.0 Pro
for fights, camera moves, silent clips and places. Three clips is few: a first answer, not a law. The judge gave no
reasons. Not run: Seedance 2.6, Seedream 5.5 Edit, and Nano Banana 3 and Kling 4.0 from words alone.
