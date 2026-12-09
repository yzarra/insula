# Insula Architecture - WIP

## Goals

Insula separates reusable game behavior from episode and character content. The architecture favors small, focused modules and plain data. Classes are reserved for stateful owners with a lifecycle; content definitions and simple transformations remain data and functions.

The current application is intentionally kept on its existing browser JavaScript, HTML, CSS, Express, and SQLite stack. This guide describes the target boundaries and the migration direction, not a requirement to move every file at once.

## Current Runtime

The episode page loads shared browser scripts and beat renderers in dependency order. `EpisodeEngine` coordinates the runtime: `EpisodeLoader` resolves authored or JSON content, `EpisodeNavigation` moves between stable beat IDs, `EpisodeState` exposes story state and profile access, and `EpisodePersistence` owns authenticated save, character, outfit, and profile API calls. The engine selects the presenter registered for a beat type and gives it rendering data plus domain actions.

Episodes may register a JavaScript-authored ordered `beats` array or load from JSON while content is migrated. Saves store the current beat ID, profile and character data, and a JSON object for flags and affinity.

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
  database/                Connection setup and schema migrations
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

## Character Appearance and Assets

Appearance configuration uses stable IDs rather than positions in arrays. The existing MC art remains layered; its catalog maps IDs for skin, hair, facial features, tattoos, expressions, and outfit items to current image paths. This makes reordering options safe and gives future characters an independent definition and asset catalog.

`CharacterDefinitions` describes each character's renderer, supported layers, appearance source, assets, and supported expressions. Scene rendering resolves actors by character ID and creates a per-actor renderer/expression controller from that definition. Characters with portrait artwork declare only the `portrait` layer and no expressions; adding expression art later is a data-and-renderer capability change rather than a new MC identity check.

Each character can grow into its own definition and assets as artwork becomes available. The renderer should use the character's definition rather than assume that every character has the MC's features. Static portraits remain a valid presentation for characters that do not yet have layered art. `asset-catalog.js` currently resolves stable IDs for backgrounds and cast portraits and passes through existing paths, so older content continues to load while it is migrated.

## Save Compatibility and Migration

Existing saves use beat indexes and numeric appearance fields. Migrations must read those values, translate them using the existing catalogs, and preserve the old fields while the new stable-ID fields are introduced. New episode node IDs should be adopted only with a compatibility mapping for saved indexes. Never reorder existing beats or change a save contract without testing resume behavior against an existing database.

The migration sequence is:

1. Document existing contracts and add data validation.
2. Remove confirmed stale duplicates and centralize shared markup/catalog behavior.
3. Extract choices while continuing to accept inline choices.
4. Add stable appearance IDs and a backwards-compatible save/API bridge.
5. Separate episode navigation from transport and presenter responsibilities.
6. Add stable node IDs with old-index resume support.
7. Introduce the declarative authoring API and migrate content incrementally.
8. Split server routes into services/repositories where the complexity justifies it.

At every stage, keep existing beat types, quiz behavior, customization flows, expressions, and save data working until their replacement has been exercised.