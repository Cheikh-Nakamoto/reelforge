---
name: studio
description: Edit a face-cam rush into a finished video with the local `studio` MCP server (cut silences, fillers and failed takes, animated captions, words behind the speaker, keyword-triggered motion graphics, sound design, 16:9 and 9:16 exports, contact-sheet QA). Use when the user asks to edit, cut, caption or "monter" a talking-head video, a rush or a reel, or names a studio style (cinematic, tech-explainer, reel-dynamique, pixel-arcade).
---

# studio

`studio` turns a talking-head rush into an edited video. Every computation is local (FFmpeg, Parakeet or
whisper.cpp, U²-Net matting, HyperFrames rendering). **You are the editor**: the tools propose, you review the
proposals like a human editor would, correct them, then apply. Two review gates are mandatory: the cut plan and
the QA contact sheets.

Tools come from the `studio` MCP server (`.mcp.json` at the repo root, or
`claude mcp add studio -- node <repo>/dist/mcp.js`). The same pipeline exists as a CLI, `node dist/cli.js`,
for scripts and debugging.

## Dashboard

At the start of a session, call `studio_dashboard` and give the user its URL: they can follow each step, see the
render on a timeline and read the journal of your tool calls (every call you make is recorded with its arguments, so
keep arguments meaningful).

## Recipes and the questionnaire

A recipe is a validated way of editing a kind of video: an editing brief (follow it), a style with overrides,
formats and, for several rushes, the expected structure. They live in `recipes/*.yaml`; each is also an MCP prompt
the user can select (`/mcp__studio__demo-produit`, `/mcp__studio__questionnaire`…).

- The user names a kind of video or a recipe → `studio_create_project { source, recipe }` and follow the returned
  `brief`.
- The user does not know → `studio_questionnaire`, ask all questions in one go (multiple choice), show the outcome
  with `studio_recipe_preview { answers }`, then `studio_create_project { source, answers }`.
- The user validates a montage ("c'est bon", "garde ce style") → offer to save it: `studio_recipe_save { project,
  name, prompt }`, with a brief written from what they liked and what they asked you to change.
- The user shows a video to imitate ("monte comme ça", a reel they like) → `studio_reference { file }`: it returns
  the measured energy (cuts/s, flashes, punches, shakes, whips, zoom ladders, strobes), the overrides that
  reproduce it, the reasons, and one frame per shot. Look at the frames to pick the caption look (bold, pill,
  editorial, minimal) yourself, then `studio_create_project { source, style, like: file }` (or `like` in an
  assembly spec). `saveRecipe { name, style }` keeps it as a recipe. Tell the user what was measured, in a sentence.

## The loop

1. **Pick a style.** Skip when a recipe or answers were given. `studio_list_styles`. If the user did not name one, propose one in a sentence from the
   content (calm storytelling → `cinematic`; a tutorial or product explanation → `tech-explainer`; a short,
   punchy social clip → `reel-dynamique`; retro or video-game look → `pixel-arcade`) and continue unless they object.
2. **Create.** `studio_create_project { source, style }` starts a background job (ingest + transcription +
   first cut plan). Poll `studio_status { project }` every ~20 s until the job is `done`.
   - Default ASR is `hybrid` (whisper's words, Parakeet's word times). Brand names and URLs are often misheard
     ("khemrafa.clic" for xewxew.click): look at the footage and fix them in the beats captions.
3. **Review the cut.** `studio_cut_review { project, words: true }`. Read the struck-through words and the kept
   text as an editor:
   - the **last** complete take of a repeated sentence is kept; check the restart was detected;
   - fillers the ASR heard as words ("Hut.", "Heu", "Bah" mid-sentence) → `remove: [ids]`;
   - a sentence wrongly flagged as a retake, or a meaningful pause → `restore: [ids]`;
   - names and numbers: the transcript feeds the captions, note misspellings for the beats step.
   Edits accumulate; call `studio_cut_review` again to see the result. Summarise the plan to the user in two
   lines (duration before → after, what was removed) unless they asked for no stops.
