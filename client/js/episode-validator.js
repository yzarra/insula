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

    // Validate resume aliases: the source must be a beat-ID-shaped number and the target must exist.
    // A source may match a live beat ID, which redirects older saves that were made on that beat.
    for (const [source, target] of Object.entries(episode.resumeAliases || {})) {
      if (!BEAT_ID_PATTERN.test(source) || !beatIds.has(target)) {
        errors.push(`Invalid resume alias "${source}" → "${target}".`);
      }
    }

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
      // if the beat is a type-branch, validate that the referenced branch exists and is valid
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
      // Validate line presentation data nested in choice reactions
      validateCharacterAndExpressionFields(option, location, errors, assetChecks);
    });
    // Validate any assets referenced by the choice or its options
    validateAssets(choice, `choice "${choiceId}"`, errors, assetChecks);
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

    // Validate each line's speaker against the known character definitions
    if (value.speaker != null && value.speaker !== "") {
      validateCharacterId(value.speaker, `${location} speaker`, errors);
    }
    // Validate scene lines and expression fields without requiring a per-scene actor list
    if (value.type === "scene" && !Array.isArray(value.lines)) {
      errors.push(`${location} lines must be an array.`);
    }
    if (value.expression != null) {
      validateExpression(value.expression, value.characterId || value.name || value.speaker || value.id, location, errors);
    }
    if (value.expressions != null) {
      if (Array.isArray(value.expressions) || typeof value.expressions === "string") {
        validateExpression(value.expressions, value.characterId || value.name || value.speaker || value.id, location, errors);
      } else if (typeof value.expressions === "object") {
        Object.entries(value.expressions).forEach(([id, expression]) => {
          validateCharacterId(id, `${location} expression`, errors);
          validateExpression(expression, id, location, errors);
        });
      } else {
        errors.push(`${location} has invalid expressions.`);
      }
    }
    // Recursively validate child objects and lines; expression fields are handled above
    Object.entries(value).forEach(([key, child]) => {
      if (!EXPRESSION_FIELDS.includes(key)) {
        validateCharacterAndExpressionFields(child, `${location}.${key}`, errors, assetChecks);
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
      validateAssets(child, `${location}.${key}`, errors, assetChecks);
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
    validateCharacterAndExpressionFields(branch, `branch "${branchId}"`, errors, assetChecks);
    validateAssets(branch, `branch "${branchId}"`, errors, assetChecks);
  }

  // Return the public API for the EpisodeValidator module
  return { validate };
})();