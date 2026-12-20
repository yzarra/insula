// Validates an episode's structure and content
const EpisodeValidator = (() => {
  const BEAT_ID_PATTERN = /^\d+$/;
  const EXPRESSION_FIELDS = ["expression", "expressions"];

  // Validate an episode object, returning a promise that resolves if valid or rejects with an error if invalid
  function validate(episode, { episodeId, loadChoice, loadBranch }) {
    return validateEpisode(episode, { episodeId, loadChoice, loadBranch });
  }

  // Validate the episode's beats, choices, and assets
  async function validateEpisode(episode, { episodeId, loadChoice, loadBranch }) {
    const errors = [];
    const assetChecks = new Map();
    const beats = episode?.beats;
    const label = episodeId || episode?.episode || "unknown";

    // Validate that beats is an array
    if (!Array.isArray(beats)) {
      throw new Error(`Episode "${label}" is invalid: beats must be an array.`);
    }

    // Validate that each beat has a unique numeric-string ID
    const beatIds = new Set();
    const choiceIds = new Set();
    beats.forEach((beat, index) => {
      const location = `beat at index ${index}`;
      if (!beat || typeof beat !== "object") {
        errors.push(`${location} must be an object.`);
        return;
      }
      if (typeof beat.id !== "string" || !BEAT_ID_PATTERN.test(beat.id)) {
        errors.push(`${location} must have a numeric-string ID.`);
      } else if (beatIds.has(beat.id)) {
        errors.push(`Beat ID "${beat.id}" is duplicated.`);
      } else {
        beatIds.add(beat.id);
      }
    });

    // Validate each beat's structure, character references, expressions, and assets
    for (const [index, beat] of beats.entries()) {
      if (!beat || typeof beat !== "object") continue;
      const location = `beat "${beat.id || index}"`;
      validateCharacterAndExpressionFields(beat, location, errors, assetChecks);
      validateBeatDestinations(beat, location, beatIds, errors);
      validateAssets(beat, location, errors, assetChecks);

      // If the beat is a choice, validate that the referenced choice exists and is valid
      if (beat.type === "choice") {
        if (typeof beat.choiceId !== "string" || !/^[A-Za-z0-9_-]+$/.test(beat.choiceId)) {
          errors.push(`${location} must reference a valid choice ID.`);
          continue;
        }
        if (choiceIds.has(beat.choiceId)) {
          errors.push(`Choice ID "${beat.choiceId}" is used by more than one beat.`);
        }
        choiceIds.add(beat.choiceId);
        try {
          const choice = await loadChoice(beat.choiceId);
          if (!choice || choice.id !== beat.choiceId) {
            errors.push(`${location} references choice "${beat.choiceId}" but its ID does not match.`);
            continue;
          }
          // Validate the referenced choice's structure, options, and assets
          validateChoice(choice, beat.choiceId, beatIds, errors, assetChecks);
        } catch (error) {
          errors.push(`${location} references missing choice "${beat.choiceId}": ${error.message}`);
        }
      }

      if (beat.type === "type-branch") {
        if (typeof beat.branchId !== "string" || !/^[A-Za-z0-9_-]+$/.test(beat.branchId)) {
          errors.push(`${location} must reference a valid branch ID.`);
          continue;
        }
        try {
          const branch = await loadBranch(beat.branchId);
          if (!branch || branch.id !== beat.branchId) {
            errors.push(`${location} references branch "${beat.branchId}" but its ID does not match.`);
            continue;
          }
          validateTypeBranch(branch, beat.branchId, errors, assetChecks);
        } catch (error) {
          errors.push(`${location} references missing branch "${beat.branchId}": ${error.message}`);
        }
      }
    }

    // Validate that all referenced assets exist
    await validateAssetsExist(errors, assetChecks);
    if (errors.length) {
      throw new Error(`Episode "${label}" validation failed:\n- ${errors.join("\n- ")}`);
    }

    // Return the validated episode object
    return episode;
  }

  // Validate a choice object, its options, and any referenced beats or assets
  function validateChoice(choice, choiceId, beatIds, errors, assetChecks) {
    if (!Array.isArray(choice.options) || choice.options.length === 0) {
      errors.push(`Choice "${choiceId}" must have at least one option.`);
      return;
    }

    // Validate each option's structure, destinations, character references, expressions, and assets
    const optionIds = new Set();
    choice.options.forEach((option, index) => {
      const location = `choice "${choiceId}" option ${index + 1}`;
      if (!option || typeof option !== "object") {
        errors.push(`${location} must be an object.`);
        return;
      }
      // Validate that the option has an ID and that it is unique within the choice
      if (typeof option.id !== "string" || !/^\d+$/.test(option.id)) {
        errors.push(`${location} must have a numeric-string option ID.`);
      } else if (optionIds.has(option.id)) {
        errors.push(`${location} has duplicate option ID "${option.id}".`);
      } else {
        optionIds.add(option.id);
      }
      // Validate the option's beat destinations and character/expression fields
      validateBeatDestinations(option, location, beatIds, errors);
      validateCharacterAndExpressionFields(option, location, errors, assetChecks);
    });
    // Validate any assets referenced by the choice or its options
    validateAssets(choice, `choice "${choiceId}"`, errors, assetChecks);

    // Validate optional actors and line presentation data on the choice
    if (Array.isArray(choice.actors)) {
      const lines = [];
      choice.options.forEach(option => {
        if (Array.isArray(option.reaction)) {
          option.reaction.forEach(item => {
            if (Array.isArray(item)) lines.push(...item);
          });
        }
      });
      validateScene({ type: "scene", actors: choice.actors, lines }, `choice "${choiceId}"`, errors, assetChecks);
    }
  }

  // Validate that a beat or option's destination fields reference valid beat IDs
  function validateBeatDestinations(value, location, beatIds, errors) {
    ["next", "destination", "nextBeatId"].forEach(field => {
      if (!Object.prototype.hasOwnProperty.call(value, field) || value[field] == null) return;
      const destination = value[field];
      if (typeof destination !== "string" || !beatIds.has(destination)) {
        errors.push(`${location} has unknown ${field} destination "${destination}".`);
      }
    });
  }

  // Validate character and expression fields recursively, checking for valid character IDs, expressions, and assets
  function validateCharacterAndExpressionFields(value, location, errors, assetChecks) {
    if (Array.isArray(value)) {
      value.forEach((item, index) => validateCharacterAndExpressionFields(item, `${location}[${index}]`, errors, assetChecks));
      return;
    }
    // If the value is not an object, there's nothing to validate
    if (!value || typeof value !== "object") return;

    // Validate characterId and speaker fields, ensuring they reference known characters
    if (value.characterId != null) {
      validateCharacterId(value.characterId, `${location} characterId`, errors);
    }

    // Validate speaker fields, ensuring they reference known characters
    if (value.type === "speaker" && value.name) {
      validateCharacterId(value.name, `${location} speaker`, errors);
    }

    // If the value is a scene, validate its actors and lines; otherwise, validate expression fields
    if (value.type === "scene" && Array.isArray(value.actors)) {
      validateScene(value, location, errors, assetChecks);
    } else {
      if (Array.isArray(value.actors)) {
        validateScene({ actors: value.actors, lines: [] }, location, errors, assetChecks);
      }
      EXPRESSION_FIELDS.forEach(field => {
        if (Object.prototype.hasOwnProperty.call(value, field)) {
          validateExpression(value[field], value.characterId || value.name || value.speaker || value.id, location, errors);
        }
      });
    }

    // Recursively validate child objects, skipping actors and lines since they are handled separately
    Object.entries(value).forEach(([key, child]) => {
      if (key !== "actors" && key !== "lines") {
        validateCharacterAndExpressionFields(child, `${location}.${key}`, errors, assetChecks);
      }
    });
  }

  // Validate a scene's actors, lines, and assets, ensuring that actors have valid character IDs and expressions, and that lines reference known actors
  function validateScene(scene, location, errors, assetChecks) {
    if (!Array.isArray(scene.actors) || scene.actors.length === 0) {
      errors.push(`${location} must define at least one scene actor.`);
      return;
    }

    // Validate each actor's ID, characterId, expressions, and assets, ensuring that IDs are unique and character IDs are known
    const actorIds = new Set();
    const actorsById = new Map();
    // Validate each actor's ID, characterId, expressions, and assets, ensuring that IDs are unique and character IDs are known
    scene.actors.forEach((actor, index) => {
      const actorLocation = `${location} actor ${index + 1}`;
      // Validate that the actor is an object with a valid ID
      const actorId = typeof actor === "string" ? actor : actor?.id;
      if (typeof actorId !== "string" || !actorId) {
        errors.push(`${actorLocation} must have an ID.`);
        return;
      }
      // Check for duplicate actor IDs
      const normalizedId = actorId.toLowerCase();
      if (actorIds.has(normalizedId)) errors.push(`${location} has duplicate actor ID "${actorId}".`);
      actorIds.add(normalizedId);
      // Validate the actor's characterId, expressions, and assets, ensuring that character IDs are known and expressions are supported
      const characterId = actor.characterId || actorId;
      const definition = validateCharacterId(characterId, `${actorLocation} ID "${characterId}"`, errors);
      actorsById.set(normalizedId, definition);
      if (actor.characterId) actorsById.set(actor.characterId.toLowerCase(), definition);
      if (actor.expression) validateExpression(actor.expression, characterId, actorLocation, errors);
      validateAssets(actor, actorLocation, errors, assetChecks);
    });

    // Validate each line's speaker, expression, and expressions fields, ensuring that speakers reference known actors and expressions are supported
    if (!Array.isArray(scene.lines)) {
      errors.push(`${location} lines must be an array.`);
      return;
    }
    // Validate each line's speaker, expression, and expressions fields, ensuring that speakers reference known actors and expressions are supported
    scene.lines.forEach((line, index) => {
      if (!line || typeof line !== "object") return;
      const lineLocation = `${location} line ${index + 1}`;
      if (line.speaker && !actorsById.has(String(line.speaker).toLowerCase())) {
        errors.push(`${lineLocation} references unknown actor "${line.speaker}".`);
      }
      if (line.expression) { // validate the line's expression if it exists
        validateExpression(line.expression, line.speaker, lineLocation, errors);
      }
      if (line.expressions && typeof line.expressions === "object") {
        Object.entries(line.expressions).forEach(([actorId, expression]) => {
          if (!actorsById.has(actorId.toLowerCase())) errors.push(`${lineLocation} references unknown actor "${actorId}".`);
          validateExpression(expression, actorId, lineLocation, errors);
        });
      }
    });
  }

  // Validate that a character ID is known, returning its definition if valid or adding an error if unknown
  function validateCharacterId(characterId, location, errors) {
    const definition = getCharacterDefinition(characterId);
    if (!definition) errors.push(`${location} references unknown character ID "${characterId}".`);
    return definition;
  }

  // Validate that an expression is supported for a given character, adding an error if not
  function validateExpression(expression, characterId, location, errors) {
    if (Array.isArray(expression)) {
      expression.forEach(item => validateExpression(item, characterId, location, errors));
      return;
    }
    if (typeof expression !== "string") {
      errors.push(`${location} has an expression that must be a string.`);
      return;
    }
    const definition = characterId && getCharacterDefinition(characterId);
    const supported = definition?.expressions;
    const names = Array.isArray(supported) ? supported : Object.keys(supported || {});
    if (!names.includes(expression.toLowerCase())) {
      errors.push(`${location} uses unsupported expression "${expression}" for "${characterId || "unknown character"}".`);
    }
  }

  // Validate that assets referenced in a beat, choice, or scene exist, adding errors for any missing assets
  function validateAssets(value, location, errors, assetChecks) {
    if (Array.isArray(value)) {
      value.forEach((item, index) => validateAssets(item, `${location}[${index}]`, errors, assetChecks));
      return;
    }
    if (!value || typeof value !== "object") return;

    ["background", "image"].forEach(field => {
      const reference = value[field];
      if (reference == null || reference === "") return;
      if (typeof reference !== "string") {
        errors.push(`${location}.${field} must be an asset reference string.`);
        return;
      }
      const path = typeof resolveAsset === "function" ? resolveAsset(reference) : reference;
      if (!assetChecks.has(path)) assetChecks.set(path, []);
      assetChecks.get(path).push(`${location}.${field} (${reference})`);
    });
    Object.entries(value).forEach(([key, child]) => {
      if (key !== "actors" && key !== "lines") validateAssets(child, `${location}.${key}`, errors, assetChecks);
    });
  }

  // Validate that all referenced assets exist by checking their paths, adding errors for any missing assets
  function getCharacterDefinition(characterId) {
    if (typeof CharacterDefinitions !== "undefined") return CharacterDefinitions.get(characterId);
    return window.CharacterDefinitions?.get(characterId) || null;
  }

  // Validate that all referenced assets exist by checking their paths, adding errors for any missing assets
  async function validateAssetsExist(errors, assetChecks) {
    const checks = [...assetChecks.entries()];
    await Promise.all(checks.map(async ([path, locations]) => {
      try {
        const response = await fetch(path, { method: "HEAD" });
        if (!response.ok) errors.push(`Missing asset "${path}" referenced by ${locations.join(", ")}.`);
      } catch {
        errors.push(`Could not verify asset "${path}" referenced by ${locations.join(", ")}.`);
      }
    }));
  }

  // Validate a type-branch object, its branches, and any referenced assets
  function validateTypeBranch(branch, branchId, errors, assetChecks) {
    if (!branch.branches || typeof branch.branches !== "object" || Array.isArray(branch.branches)) {
      errors.push(`Branch "${branchId}" must define a branches object.`);
    }
    if (branch.intro != null && !Array.isArray(branch.intro)) {
      errors.push(`Branch "${branchId}" intro must be an array of dialogue groups.`);
    }
    if (branch.branches) {
      Object.entries(branch.branches).forEach(([key, groups]) => {
        if (!Array.isArray(groups)) {
          errors.push(`Branch "${branchId}" branch "${key}" must be an array of dialogue groups.`);
        }
      });
    }
    if (Array.isArray(branch.actors)) {
      const lines = [];
      if (Array.isArray(branch.intro)) {
        branch.intro.forEach(group => {
          if (Array.isArray(group)) lines.push(...group);
        });
      }
      if (branch.branches) {
        Object.values(branch.branches).forEach(groups => {
          if (!Array.isArray(groups)) return;
          groups.forEach(group => {
            if (Array.isArray(group)) lines.push(...group);
          });
        });
      }
      validateScene({ type: "scene", actors: branch.actors, lines }, `branch "${branchId}"`, errors, assetChecks);
    }
    validateAssets(branch, `branch "${branchId}"`, errors, assetChecks);
  }

  // Return the public API for the EpisodeValidator module
  return { validate };
})();