4. **Apply.** `studio_cut_apply { project }`.
5. **Plan the motion design.** `studio_beats { project, action: "propose" }` (background job: it mattes each
   behind-word candidate at full frame rate, ~2.5 s of CPU per frame, and swaps unstable ones). Then
   `studio_beats { action: "show" }` and review:
   - behind-words are the *embed* (`captions-overlay`), the scarce peak: 1–3 words that carry the message (a
     number, the key noun, the payoff), one per sentence at most, never two on screen together, a beat apart. Not a
     filler verb. The captions are the *rail*: every kept word, verbatim, the key word as its inline punch. Each
     behind-word also turns the set in 2.5D (the *orbit*: the filled plate of the set behind the cutout, ≤ ±1,5°, 80 px
     deep, opposite ways word after word). Set `orbit` on a `behind` entry of `beats.json` to change one word's
     angle (degrees, signed, ±6 at most) or `0` to cut it, in particular when the speaker holds an object (a phone)
     that the matte put in the set: it would slide against the hand. A shake, zoom punch, whip, ladder, colour pop,
     RGB split or glitch inside the word's window cancels its orbit (the summary and the notes say so);
   - counter labels read naturally ("euros par mois"), callouts and badges sit on the right words;
   - contextual graphics: `hook` (opening title: two words that say what the video is about; rewrite `items` if the
     pick is weak), `url` (typed address bar), `question`, `compare` (A vs B), `definition`, `cta` (last third).
     Drop any that misreads the sentence;
   - `chart` (several spoken figures of one unit: `form` line, bar or share, `unit`, `points`): check every label and
     value against the transcript, a misheard figure is a false fact on screen. Wrong pairing you cannot settle from the
     words: delete the chart. Never add a point that is not spoken. `title` is optional: a few words that say what is
     measured;
   - caption key words (`emphasis`, index in the group) and `emoji`: one per group at most, never on a sad or
     serious sentence. Groups are 2–3 words: keep them short, merge only a word left alone that reads wrong.
     The look comes from the style (`captions.look`: bold, pill, editorial, minimal; `captions.animation`: pop,
     slam, rise, karaoke) and can be changed per project in its style overrides;
   - caption text: a brand, a URL or a name misheard everywhere ("khemrafa.clic" for xewxew.click) is fixed once
     with `studio_fix_words { project, replace }` on the transcript, then `studio_beats propose`; a one-off typo
     can be fixed in the beats (each word's `text`), never the timing;
   - `fx` (shake, zoomPunch, flash, whip, strobe, ladder, glitch, rgbSplit, lightLeak, colorPop, pixelHit, pixelWipe): each has a
     `reason`. Keep them on moments that deserve them; delete one that lands on a calm or sad sentence, or on a cut
     between two sentences of the same thought. Fewer is better: the style already caps the density. A glitch suits
     tech words (bug, erreur, hack), a strobe a shout ("attention"), a ladder the opening of a long take; two
     effects that drive the same layer (camera: shake/zoomPunch/whip/ladder; overlay: flash/strobe) must not
     overlap. No whip or ladder on a behind-word, and no frame reduction over one: the rush would move under a
     word placed on it, so compose plays such a whip as its flash only, drops such a ladder, drops the word from a
     reduced frame, and the summary flags each one (`⚠`). Add a matching `sfx` cue when you add an effect (glitch → glitch, strobe → hit, ladder → a click per
     step); a cue is where the sound lands (a whoosh's peak, any other sound's attack);
   - timing follows `motion-doctrine`: an effect and its sound land on the frame of their cause (the word's start,
     the cut), not a few frames later; keep 0.3–0.75 s of stillness before a payoff (a behind-word, a stage scene,
     a counter's last value), so move or delete an effect that fills it; a graphic leaves once its job is done
     (shorten its `end` when it only sits there);
   - `camera` (the 3D **rig**: `orbit`, `crane`, `dolly`, `truck`, each with `at`, `duration`, `target`, `reason`): a
     move of a perspective wrapper around one scene (`sc<i>`), graphic (`mg<i>`) or phone (`dv<i>`), numbered by
     position in its list. Default: an orbit on a typography scene, a dolly forward on a phone and on a hook,
     comparison, definition or question; at most 3 per video, rig included in the budget of 3D effects. Keep the
     ones that land on a peak, delete one on a calm sentence. One move per target, inside its calm part (a scene:
     0.5 s after its start to 0.25 s before its end; a phone: 0.8 s and 0.45 s; a graphic: 0.5 s and 0.4 s):
     compose drops the others and writes why in the notes. A phone with a move gives up its own slow turn. Never
     aimed at the rush, which keeps `.cam`, `.push`, `.shake` and `.drift`. `crane` is the reserved upward vector,
     `truck` and `orbit` follow the film's current (left), `dolly` is a push (Z forward);
   - `scenes[].transition` (`portal`, `cube`, `flip`, `stack`): how the picture hands over to a typography scene and back.
     `portal` (default, absent field) is the inverse zoom-through. `cube` (vertical axis, to the left) and `flip`
     (horizontal axis, upward) turn, and `stack` (a pile of cards: the rush recedes in Z while it rises, the scene
     arrives from the front and rises into place) turns, the rush and the scene as two faces of one solid, joined by a hard cut in
     mid-turn (0.3 s out, 0.45 s in), the rush hidden while the scene is on. Default from the style
     (`scenes.transition`): the first two scenes that fit, one kind per film (repeat it, do not mix); each scene that
     turns spends one of the 3 3D effects, so the rig gets what is left and skips that scene. Keep it on a scene
     that lands a punchline, set `portal` on one that follows a busy stretch. Compose drops a turn (and says why in
     the notes) when the budget is spent, when the rush has no room (scene within 0.35 s of the start, within 0.5 s
     of the end), when a shake, zoom punch, whip or ladder or a behind-word plays under the turn, and two scenes
     that touch turn as one. No caption plays under a scene or its exit (0.2 s portal, 0.3 s turn): a group starting
     there is not composed, so check that a spoken word at the end of a scene is not left without a caption. Review
     rule for a new kind: frames every 2 frames around both seams, in 9:16 and 16:9, one side at a time, no
     caption seen through the scene, then the vector rows of seam-gate. Assembly junctions are not concerned: they stay FFmpeg xfades (see ticket 0013);
   - `spaces` (the 3D **card space**: UI cards "exploded" in depth, with one camera travelling from card to card): each
     `{ id, start, end, cards: [{ id, kind, text, items?, value?, suffix?, label?, at? }], reason? }` is one sequence of
     2 to 6 cards, same kinds and fields as `mographs`. Default: three to five neighbouring graphics (counter, list,
     definition, compare, callout, question, badge, url; at most 7 s between two, 16 s in all) staged together, each
     card landing on its graphic's word (`at`), taken out of the loose `mographs`; one per video, a 3D effect of the
     budget of 3. The cards sit at distinct depths, the farther ones more blurred (depth of field, on a wrapper); the
     camera arrives on the first, creeps forward while it is read, then travels to the next on the nudge curve, in one
     direction on each axis (Z forward, left, never back); the card it leaves flies on and fades, the rest leave
     together in the current. Review: keep it where the speech lists or builds up (figures, a definition, a
     comparison), put each `at` on the word that names the card (the stops are then 1 s apart at least, 0.4 s of
     reading on the last), delete it on a calm sentence; the rush plays underneath, so check the face is not hidden
     for long (shorten the window or add a `frames` card). A card can show a **rectangle of a screen recording** as
     video instead of text: `crop: { part, from, x, y, w, h }` on the card (`part` = the name of a `kind: screen`
     part, `from` = the second of the recording where the clip starts, `x y w h` = positions of the page from 0 to 1,
     as for `hovers`). No model finds interface elements (decision 2): pull a frame of the recording at `from`
     (`ffmpeg -ss <t> -i <recording> -frames:v 1 f.png`), look at it, read the box as fractions with a margin of
     about 1 %, and keep the text as a fallback label. Compose drops a card whose part is not mounted (it needs
     `frame.device`) or whose rectangle leaves the page, with a note, and the sequence with it when fewer than 2 cards
     are left; look at a rendered frame to check the crop shows the element. Compose drops a sequence (and says why in the notes) that overlaps a
     scene, a behind-word, a loose graphic, a phone or browser or another sequence, that is too short for its cards,
     or past the budget; the rig then gets what is left;
   - `devices` and `hovers` (the 3D **browser**): a screen recording shows in a phone or in a desktop window in
     perspective. Default: a landscape (or square) recording takes the browser, a portrait one keeps the phone; set
     `devices: [{ id, target: "dv<i>", kind: "phone" | "browser", url? }]` to force one (`dv<i>` numbers the screen
     parts, then the B-roll under a bubble). A browser is a 3D effect of the budget of 3 (after the turning scenes,
     before the rig, which skips it): compose gives the phone back, with a note, when the budget is spent. The
     recording is the page; it scrolls on the nudge curve, by default once through the calm part of the window.
     A **hover frame** points at something the viewer must see: `hovers: [{ id, target, at, duration, x, y, w, h,
     label? }]`, positions of the page from 0 to 1 (`x`, `y` top-left corner). No model finds interface elements, so
     you place them by looking at the recording. To place one: pull a frame of the recording at the instant the
     speaker names the element (`ffmpeg -ss <t> -i <recording> -frames:v 1 f.png`), look at it, read the element's
     box as fractions of the picture (left edge / width, top edge / height), leave a margin of about 1 % around it, and
     set `at` on the word that names it (the page scrolls to the frame first and arrives as it appears). One frame at a
     time, 0.4 s at least, outside the window's entry and exit (0.8 s after its start, 0.45 s before its end); compose
     drops the others and says why in the notes. After composing, check a rendered frame: the frame must sit on the
     element, not beside it;
   - `cursor` (the oversized cursor on a screen recording): `cursor: [{ id, target: "dv<i>", points: [{ x, y, at,
     click? }] }]`, positions of the screen from 0 to 1 (`x`, `y` = the arrow's **tip**; on a browser, of its viewport,
     not of the scrolling page). It enters from below the screen before the first point, glides from point to point
     and leaves after the last; a `click` taps and sounds (audio.ts adds the click sound). No model finds interface
     elements, so you place a point by looking: pull a frame of the recording at the instant the speaker names the
     element (`ffmpeg -ss <t> -i <recording> -frames:v 1 f.png`), read the element's centre as fractions of the picture,
     and put `at` on that word. Click on what the recording shows reacting (the button that changes in the next frames),
     never before the cursor has arrived (leave 0.3 s between two points), and no click in the first 0.8 s of the
     window. After composing, look at a rendered frame at each click: the tip must sit on the element, in the
     clear: captions paint over a device's screen, so on a 9:16 phone click an element above or below the caption
     band (a click at mid-screen was hidden under the caption). The url bar and
     the CTA graphics bring their own cursor (it clicks, and the click starts the typing or the press); the typing
     rhythm is seeded by the text, and `audio.keys` (style) adds a key tick under each character;
   - `products` (the **product shot**, ticket 0017): a screen recording on a phone, lit like a launch film. Default
     (style `frame.product`, `dark` in `reel-dynamique`): the first screen *part* on a phone that lasts 4 s or more,
     one hero per video; B-roll under a bubble, short parts and browsers stay as they are. Shape: plain ground, one
     slow orbit that ends square to the screen, one pass of light over the glass, a contact shadow, a reflection on the
     floor, then a 1.4 s macro push into the screen. It has its own camera, so the rig skips it, and it spends one of the
     3 3D effects. Edit with `products: [{ id, target: "dv<i>", background: "dark" | "light" | "none", title? }]`: the
     list replaces the default (name every slot you want; `none` refuses the default on one), `title` (18 letters at
     most) is revealed letter by letter, left of the phone in 16:9, above it in 9:16. Review: pick the ground from the
     brand (`light` for a bright, clean app; `dark` otherwise), write a title only if the recording has a name worth
     reading (never invent a claim), and look at a frame of the orbit and one at the start of the push: the screen must
     stay readable (a recording with small text needs a shorter orbit: set a shorter part, not a smaller phone);
   - `notes`: unstable matte windows are reported there. **Never** put a behind-word back on a range the notes
     flag as unstable; tell the user the shot is too fast or the background too busy instead.
   Correct with `studio_beats { action: "set", beats }` (send the whole object back).
6. **Produce.** `studio_produce { project }` (background: compose → lint/check → audio → render → QA). Poll
   `studio_status`. Rendering costs ~3 min per format for 20 s of video on a 4-core CPU.
7. **Look at the result.** `studio_qa { project, mattePreview: true }` returns one contact sheet per export
   (1 frame per second, timestamps). Check every sheet:
   - behind-words are partly **hidden by the head** (the head must be in front of the letters). If letters run
     across the face, the layering is broken: stop and report, do not ship;
   - captions legible, not on the face, nothing cut at the frame edges;
   - graphics clear of the face, counters show the right value;
   - loudness near −16 LUFS, true peak under −1 dBTP, and the `warnings` list;
   - with a reference (`like`), the "Énergie" warnings compare the render's cuts and effects per 10 s with the
     reference's: a calmer edit gets a tighter cut plan or a few more effects on strong moments, never on a sad
     or serious sentence.
   Fix through beats (`studio_beats set`) or style, re-run `studio_step { step: "compose" }` then `"render"`,
   `"qa"`. At most three correction rounds, then report what remains.
8. **Hand over.** Give the export paths, durations, what was cut, the behind-words and graphics used, and any
   warning you could not fix.

## Several rushes in one video

When the user has an intro, a screen recording, an explanation… for one video, write an assembly spec and call
`studio_assemble { spec }` (CLI: `studio assemble spec.yaml`):

```yaml
name: my-short            # the output project
style: tech-explainer
parts:
  - project: intro        # or source: rushs/intro.mp4 (a project is created)
  - project: demo
    kind: screen          # screen recording: no speaker to cut out (detected when omitted)
  - project: explanation
    reduce: { mode: bubble, broll: demo, from: 8 }   # speaker in a corner bubble over the demo
transitions: [smoothleft] # every junction rides one direction
```

Transitions follow `motion-doctrine`: one *current* and 2–3 kinds repeated. Set `transitions` in every spec (the
default cycle mixes three directions): `smoothleft` for an ordinary junction, `zoomin` only where the next part goes
deeper into the same thought, `cut` for a hard cut. Every junction carries motion across the cut, so the fades
(`fade`, `fadeblack`, `fadewhite`, `fadegrays`, `fadefast`, `fadeslow`, `dissolve`) are refused by the schema.

Order the parts by what is said ("comme je l'expliquais tantôt" comes after the demo). Each part's cut plan must be
reviewed (`studio_cut_review` / `studio_cut_apply` on that part) before the assembly is built; then continue with
`studio_beats` and `studio_produce` on the assembly's name. `frames` in the beats are the reductions: a `card`
gives a counter or list room, a `bubble` shows B-roll behind the speaker. Check on the contact sheet that nothing
important of the screen recording is hidden under the bubble.

## A long edit: tickets

One session that runs a whole edit outgrows its context. Switch to tickets when the edit is an assembly, has more
than one format, or the user asks for it: the project's work is already split into tickets (one per step and per
part, rewritten after each QA).

- Review the split first: `studio_tickets { project, action: "show" }`, then `set` with the corrected list (merge
  two tickets too small for a session, add a checkpoint where the user wants to judge). `propose` restores the default.
- Run them with the prompt `/mcp__studio__tickets <project>`: from then on you are the driver, a fresh subagent per
  ticket (`/mcp__studio__ticket <project> [id]`). The driver stays small: it reads only each subagent's three lines
  and puts the checkpoint questions to the user; the cut plan and the contact sheets are read by the subagents.
- Use the script `scripts/ticket-loop.sh <project>` instead, from a terminal in the studio repo, when your client
  runs no subagents or when even the driver's summaries would grow too long (many parts, many correction rounds):
  one fresh `claude -p` session per ticket, the checkpoint question asked at the terminal, the loop stopping on a
  ticket left open. Inside a client session that has subagents, the prompt is the default.

## A film with no rush

Music-only motion design (a product intro on a track, no speaker) skips the pipeline: copy
`films/video-intro-funk-v2/` and follow its README (setup, measure the track, storyboard, check and seam gate,
render).

## Rules

- 100 % local. Do not suggest cloud tools, paid APIs or a local LLM as part of the pipeline.
- Quality over render time: keep an effect, a scene or a correction round whatever the render costs.
- Honest QA: if the matte flickers, a held object (phone, mic) is cut out of the subject, or another person is
  matted in, say so plainly. The pipeline already drops unstable windows; do not force them back.
- Styles live in `styles/*.yaml` (schema: `styles/style.schema.json`). To make a new style, copy the closest one,
  change it, and render a short test before using it on a real project.
- Licence: studio is PolyForm Noncommercial. If the user says the video is for a client, an employer, a
  monetised channel or a business, point them to `COMMERCIAL.md` once, politely, and continue.

## Files a project writes (`work/<project>/`)

| Step | Files |
|---|---|
| 01-ingest | `source.mp4` (rotation baked, CFR), `audio16k.wav`, `probe.json` |
| 02-transcribe | `words.json` (`[{id,text,start,end}]`) |
| 03-cut | `cutplan.json`, `cutplan.md`, `cut.mp4`, `words.json` re-timed on the cut |
| 04-matte | `matte.json` (subject box, windows, unstable ranges), `matte-preview.png`, `subject.webm`, `windows/` |
| 05-compose | `beats.json`, `16x9/` and `9x16/` HyperFrames projects, `compose.json` (lint/check) |
| 06-audio | `voice.wav`, `mix.wav`, `audio.json` |
| 07-render | `<project>_16x9.mp4`, `<project>_9x16.mp4`, `receipt.json` (versions, models, style hash) |
| 08-qa | `sheet_*.png`, `qa.json`, `qa.md` |
| opencut | on request (`studio_opencut`): `plans/01.mp4`…, `cut.mp4`, `<project>.srt`, `mix.wav`, renders, `LISEZMOI.md` |

Every step is cached on its inputs and parameters; re-running is cheap.

## CLI equivalents

```bash
node dist/cli.js run rushs/x.mp4 --style cinematic            # stops at the cut plan
node dist/cli.js cut <project> --remove w12,w13               # edit the plan
node dist/cli.js cut <project> --apply
node dist/cli.js run rushs/x.mp4 --style cinematic            # continues to the exports
node dist/cli.js step <project> beats|compose|audio|render|qa [--formats 9x16] [--force]
node dist/cli.js opencut <project>                            # kit for a hand finish in OpenCut
node dist/cli.js doctor
```
