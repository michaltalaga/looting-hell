# Setting: looting Hell

Status: brainstorm, 14 December 2026. This is the theme the game is made in; its look, warbands and missions have been decided since, in the game and in `docs/memory.md`. Related notes are [strategic-layer.md](strategic-layer.md), which explains that themes are providers, and [battle-extension-points.md](battle-extension-points.md), which covers the engine features this setting needs.

As in the other notes, **Decisions** were made by the project owner, **Proposed** is a suggestion that hasn't been confirmed, and **Open** lists what isn't settled.

## 1. Decisions

- **Looting Hell is the first theme.**
- **Public domain sources only**, plus plain-attribution sources (CC BY) where needed. The reason is to keep every way of earning money open: sales, free-to-play with paid cosmetics, ads. So nothing non-commercial, share-alike or GNU-licensed. Share-alike would let anyone reuse paid cosmetic art, and the GNU licence would force us to publish the browser game's source code.
- **Highly asymmetric warbands are a hard requirement.** Warbands must differ as much as they do in Warcry or Mordheim, not be all human the way they are in Frostgrave.
- **The tone is dark first, with black humour as seasoning.** It's an adjustable dial.
- **The art will most likely be AI-generated.** That still needs discussing.

## 2. The pitch

Hell is a city beneath the world, and the richest place in creation. Mammon hoards the gold there, devils keep the relics they stole from churches, and souls are currency. Warbands go down to plunder it. It's a **gold rush, not a crusade**. The Middle Ages already had a name for raiding Hell: *the harrowing of Hell*. The way in is the **Hellmouth**, the giant monster's jaw that stood for Hell's gate in medieval art and in the mystery plays.

## 3. How it differs from Trench Crusade

Trench Crusade proves there's a large audience for war against Hell. That also means we need to look clearly different.

| | Trench Crusade | Looting Hell |
|---|---|---|
| Premise | Hell has come to Earth, and there's a holy war on a front line | Mortals raid Hell's own city for loot |
| Era | The 1914 Great War | The 1500s, the world of Bosch and Bruegel |
| Tone and look | Solemn grimdark, trench grey | Dark with black humour, strange painted colours |
| Hell | The enemy's side of the war | A city with its own society, politics and economy |
| Sides | Faithful against Heretic | None: every warband against every other |
| Battlefield | No man's land | Hell's crowded streets |

Some imagery will overlap anyway, such as armour, monks and devils, because both settings draw on the same Christian picture of Hell. The premise, era, tone and structure stay distinct. We haven't checked how Trench Crusade's war began (see Open questions).

## 4. Tone and art direction (proposed)

- **The world is played straight.** The humour comes from Hell's absurdity and from everyone's greed, never from the game winking at the player.
- **The stakes are real.** Death is permanent, injuries last, and a soul that's lost stays lost.
- **City, light and mood** come from Gustave Doré's engravings for Dante and from Bruegel, especially *The Triumph of Death*. Dark, smoky and crushing.
- **Creatures** come from Bosch, especially the Hell panel of *The Garden of Earthly Delights*, and from Bruegel's *The Fall of the Rebel Angels*. Grotesque, surprising and slightly absurd.
- **Creatures built from parts.** Bosch's creatures are put together from parts: a fish's head on a knight's body, a broken eggshell for a torso. That suggests building models from a kit of interchangeable parts. To be discussed along with the art.

## 5. Hell as a society (proposed)

- **Dante's devils** are bureaucrats and thugs who bicker among themselves.
- **Milton's princes** are rival powers. Mammon dug Hell's gold, and Pandemonium is the capital.
- **The damned** are prisoners serving sentences, and many of them want out.
- So the natives aren't one evil army. They're factions with interests of their own, and you can bribe them, make deals with them or betray them.

## 6. Candidate warbands (proposed)

None of these is final. Two to four of the most different ones are enough to start with.

A warband is named after what inspired it, never after its leader: its leader is a role any fighter can hold. Mad Meg's mob is led by a matriarch, not by Meg herself, as Mordheim's Sisters of Sigmar are led by a matriarch, not by Sigmar.

