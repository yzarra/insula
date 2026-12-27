# Episode Authoring

Episodes use `dialogue()`, `narrator()`, `speaker()`, `scene()`, `intro()`, `choose()`, and `beat()` helpers. Register the ordered beats with `EpisodeAuthoring.register()`. Keep episode files declarative.

## Scene and intro files

Use `scene("file-name")` to load `scenes/file-name.json`, and `intro("7", "file-name")` to load `intros/file-name.json` as a speaker beat with stable ID `"7"`. References are expanded in registration order. Each scene file contains a matching `id` and an ordered `beats` array. The scene's beats share a stage until another scene or intro begins. A scene that starts with a choice continues the preceding stage so the characters remain visible while the player chooses.

```js
EpisodeAuthoring.register("s1e1", [
  scene("meet-claire"),
  intro("7", "claire-intro"),
  scene("claire-convo")
]);
```

In scene files, dialogue beats use `text` or `lines`, with presentation properties in `config`. Use `type: "choose"` and `choiceFile: "choices/choice_01.json"` for a choice, `type: "branch"` and `branchFile` for a type branch, or `type: "beat"` and `beatType` for another renderer. Intro files contain `name`, `dialogues` (groups of strings), and optional presentation properties such as `background`, `portraitSize`, and `expressions`. `{name}` in dialogue is replaced with the saved player name.

Backgrounds can also use catalog names: `background.pond` for daytime, `background.pond-night` for nighttime, and `background.echo-chamber` for the Echo Chamber.

For an inline scene beat, pass its options as the second argument:

```js
EpisodeAuthoring.register("s1e1", [
  scene("1", {
    background: "images/backgrounds/ThePond_Day.png",
    lines: [
      { speaker: "mc", text: "Here we go.", expression: "happy" },
      { speaker: null, text: "Claire waves." },
      { speaker: "claire", text: "Hello!" }
    ]
  }),
  choose("2", "choice_01")
]);
```

Every expanded beat and intro must have a unique, stable numeric-string `id` within its episode. Saves store the current beat ID, so keep IDs unchanged when adding, rearranging, or editing beats. Use `ctx.jumpTo("12")` for direct jumps. If an obsolete beat must be removed, an episode may register a `resumeAliases` map from its old ID to an existing replacement ID.

## Dialogue stage

Characters enter automatically when they speak. The three fixed slots fill center, left, then right. Once full, a new speaker replaces the character who spoke least recently; the other characters stay in place. Narration does not change the stage. A new `scene` beat starts with an empty stage. Speaker beats and choice or branch dialogue can continue the current stage without an actors list.

For `scene` beats, each click advances one line. An expression stays active until another line changes it. Put `expression` on a line to change its speaker, or use `expressions` to update other characters currently on stage:

```json
{ "speaker": "mc", "text": "Oh no.", "expressions": { "claire": "sad" } }
```

The MC uses the appearance and outfit saved for the active game save and outfit category. Claire, Sasha, Faith, and Kaleigh use their layered artwork and supported expressions; the boys currently use portraits. Supported MC expressions are `neutral`, `happy`, `sad`, `angry`, `shocked`, `annoyed`, and `embarrassed`. The MC's appearance and outfit options use stable IDs from the asset catalog.

Store choices in `episodes/<episode-id>/choices/choice_<nn>.json` and reference them with `choose("8", "choice_01")`. Type branches use `episodes/<episode-id>/branches/branch_<nn>.json` and `branch("21", "branch_01")`. Reaction and branch groups may contain strings or objects such as `{ "speaker": "claire", "text": "Hi!", "expression": "happy", "outfitCategory": "swimwear" }`. Use `expressions` or `outfits` to update characters currently on stage.

Episodes are validated when loaded. Validation checks beat and choice IDs, destinations, character references, supported expressions, and referenced backgrounds and images. Errors are shown before the episode starts.

## Checking an episode

The testing dashboard at `/insula-game/dashboard/` (or `http://localhost:8000/dashboard/` locally) reports validation problems, scene and episode length, and each character's compatibility range with the choice path behind each min and max. Choose "Whole season" to walk every episode in order, so choices in earlier episodes are carried into later ones. A new episode must be added to `EPISODE_IDS` in `client/dashboard/dashboard.js` before the dashboard can check it.
