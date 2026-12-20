{
// Epissode 1 Orchestrator

EpisodeAuthoring.register("s1e1", [
  // #1 - Opening Lines
  scene("opening-titles"),

  // #2 - Character Creation
  scene("customization"),

  // #3 - Meet Claire
  scene("meet-claire"),
  intro("claire-intro"),
  scene("claire-convo"),

  // #4 - Meet Sasha
  scene("meet-sasha"),
  intro("sasha-intro"),
  scene("sasha-convo"),

  // #5 - Meet Faith
  scene("faith-convo"),
  intro("faith-intro"),

  // #6 - Meet Kaleigh
  intro("kaleigh-intro"),
  scene("kaleigh-convo"),

  // #7 - Meet The Boys
  scene("meet-boys"),
  intro("theo-intro"),
  intro("raf-intro"),
  intro("eric-intro"),
  intro("jonah-intro"),
  intro("kiran-intro"),

  // #8 - Score Recap
  scene("score-recap")
]);
}