| Warband | Source | What makes it different |
|---|---|---|
| **Mad Meg's mob** | Bruegel, *Dulle Griet* | Fearless peasant women who carry off anything not nailed down, and can whip a crowd into a riot |
| **Mercenary company** | 16th-century landsknechts | Disciplined, with halberds and early firearms |
| **Mendicant friars** | Medieval church | Relics that burn devils, but that also draw the wardens' attention |
| **Alchemists** | Renaissance alchemy | Come down for infernal ingredients found nowhere else |
| **Monstrous mercenaries** | Pliny, Mandeville, the Hereford map | Dog-headed men, men with faces on their chests, one-footed giants, all hired by mortals |
| **Malebranche** | Dante, *Inferno* 21–22 | A squad of ten named demons with hooks, on duty, so the wardens ignore them |
| **Centaurs of the river of blood** | *Inferno* 12 | Archers |
| **Furies** | *Inferno* 9 | Guardians of the walls of Dis |
| **Bosch's hybrids** | Bosch | Every model is unique |
| **Heretics of the burning tombs** | *Inferno* 10 | The damned, breaking out |
| **Thieves** | *Inferno* 24–25 | Shape-shifters who swap bodies with snakes |
| **Hypocrites** | *Inferno* 23 | Slow, and heavily armoured in gilded lead cloaks |
| **Death's host** | Bruegel, *The Triumph of Death* | A skeleton army that sides with nobody |

## 7. The city and the campaign (proposed)

- **The circles of Hell are districts.** The deeper you go, the richer and the more dangerous it gets.
- **Homes.** Mortal warbands camp at the Hellmouth, and native warbands have lairs inside the city. This is an example of themes changing the shape of the home (strategic-layer.md, 3.4).
- **Ruin and recovery.** Hell repairs itself and resets its punishments. That's the game master's dial between fully recovered and ruined.
- **Loot** is Mammon's gold, stolen relics and souls.

## 8. Crowds and wardens (proposed)

Mordheim's city is empty, but Hell is inhabited. The crowds become part of the game.

- **The crowds are busy.** Each crowd is locked into its punishment and follows a fixed pattern. Examples are the whirlwind that carries the lustful (*Inferno* 5), the slow procession of the hypocrites (23), and the ring of schismatics whom a devil cuts on each lap (28). Crowds act as **moving terrain**: they block sight, slow movement and drag fighters along. Their patterns are fixed, so players can predict them, which also keeps them deterministic for lockstep.
- **Wardens.** An **attention** level rises with violence, shots and alarms. Past set thresholds, wardens come in from the edges of the battlefield and attack whoever is loudest or closest. That gives every battle a clock and a push-your-luck choice between looting quietly and winning loudly.
- **Asymmetry through crowds and wardens.** Devils on duty are ignored by the wardens, or can even call them in. Mortals can disguise themselves as the damned. Mad Meg's mob starts riots. Friars' relics draw attention.
- **Campaign link.** A district's ruin level decides how busy it is. A freshly repaired district is packed, with wardens on patrol and fresh loot. A wrecked district is nearly empty, the way Mordheim's streets are, but picked over.
- **Engine.** To the battle engine, a crowd is a general *moving area* in the battlefield space, and attention is a general rule. The engine knows nothing about Hell. In another theme the same features could be traffic or a swarm. On screen, crowds are drawn with instancing and animated on the graphics card, as fighters are.

## 9. Sources and licensing

Every source below is in the public domain.

| Work | Date | Used for |
|---|---|---|
| Dante Alighieri, *Inferno* | early 1300s | The city of Dis, the circles, the devils, the damned |
| John Milton, *Paradise Lost* | 1667 | Pandemonium, the rival princes, Mammon |
| Hieronymus Bosch, paintings | about 1490–1516 | Creatures |
| Pieter Bruegel the Elder, *Dulle Griet*, *The Triumph of Death*, *The Fall of the Rebel Angels* | about 1562 | Raiders, Death's host, demons |
| Gustave Doré, engravings for the *Inferno* | 1861 | Mood and lighting |
| The harrowing of Hell, mystery plays, the Hellmouth | medieval | The premise and the entrance |
| Pliny the Elder's *Natural History*, *The Travels of Sir John Mandeville*, the Hereford map | 1st century, 14th century, about 1300 | The monstrous races |

- **Translations.** Modern translations of Dante are copyrighted. Quote only public domain translations, such as Longfellow's from 1867, or write our own text.
- **Photos of paintings.** Faithful photographs of public domain paintings aren't protected in the US or the EU. Even so, prefer images that are explicitly marked public domain, such as those on Wikimedia Commons.
- **Names.** Check that every name we invent doesn't clash with an existing game trademark, including Trench Crusade's.

## 10. Open questions

- The name of the setting, and of Hell's city: Dis, Pandemonium or a name of our own.
- Which two to four warbands to build first, for the most asymmetry.
- How souls work: as loot, as currency, as recruits, or as all three.
- Is Death's host a playable warband or the city's own monster?
- How far to go with saints, relics and the clergy. Trench Crusade shows the audience accepts it.
- How Trench Crusade's war began. Check it before finalising the premise, to stay clear of it.
- How the art gets made, probably with AI.
