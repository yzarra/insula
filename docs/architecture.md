# Insula Architecture - WIP

## Goals

Insula separates reusable game behavior from episode and character content. The architecture favors small, focused modules and plain data. Classes are reserved for stateful owners with a lifecycle; content definitions and simple transformations remain data and functions.

The current application is intentionally kept on its existing browser JavaScript, HTML, CSS, Express, and SQLite stack. This guide describes current module boundaries and near-term structure.

## Current Runtime

The episode page loads shared browser scripts and beat renderers in dependency order. `EpisodeEngine` coordinates the runtime: `EpisodeLoader` validates registered authored beats and loads choice data, `EpisodeNavigation` moves between stable beat IDs, `EpisodeState` exposes story state and profile access, and `EpisodePersistence` owns authenticated save, character, outfit, and profile API calls. The engine selects the presenter registered for a beat type and gives it rendering data plus domain actions.

The episode starts with a loading screen. During later transitions, the previous presentation stays visible until the background and character layers are decoded, with a small indicator for longer waits. Dialogue also waits for new speakers, expressions, and outfits; the next known background and predictable speaker are preloaded opportunistically. Image failures are reported rather than leaving the transition open.

Episodes register an ordered JavaScript-authored `beats` array. Saves store the current beat ID, profile and character data, and a JSON object for flags and affinity.

## Target Layout

```text
client/
  app/
    pages/                 Page bootstraps and page-specific coordination
    styles/                Page and shared presentation styles
  engine/
    runtime/               Episode loading, progression, beat registration
    state/                 Story flags, variables, and affinity operations
    dialogue/              Dialogue playback and click-through behavior
    choices/               Choice loading, effects, and branching
    scenes/                 Scene and actor presentation
    characters/            Appearance catalogs and layered character rendering
    assets/                Identifier-to-file asset resolution
    persistence/           Browser API and save transport adapters
  content/
    episodes/<episode-id>/ Episode definition and episode-local content
      scenes/
      choices/             One file per narrative choice
    characters/<character-id>/ Character definitions and configuration
    quizzes/               Quiz prompts, options, and scoring data
  assets/
    backgrounds/ characters/ ui/ audio/ fonts/

server/
  routes/                  HTTP request/response and authentication
  services/                Use cases and cross-repository operations as needed
  repositories/            SQL queries and persistence details as needed
  database.js              Connection setup and current schema
```

Folders should be introduced when a responsibility moves there, not created empty as ceremony. Existing assets can remain at their current paths while a catalog provides stable identifiers and resolves those paths centrally.

## Responsibilities

- **Page bootstrap** connects a page's DOM to its needed application services. It does not own story rules or persistence details.
- **Episode runner** loads the episode and save, selects the current node, coordinates its presenter, and persists progress. It does not render each beat itself.
- **Beat presenters** display dialogue, scenes, choices, quizzes, and customization interfaces. They report user actions through a narrow context and do not own episode loading.
- **Dialogue player** advances dialogue groups and line-level presentation changes. Expression changes are applied as dialogue lines are shown, not only when the scene starts.
- **Choice system** loads a choice definition, presents its options and reaction, applies effects, then follows the selected destination.
- **Game state** provides a consistent place to read and update flags, variables, and affinity. Presenters do not independently implement save merging.
- **Character renderer** resolves a character ID and appearance configuration to layered assets. Each character definition can specify its own supported layers and expressions; MC's current richer layer set is not a requirement for every character.
- **Asset catalog** resolves IDs such as `pond`, `claire`, and `bikini` to asset paths. Story content should not need to assemble filesystem paths.
- **Server routes** enforce HTTP and authentication contracts. Database operations can move into repositories and multi-step use cases into services as server complexity warrants.
- **Content** is declarative episode, choice, character, and quiz data. It does not render UI, mutate the DOM, or call the database.

## Communication Flow

```text
Page bootstrap
  -> Episode runner loads content and save through adapters
  -> Beat presenter displays the current content
  -> User action returns an intent/result to the runner
  -> State operations apply story effects
  -> Persistence adapter stores progress and state
  -> Runner resolves the next node
```

