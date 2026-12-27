// helper for loading episode date and choices
const EpisodeLoader = (() => {
  const choiceCache = new Map();
  const branchCache = new Map();

  // Load and validate an authored episode 
  async function load(episodeId) {
    const episode = await expand(episodeId);
    return EpisodeValidator.validate(episode, {
      episodeId,
      loadChoice: choiceId => loadChoice(episodeId, choiceId),
      loadBranch: branchId => loadBranch(episodeId, branchId)
    });
  }

  // Expand an authored episode into its beats without validating them, so tools can inspect broken episodes
  async function expand(episodeId) {
    const authoredBeats = window.EpisodeAuthoring?.getBeats(episodeId);
    if (!authoredBeats) throw new Error(`Episode "${episodeId}" is not registered.`);
    const expanded = await Promise.all(authoredBeats.map(async item => {
      if (item.type === "scene-file") {
        const scene = await loadEpisodeFile(episodeId, "scenes", item.id);
        if (scene.id !== item.id || !Array.isArray(scene.beats)) {
          throw new Error(`Scene "${item.id}" must have a matching ID and a beats array.`);
        }
        // Expand each beat in the scene
        const beats = await Promise.all(scene.beats.map(async beat => {
          if (beat.type === "intro") {
            if (typeof beat.intro !== "string") {
              throw new Error(`Scene "${item.id}" beat "${beat.id}" needs an intro ID.`);
            }
            // Load the intro file for this beat
            const intro = await loadEpisodeFile(episodeId, "intros", beat.intro);
            const { id, dialogues, ...presentation } = intro;
            if (!id || !presentation.name || !Array.isArray(dialogues) || !dialogues.length ||
                dialogues.some(group => !Array.isArray(group) || !group.length || group.some(line => typeof line !== "string"))) {
              throw new Error(`Intro "${beat.intro}" must have an ID, name, and dialogue groups.`);
            }
            return [{
              ...presentation, id: beat.id, type: "speaker", lines: dialogues,
              sceneId: `intro:${beat.intro}`
            }];
          }
          return [normalizeSceneBeat(beat, item.id)];
        }));
        return beats.flat();
      }
      // Handle intro files separately
      if (item.type === "intro-file") {
        const intro = await loadEpisodeFile(episodeId, "intros", item.introId);
        const { id, dialogues, ...presentation } = intro;
        if (!id || !presentation.name || !Array.isArray(dialogues) || !dialogues.length ||
            dialogues.some(group => !Array.isArray(group) || !group.length || group.some(line => typeof line !== "string"))) {
          throw new Error(`Intro "${item.introId}" must have an ID, name, and dialogue groups.`);
        }
        return [{
          ...presentation, id: item.id, type: "speaker", lines: dialogues,
          sceneId: `intro:${item.introId}`
        }];
      }
      return [item];
    }));
    return {
      episode: episodeId,
      beats: expanded.flat(),
      resumeAliases: window.EpisodeAuthoring.getResumeAliases(episodeId)
    };
  }

  // Load a JSON file for the episode, given its directory and ID
  async function loadEpisodeFile(episodeId, directory, id) {
    if (typeof id !== "string" || !/^[A-Za-z0-9_-]+$/.test(id)) {
      throw new Error(`Invalid ${directory} file ID "${id}".`);
    }
    const response = await fetch(`data/episodes/${episodeId}/${directory}/${id}.json`, { cache: "no-cache" });
    if (!response.ok) throw new Error(`Couldn't load ${directory} file "${id}".`);
    return response.json();
  }

  // Normalize a scene beat, ensuring it has the required fields and structure
  function normalizeSceneBeat(beat, sceneId) {
    if (!beat || typeof beat !== "object" || Array.isArray(beat)) {
      throw new Error(`Scene "${sceneId}" contains an invalid beat.`);
    }
    const { type, id, config = {}, text, lines, beatType, choiceFile, branchFile, ...fields } = beat;
    if (typeof type !== "string" || !type) {
      throw new Error(`Scene "${sceneId}" beat "${id}" needs a type.`);
    }
    if (!config || typeof config !== "object" || Array.isArray(config)) {
      throw new Error(`Scene "${sceneId}" beat "${id}" has an invalid config.`);
    }
    const result = { ...config, ...fields, id, type, sceneId: `scene:${sceneId}` };
    if (type === "beat") {
      if (typeof beatType !== "string" || !beatType) throw new Error(`Scene "${sceneId}" beat "${id}" needs a beatType.`);
      result.type = beatType;
    } else if (type === "choose" || type === "branch") {
      const directory = type === "choose" ? "choices" : "branches";
      const file = type === "choose" ? choiceFile : branchFile;
      const match = typeof file === "string" && new RegExp(`^${directory}/([A-Za-z0-9_-]+)\\.json$`).exec(file);
      if (!match) throw new Error(`Scene "${sceneId}" beat "${id}" has an invalid ${directory} file.`);
      result.type = type === "choose" ? "choice" : "type-branch";
      result[type === "choose" ? "choiceId" : "branchId"] = match[1];
    } else if (["dialogue", "narrator", "speaker"].includes(type)) {
      const content = lines ?? text;
      if (typeof content === "string") result.lines = [[content]];
      else if (Array.isArray(content) && content.every(line => typeof line === "string")) result.lines = [content];
      else if (Array.isArray(content) && content.every(group => Array.isArray(group) && group.every(line => typeof line === "string"))) result.lines = content;
      else throw new Error(`Scene "${sceneId}" beat "${id}" has invalid dialogue lines.`);
      if (!result.lines.length || result.lines.some(group => !group.length)) {
        throw new Error(`Scene "${sceneId}" beat "${id}" has empty dialogue lines.`);
      }
    } else if (lines != null) {
      result.lines = lines;
    }
    return result;
  }

  // Load a choice's data from the server
  async function loadChoice(episodeId, choiceId) {
    const key = `${episodeId}/${choiceId}`;
    if (!choiceCache.has(key)) {
      choiceCache.set(key, (async () => {
        const response = await fetch(`data/episodes/${episodeId}/choices/${choiceId}.json`, { cache: "no-cache" });
        if (!response.ok) throw new Error(`Couldn't load choice "${choiceId}".`);
        return response.json();
      })());
    }
    return choiceCache.get(key);
  }

  // Load a type-branch definition from the episode's branches folder
  async function loadBranch(episodeId, branchId) {
    const key = `${episodeId}/${branchId}`;
    if (!branchCache.has(key)) {
      branchCache.set(key, (async () => {
        const response = await fetch(`data/episodes/${episodeId}/branches/${branchId}.json`, { cache: "no-cache" });
        if (!response.ok) throw new Error(`Couldn't load type branch "${branchId}".`);
        return response.json();
      })());
    }
    return branchCache.get(key);
  }

  // Expose the public API of the EpisodeLoader module
  return { load, expand, loadChoice, loadBranch };
})();