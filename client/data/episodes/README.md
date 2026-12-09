# Episode Authoring

Episodes are authored as JavaScript data with `dialogue()`, `narrator()`, `speaker()`, `scene()`, `choose()`, and `beat()` helpers. Each episode must register its ordered beat list with `EpisodeAuthoring.register()`. Helpers return plain beat objects consumed by the runtime. Keep episode files declarative and do not add runtime logic to them.

```js
EpisodeAuthoring.register("s1e1", [
  dialogue("1", [["Welcome to Insula."]]),
  narrator("2", [["The day begins."]], { background: "images/backgrounds/thePond.jpg" }),
  scene("3", {
    background: "images/backgrounds/thePond.jpg",
    actors: [{ id: "MC", type: "mc", side: "left", expression: "neutral" }],
    lines: [{ speaker: "MC", text: "Here we go.", expression: "happy" }]
  }),
  choose("4", "choice_01"),
  beat("5", "customizer")
]);
```

Every beat must have a unique, stable numeric-string `id` within its episode, such as `"1"` or `"2"`. Saves store the current beat ID, so keep IDs unchanged when adding, rearranging, or editing beats; assign new beats an unused number. Use `ctx.jumpTo("12")` for direct jumps; ordinary progression uses the next beat in the episode file.

Store each choice in `episodes/<episode-id>/choices/choice_<nn>.json` and reference it with `choose("8", "choice_01")`. Choice files own their background, prompt, options, reactions, and consequences.

Type branches are stored similarly in `episodes/<episode-id>/branches/branch_<nn>.json` and referenced with `branch("21", "branch_01")`. Branch files own their background, intro, profile-preference branches, and compatibility effects.

Episodes are validated when loaded. The validator checks unique numeric-string beat IDs, choice files and IDs, beat destinations, scene character and actor references, supported expressions, and referenced backgrounds and images. Validation errors are shown before the episode starts.

## Expression Scene

Use a `scene` beat when characters appear together and expressions change during the conversation. The MC uses the appearance saved for the active game save. Other actors currently use static portrait images.

```json
{
  "id": "1",
  "type": "scene",
  "background": "images/backgrounds/thePond.jpg",
  "actors": [
    { "id": "MC", "type": "mc", "side": "left", "expression": "neutral" },
    {
      "id": "Claire",
      "name": "Claire",
      "image": "images/characters/girlSketches/Claire.jpg",
      "side": "right"
    }
  ],
  "lines": [
    { "speaker": "MC", "text": "Hi!", "expression": "happy" },
    { "speaker": "Claire", "text": "Hey, nice to meet you!" },
    { "speaker": "MC", "text": "Wait, what?", "expression": "shocked" },
    { "speaker": "MC", "text": "That doesn't sound right.", "expression": "annoyed" }
  ]
}
```

Each click advances one line. An expression stays active until another line changes it. Put `expression` on an MC line for the concise form, or use `expressions` when a line should update more than one actor:

```json
{ "speaker": "MC", "text": "Oh no.", "expressions": { "MC": "sad" } }
```

Supported MC expressions are `neutral`, `happy`, `sad`, `angry`, `shocked`, `annoyed`, and `embarrassed`. `side` can be `left`, `center`, or `right`. Existing `dialogue`, `narrator`, and `speaker` beats remain supported and do not need to be converted.

The `scene` beat currently applies expression changes to MC; non-MC portrait actors are displayed as static images until expression artwork and a character appearance model are available for them.

The MC's appearance and outfit options are stored using stable IDs from the asset catalog. Numeric appearance values are not supported.

Choice and branch JSON files may also define `actors` to render a scene behind their dialogue. Actors use the same `characterId`, `side`, `expression`, and `outfitCategory` fields as scene beats. Reaction and branch dialogue groups may contain strings or objects such as `{ "speaker": "Claire", "text": "Hi!", "expression": "happy", "outfitCategory": "swimwear" }`. Use `expressions` or `outfits` objects to update multiple actors on one line.