Presenters receive only rendering data and domain operations such as `advance`, `jumpTo`, `loadCharacter`, `saveOutfit`, `getProfile`, `mergeState`, and `addCompatibility`. They do not receive session credentials or call API transport directly. API transport belongs behind the persistence boundary. Content refers to stable identifiers and declarative effects rather than implementation details.

## Episode Authoring

Episodes remain browser-loadable data. The current declarative JavaScript API provides `dialogue`, `narrator`, `speaker`, `scene`, `choose`, and generic `beat` helpers. A registered JS episode is its source of truth; unregistered episodes can continue loading from JSON. Helpers describe plain beat data, including backgrounds, actors, expressions, and lines; the engine interprets it.

Scene definitions own a background ID, actors, dialogue lines, and presentation defaults. Dialogue lines may specify a speaker and expression; the scene presenter updates expressions on the relevant actor as each line becomes active. Character and outfit presentation use IDs resolved by the character and asset catalogs.

Choices are individual files. Each definition owns its prompt, labels, reaction, effects, conditions, and destination. The episode references the choice at the narrative point where it occurs. Effects use a constrained data format so they can be validated and inspected without executing arbitrary content code.

Every choice option needs a unique, stable numeric-string `id` within its choice, such as `"1"` or `"2"`. A choice ID must occur only once per episode. Do not renumber published options or change published episode or choice IDs: saves record selections as `state.choices[episodeId][choiceId] = optionId`, independent of labels and option order. Assign new options unused numbers. Future story logic can read this map; a missing entry means the choice is unknown or has not been made, not that any particular option was selected. Choice effects and the selection are saved together, and reloading during a reaction resumes the recorded option without applying its effects again.

Existing saves continue working and record choices made after this feature is added. Earlier narrative selections cannot generally be recovered from existing flags or compatibility scores; they remain unknown. Profile-quiz answers are already stored separately in the save's profile.

Saves made with the initial named option IDs for `s1e1` are converted to their numeric IDs when loaded, without reapplying choice effects.

## Character Appearance and Assets

Appearance configuration uses stable IDs rather than positions in arrays. The existing MC art remains layered; its catalog maps IDs for skin, hair, facial features, tattoos, expressions, and outfit items to current image paths. This makes reordering options safe and gives future characters an independent definition and asset catalog.

`CharacterDefinitions` describes each character's renderer, supported layers, appearance source, assets, and supported expressions. Scene rendering resolves actors by character ID and creates a per-actor renderer/expression controller from that definition. Characters with portrait artwork declare only the `portrait` layer and no expressions; adding expression art later is a data-and-renderer capability change rather than a new MC identity check.

Each character can grow into its own definition and assets as artwork becomes available. The renderer should use the character's definition rather than assume that every character has the MC's features. Static portraits remain a valid presentation for characters that do not yet have layered art. `asset-catalog.js` currently resolves stable IDs for backgrounds and cast portraits and passes through existing paths, so older content continues to load while it is migrated.

## Save Model

Saves persist stable beat IDs and stable appearance catalog IDs. Story flags, narrative choices, and affinity are stored in the save state JSON object; character appearance, outfit selections, and quiz profiles have dedicated tables. The database module declares the complete current schema and does not migrate older database layouts.

## Testing Dashboard

`client/dashboard/` is a developer tool, served from `/insula-game/dashboard/` on GitHub Pages with the game. It reads only the published episode files and never touches save data. Run it locally with `python3 -m http.server 8000 --directory client`, then open `http://localhost:8000/dashboard/`.

The dashboard reuses the shared runtime modules rather than copying their logic. `episode-rules.js` holds branching and compatibility rules used by both the game and the dashboard. `EpisodeLoader` validates episodes, `EpisodeAnalysis` checks references and conditions, and `EpisodeLength` estimates reading time. `EpisodeSeason` walks every branch of one episode or a whole season. States that behave the same from that point on are merged, so each minimum and maximum is exact.

Each run reports validation problems, length per scene and episode, and compatibility ranges per character with the choice path behind each min and max. The season option runs every episode in order and carries state between them, so a choice in episode one can affect episode fifteen. Episodes appear in the dashboard's `EPISODE_IDS` list, so add a new episode there when it is published.

Client tests live in `client/test/` and run with `node client/test/<file>.js`. They are plain scripts and need no dependencies.
