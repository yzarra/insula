# Episode Authoring

Episode files are JSON because the browser game loads them directly. The JavaScript beat engine interprets each beat; story content does not need to be written as executable code.

Every beat must have a unique, stable numeric-string `id` within its episode, such as `"1"` or `"2"`. Saves store the current beat ID, so keep IDs unchanged when adding, rearranging, or editing beats; assign new beats an unused number. Use `ctx.jumpTo("12")` for direct jumps; ordinary progression uses the next beat in the episode file.

Choice moments can live in individual files under `episodes/<episode-id>/choices/`, named sequentially as `choice_01.json`, `choice_02.json`, and so on. Reference one from the episode with `{"type":"choice","choiceId":"choice_01"}`. The file owns its background, prompt, options, reactions, and consequences. Existing inline choices remain supported during migration.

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

The MC's appearance and outfit options are identified by stable IDs in the asset catalog. Existing saves with numeric appearance fields are still read and converted when loaded.
