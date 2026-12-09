EpisodeAuthoring.register("s1e1", [
  dialogue("1",
    [
      [
        "Ten hot singles.",
        "One hot insula.",
        "Thirty hot days."
      ],
      [
        "Build connections.",
        "Break them.",
        "But be careful; every word leaves an echo."
      ],
      [
        "Welcome to Insula.",
        "You came here looking for love.",
        "Everyone else says they did too."
      ]
    ]
  ),
  beat("2", "customizer"),
  beat("3", "outfit",
    {
      "category": "Swimwear"
    }
  ),
  beat("4", "profile-quiz"),
  narrator("5",
    [
      [
        "*MC walks into the pond*"
      ],
      [
        "An athletic looking blonde girl is standing there alone.",
        "She lights up when she sees you, waving and smiling as you approach."
      ]
    ],
    {
      "background": "images/backgrounds/thePond.jpg"
    }
  ),
  speaker("6",
    [
      [
        "Hiiiii! I'm Claire, it's so nice to meet you!"
      ]
    ],
    {
      "name": "Claire",
      "image": "images/characters/girlSketches/Claire.jpg",
      "background": "images/backgrounds/thePond.jpg",
      "expression": "happy",
      "outfitCategory": "swimwear"
    }
  ),
  speaker("7",
    [
      [
        "Hiiii, I'm Claire! I'm 22, and I work in early childhood education!"
      ],
      [
        "Can you tell? Everyone always says they can tell."
      ],
      [
        "I'm looking for a guy who's funny, nice. I don't really care about appearance."
      ],
      [
        "I like hiking, pilates, I honestly like pretty much anything."
      ],
      [
        "I'm looking to be friends with all the girls and maybe find a boyfriend too!"
      ]
    ],
    {
      "name": "Claire",
      "image": "images/characters/girlSketches/Claire.jpg",
      "background": "images/backgrounds/echoChamber.jpg",
      "portraitSize": "large",
      "expressions": ["happy", "shocked", "flirty", "happy", "flirty"],
      "outfitCategory": "swimwear"
    }
  ),
  choose("8", "choice_01"
  ),
  speaker("9",
    [
      [
        "I'm so excited to meet all the girls!"
      ]
    ],
    {
      "name": "Claire",
      "image": "images/characters/girlSketches/Claire.jpg",
      "background": "images/backgrounds/thePond.jpg",
      "expression": "happy",
      "outfitCategory": "swimwear"
    }
  ),
  choose("10", "choice_02"
  ),
  speaker("11",
    [
      [
        "Oh look! Another girl is coming out now!"
      ]
    ],
    {
      "name": "Claire",
      "image": "images/characters/girlSketches/Claire.jpg",
      "background": "images/backgrounds/thePond.jpg",
      "expression": "shocked",
      "outfitCategory": "swimwear"
    }
  ),
  speaker("12",
    [
      [
        "What's up dude? I'm Sasha, I'm 24, I'm a tattoo artist, and I'm from Toronto."
      ],
      [
        "I'm looking to mess this insula the fuck up."
      ],
      [
        "I like to keep a bit of a roster going, so I can't wait to see what guys you have waiting for me."
      ],
      [
        "I like metal and like hardcore music. Like don't even ask me about Asterisk*."
      ],
      [
        "If any of these guys know Asterisk* I'll literally marry him. Guys or girls.",
        "I'll marry any bitch who knows em."
      ],
      [
        "I would say I'm pretty chill, I like a good bed rot. I don't really have a type — I think I just like men."
      ]
    ],
    {
      "name": "Sasha",
      "image": "images/characters/girlSketches/Sasha.jpg",
      "background": "images/backgrounds/echoChamber.jpg",
      "portraitSize": "large",
      "expression": ["neutral", "deadpan", "deadpan", "flirty", "flirty", "neutral"],
      "outfitCategory": "swimwear"
    }
  ),
  speaker("13",
    [
      [
        "What's up everyone!!! I'm Sasha."
      ]
    ],
    {
      "name": "Sasha",
      "image": "images/characters/girlSketches/Sasha.jpg",
      "background": "images/backgrounds/thePond.jpg",
      "expression": "flirty",
      "outfitCategory": "swimwear"
    }
  ),
  speaker("14",
    [
      [
        "Hi Sasha!!! I'm Claire, it's so nice to meet you! Can I have a hug?"
      ]
    ],
    {
      "name": "Claire",
      "image": "images/characters/girlSketches/Claire.jpg",
      "background": "images/backgrounds/thePond.jpg",
      "expression": "flirty",
      "outfitCategory": "swimwear"
    }
  ),
  speaker("15",
    [
      [
        "Uh… sorry man, I'm not a hugger."
      ]
    ],
    {
      "name": "Sasha",
      "image": "images/characters/girlSketches/Sasha.jpg",
      "background": "images/backgrounds/thePond.jpg",
      "expression": "annoyed",
      "outfitCategory": "swimwear"
    }
  ),
  speaker("16",
    [
      [
        "Oh. Uh.. Sorry!"
      ]
    ],
    {
      "name": "Claire",
      "image": "images/characters/girlSketches/Claire.jpg",
      "background": "images/backgrounds/thePond.jpg",
      "expression": "shocked",
      "outfitCategory": "swimwear"
    }
  ),
  choose("17", "choice_03"
  ),
  speaker("18",
    [
      [
        "Anyway, I can't wait till the boys start getting here. They better be hot."
      ]
    ],
    {
      "name": "Sasha",
      "image": "images/characters/girlSketches/Sasha.jpg",
      "background": "images/backgrounds/thePond.jpg",
      "expression": "flirty",
      "outfitCategory": "swimwear"
    }
  ),
  speaker("19",
    [
      [
        "I'm excited to meet them too! I hope they're all nice"
      ]
    ],
    {
      "name": "Claire",
      "image": "images/characters/girlSketches/Claire.jpg",
      "background": "images/backgrounds/thePond.jpg",
      "expression": "flirty",
      "outfitCategory": "swimwear"
    }
  ),
  speaker("20",
    [
      [
        "Oh honey. They're men."
      ]
    ],
    {
      "name": "Sasha",
      "image": "images/characters/girlSketches/Sasha.jpg",
      "background": "images/backgrounds/thePond.jpg",
      "expression": "deadpan",
      "outfitCategory": "swimwear"
    }
  ),
  beat("21", "type-branch",
    {
      "background": "images/backgrounds/thePond.jpg",
      "intro": [
        [
          "If one of them's {type_pref} then I call dibs!"
        ]
      ],
      "branches": {
        "Funny": [
          [
            "Sasha: Oooh I might have to fight you for him, hun!"
          ],
          [
            "Ha! Good luck!"
          ],
          [
            "Claire: I like funny guys too"
          ],
          [
            "Who doesn't?"
          ],
          [
            "Sasha: Hopefully that leggy girl walking towards us right now"
          ]
        ],
        "Smart": [
          [
            "Claire: ooh like a nerdy guy with glasses. Girl, I see you!"
          ],
          [
            "Sasha: On or off in bed?"
          ],
          [
            "Claire: Oh!"
          ],
          [
            "Sasha: Aww, hun, you're so cute"
          ],
          [
            "Look, there's another girl coming!"
          ]
        ],
        "Obedient": [
          [
            "Sasha: Ha! I like the way you think!"
          ],
          [
            "Claire: Oh look! Another girl's coming! Yay!"
          ]
        ],
        "Toxic": [
          [
            "Sasha: Oh god, I feel you"
          ],
          [
            "Claire: Why would you want someone mean?"
          ],
          [
            "Sasha: Awh, hun, you're so cute"
          ],
          [
            "Look, there's another girl coming!"
          ]
        ],
        "Romantic": [
          [
            "Claire: Awww that's cute! Husband material!"
          ],
          [
            "Sasha: Egh. I'm not really a romance girl"
          ],
          [
            "Claire: Oh really? Why?"
          ],
          [
            "Sasha: Not really my thing. I find it kind of gross"
          ],
          [
            "Nothing wrong with a bouquet from time to time"
          ],
          [
            "Sasha: Ugh. I don't like flowers"
          ],
          [
            "Claire: You don't like flowers???"
          ],
          [
            "Guys, look! There's another girl coming!"
          ]
        ],
        "Ambitious": [
          [
            "Sasha: Oooh so you want him rich?"
          ],
          [
            "The drive is the important part. The boat helps."
          ],
          [
            "Claire: Ooh okay girl! Take us on your billionaire boyfriend's yacht!"
          ],
          [
            "If all goes well"
          ],
          [
            "Claire: Oh look! Another girl's coming! Yay!"
          ]
        ],
        "Sporty": [
          [
            "Claire: Oh that would be fun! You guys could go hiking together!"
          ],
          [
            "Sasha: Ugh I would like that, I love to hike"
          ],
          [
            "Claire: Wow, you don't seem like a hiking girl!"
          ],
          [
            "Sasha: What? Why?"
          ],
          [
            "Claire: Oh not in a bad way! You're just so glam! I love it though, you go girl!"
          ],
          [
            "Guys, look! There's another girl coming!"
          ]
        ]
      },
      "compat": {
        "Funny": {
          "Sasha": 1,
          "Claire": 1
        },
        "Obedient": {
          "Sasha": 2,
          "Claire": -1
        },
        "Toxic": {
          "Sasha": 2,
          "Claire": -2
        },
        "Romantic": {
          "Sasha": -2,
          "Claire": 2
        },
        "Ambitious": {
          "Claire": -2
        },
        "Sporty": {
          "Claire": 1
        }
      }
    }
  ),
  narrator("22",
    [
      [
        "*Faith walks up to the girls*"
      ]
    ],
    {
      "background": "images/backgrounds/thePond.jpg"
    }
  ),
  speaker("23",
    [
      [
        "Hello, I'm Faith! It's great to meet all of you."
      ]
    ],
    {
      "name": "Faith",
      "image": "images/characters/girlSketches/Faith.jpg",
      "background": "images/backgrounds/thePond.jpg", 
      "expression": "happy",
      "outfitCategory": "swimwear"
    }
  ),
  speaker("24",
    [
      [
        "Hi, I'm Faith, I'm 25, and I'm getting my second degree in marketing."
      ],
      [
        "I'm looking for something serious — like, if you don't wanna wife me up then… you're wrong.",
        "I'm wifey material."
      ],
      [
        "I like to read, watch movies, go to restaurants.",
        "Just let me handle the reservations, baby."
      ],
      [
        "I'm looking for a smart guy that has his life together, with a lot of money. To take me to restaurants.",
        "I really don't mind splitting though."
      ]
    ],
    {
      "name": "Faith",
      "image": "images/characters/girlSketches/Faith.jpg",
      "background": "images/backgrounds/echoChamber.jpg",
      "portraitSize": "large",
      "expression": ["flirty", "neutral", "flirty", "happy"],
      "outfitCategory": "swimwear"
    }
  ),
  narrator("25",
    [
      [
        "*PLACEHOLDER: This is convo w Faith time and Kaleigh enters*"
      ]
    ],
    {
      "background": "images/backgrounds/thePond.jpg"
    }
  ),
  speaker("26",
    [
      [
        "Hey I'm Kaleigh, I'm 23, and I'm studying speech pathology."
      ],
      [
        "Like helping kids with lisps and whatever."
      ],
      [
        "I'm here to hopefully find a cool guy. That I like.",
        "That would be nice."
      ],
      [
        "I'm a huge swiftie — like literally give me a second of any song, I'll guess it. And probably cry.",
        "I love her so much."
      ],
      [
        "I'm looking for a guy who's like nice, funny, and not bad on the eyes."
      ],
      [
        "I'm kind of weird so I need a guy who can handle that.",
        "And he has to be emotionally mature — like I do not want another guy I have to take care of."
      ]
    ],
    {
      "name": "Kaleigh",
      "image": "images/characters/girlSketches/Kaleigh.jpg",
      "background": "images/backgrounds/echoChamber.jpg",
      "portraitSize": "large",
      "expression": ["happy", "neutral", "happy", "happy", "happy", "neutral"],
      "outfitCategory": "swimwear"
    }
  ),
  narrator("27",
    [
      [
        "*PLACEHOLDER: This is convo w Faith time*"
      ]
    ],
    {
      "background": "images/backgrounds/thePond.jpg"
    }
  ),
  narrator("28",
    [
      [
        "*Guys enter one by one — just showing intros for now until dialogue is written*"
      ]
    ],
    {
      "background": "images/backgrounds/thePond.jpg"
    }
  ),
  speaker("29",
    [
      [
        "Hey, I'm Théo. Yes, with an accent aigu. It's short for Théophile.",
        "Yes, I'm French."
      ],
      [
        "And you know what they say about French boys.",
        "There's a reason they call it French kissing."
      ],
      [
        "I'm 26, I'm a DJ, but I'm not playing some dumb shit though — I play underground places.",
        "Maybe I'll let you in."
      ],
      [
        "I'm looking for some fun this summer. Nothing serious."
      ],
      [
        "I don't really like to stick to one girl, I definitely have commitment issues.",
        "If we click, we click, it's all chemistry."
      ],
      [
        "I don't really have a type, but I'll definitely have fun trying all of them out."
      ]
    ],
    {
      "name": "Théo",
      "image": "images/characters/boyCelebs/Theo.jpg",
      "background": "images/backgrounds/echoChamber.jpg",
      "portraitSize": "large"
    }
  ),
  speaker("30",
    [
      [
        "Hey, I'm Raf. I'm 25, and I work in software development."
      ],
      [
        "I like watching TV. I do HEMA in my free time. It's like fighting with historical swords and… I don't know."
      ],
      [
        "It's not as cool as it sounds. Actually, I don't know if it sounds that cool.",
        "… ."
      ],
      [
        "Yeah, I hope one of the girls talks to me first."
      ]
    ],
    {
      "name": "Raf",
      "image": "images/characters/boyCelebs/Raf.jpg",
      "background": "images/backgrounds/echoChamber.jpg",
      "portraitSize": "large"
    }
  ),
  speaker("31",
    [
      [
        "What's up!!!! I'm Eric, I'm 24, I'm a gym teacher."
      ],
      [
        "Some people say I have the same maturity as the kids I teach.",
        "Nah, I don't think so — but I do like to joke around sometimes."
      ],
      [
        "I like dodgeball, I like pelting the kids when they're not paying attention.",
        "All in good fun, man, the kids love me! I swear! The other teachers… 50/50."
      ],
      [
        "I'm looking for a lady to laugh at my jokes.",
        "If she can roast me back… that's my wife."
      ]
    ],
    {
      "name": "Eric",
      "image": "images/characters/boyCelebs/Eric.jpg",
      "background": "images/backgrounds/echoChamber.jpg",
      "portraitSize": "large"
    }
  ),
  speaker("32",
    [
      [
        "Hey, I'm Jonah, I'm 26, and I'm a physiotherapist."
      ],
      [
        "I like to hang out with my friends, drive around, I don't know.",
        "Go fishing."
      ],
      [
        "I'm looking for a girl who's nice, good-looking, loyal.",
        "Happy wife, happy life."
      ]
    ],
    {
      "name": "Jonah",
      "image": "images/characters/boyCelebs/Jonah.jpg",
      "background": "images/backgrounds/echoChamber.jpg",
      "portraitSize": "large"
    }
  ),
  speaker("33",
    [
      [
        "Hey, I'm Kiran, I'm 22, and I'm an Electrical Engineer."
      ],
      [
        "I like to tell girls I do Aerospace though.",
        "Sounds cooler."
      ],
      [
        "I'm looking for, well, I guess I'm looking for a cute girl. I usually like the ones that have an innocent look.",
        "But really I'm looking for any girl that likes me."
      ],
      [
        "I like gambling, video games, going to the gym.",
        "I just started mogging recently so I thought I'd try my luck here."
      ]
    ],
    {
      "name": "Kiran",
      "image": "images/characters/boyCelebs/Kiran.jpg",
      "background": "images/backgrounds/echoChamber.jpg",
      "portraitSize": "large"
    }
  ),
  beat("34", "score-recap")
]);
