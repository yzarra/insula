{
// Epissode 1 Orchestrator

EpisodeAuthoring.register("s1e1", [
  // #1 - Opening Lines
  scene("opening-titles"),

  // #2 - Character Creation
  scene("customization"),

  // #3 - Meet Claire
  scene("meet-claire"),
  intro("7", "claire-intro"),
  scene("claire-convo"),

  // #4 - Meet Sasha
  intro("12", "sasha-intro"),
  scene("meet-sasha"),
  scene("sasha-convo"),

  // #5 - Meet Faith
  intro("24", "faith-intro"),
  scene("faith-convo"),

  // #6 - Meet Kaleigh
  intro("26", "kaleigh-intro"),
  scene("kaleigh-convo"),

  // #7 - Meet The Boys
  scene("meet-boys"),
  intro("29", "theo-intro"),
  intro("30", "raf-intro"),
  intro("31", "eric-intro"),
  intro("32", "jonah-intro"),
  intro("33", "kiran-intro"),

  // #8 - Score Recap
  scene("score-recap")
// End of Episode 1
], { resumeAliases: { "27": "28" } });
}
