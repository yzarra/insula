// yeah u know what this is
const ZODIAC_COMPAT = {

  Aries: {
    Aries: 1,
    Taurus: 0,
    Gemini: 1,
    Cancer: -1,
    Leo: 1,
    Virgo: 0,
    Libra: 1,
    Scorpio: 0,
    Sagittarius: 1,
    Capricorn: -1,
    Aquarius: 1,
    Pisces: 0
  },

  Taurus: {
    Aries: 0,
    Taurus: 1,
    Gemini: 0,
    Cancer: 1,
    Leo: -1,
    Virgo: 1,
    Libra: 0,
    Scorpio: 1,
    Sagittarius: 0,
    Capricorn: 1,
    Aquarius: -1,
    Pisces: 1
  },

  Gemini: {
    Aries: 1,
    Taurus: 0,
    Gemini: 1,
    Cancer: 0,
    Leo: 1,
    Virgo: -1,
    Libra: 1,
    Scorpio: 0,
    Sagittarius: 1,
    Capricorn: 0,
    Aquarius: 1,
    Pisces: -1
  },

  Cancer: {
    Aries: -1,
    Taurus: 1,
    Gemini: 0,
    Cancer: 1,
    Leo: 0,
    Virgo: 1,
    Libra: -1,
    Scorpio: 1,
    Sagittarius: 0,
    Capricorn: 1,
    Aquarius: 0,
    Pisces: 1
  },

  Leo: {
    Aries: 1,
    Taurus: -1,
    Gemini: 1,
    Cancer: 0,
    Leo: 1,
    Virgo: 0,
    Libra: 1,
    Scorpio: -1,
    Sagittarius: 1,
    Capricorn: 0,
    Aquarius: 1,
    Pisces: -1
  },

  Virgo: {
    Aries: 0,
    Taurus: 1,
    Gemini: -1,
    Cancer: 1,
    Leo: 0,
    Virgo: 1,
    Libra: 0,
    Scorpio: 1,
    Sagittarius: -1,
    Capricorn: 1,
    Aquarius: 0,
    Pisces: 1
  },

  Libra: {
    Aries: 1,
    Taurus: 0,
    Gemini: 1,
    Cancer: -1,
    Leo: 1,
    Virgo: 0,
    Libra: 1,
    Scorpio: 0,
    Sagittarius: 1,
    Capricorn: -1,
    Aquarius: 1,
    Pisces: 0
  },

  Scorpio: {
    Aries: 0,
    Taurus: 1,
    Gemini: 0,
    Cancer: 1,
    Leo: -1,
    Virgo: 1,
    Libra: 0,
    Scorpio: 1,
    Sagittarius: 0,
    Capricorn: 1,
    Aquarius: -1,
    Pisces: 1
  },

  Sagittarius: {
    Aries: 1,
    Taurus: 0,
    Gemini: 1,
    Cancer: 0,
    Leo: 1,
    Virgo: -1,
    Libra: 1,
    Scorpio: 0,
    Sagittarius: 1,
    Capricorn: 0,
    Aquarius: 1,
    Pisces: -1
  },

  Capricorn: {
    Aries: -1,
    Taurus: 1,
    Gemini: -1,
    Cancer: 1,
    Leo: -1,
    Virgo: 1,
    Libra: -1,
    Scorpio: 1,
    Sagittarius: -1,
    Capricorn: 1,
    Aquarius: -1,
    Pisces: 1
  },

  Aquarius: {
    Aries: 1,
    Taurus: -1,
    Gemini: 1,
    Cancer: 0,
    Leo: 1,
    Virgo: 0,
    Libra: 1,
    Scorpio: -1,
    Sagittarius: 1,
    Capricorn: 0,
    Aquarius: 1,
    Pisces: 0
  },

  Pisces: {
    Aries: 0,
    Taurus: 1,
    Gemini: -1,
    Cancer: 1,
    Leo: 0,
    Virgo: 1,
    Libra: 0,
    Scorpio: 1,
    Sagittarius: -1,
    Capricorn: 1,
    Aquarius: 0,
    Pisces: 1
  }

};

// Get the compatibility score between two zodiac signs
function zodiacCompatScore(mcSign, otherSign) {
  if (!mcSign || !otherSign) return 0;
  return ZODIAC_COMPAT[mcSign]?.[otherSign] ?? 0;
}