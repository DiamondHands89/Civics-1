# We the Players

Explore how the United States government really works.

A learning game from **Diamond Hands Development**, playable in any browser on phone, tablet or desktop, and
listed under **Learning** in Diamond Hub.

An interactive tour of US civics. The grade you pick sets the difficulty tier: Citizen (K–5),
Representative (6–8), Senator (9–10) and Justice (11–12).

- **Explore the Government**: a map from "We the People" through the Constitution to the three branches
  (Congress, Senate, House; President, Vice President and Cabinet; the courts), the states and your rights. Each
  part has facts for your tier and a five-question quick check.
- **Trivia Run**: ten questions from a bank of 130, from the flag and the capital up to Marbury v. Madison,
  selective incorporation and the War Powers Resolution, each with an explanation.
- **Bill to Law**: put the steps of lawmaking in order. Higher tiers add committees, a conference committee,
  a filibuster and a veto override.
- **Checks & Balances**: say which branch holds each power and, from the Representative tier up, which branch it
  checks.

Content lives in `js/civics.js` and reflects the Constitution and federal law as of 2026. It never names current
officeholders, so it doesn't go out of date after an election.

## Run it

```
python3 -m http.server 8000      # then open http://localhost:8000
```

Any static file server works. Opening `index.html` straight from disk won't work, because browsers block
JavaScript modules on `file://` URLs. There is no build step.

## Deploy on GitHub Pages

Settings → Pages → Deploy from a branch → `main` / root. The `.nojekyll` file is already in place. The game then
lives at `https://diamondhands89.github.io/Civics-1/`, which is the address Diamond Hub links to.

## Classroom Credits

We the Players is a Diamond Hands learning game for **Civics & Government (Social Studies, Civics and U.S. History courses)**. Every finished round earns Classroom Credits; the most
a round can earn grows exponentially with the grade the player picks (K–5: 1–10, middle school: 18–54, high school:
94–503). A round under 50% correct earns nothing. Trivia Runs and Checks & Balances earn a full round; quick checks and Bill to Law earn half.

- Opened from Diamond Hub, the game knows the student and the hub's address, and tags each round with the student.
- If the game and the hub share a site (both on `diamondhands89.github.io`), the hub reads the rounds directly.
  Otherwise the **Send to Diamond Hub** button on the home screen carries them over in a link.
- Teachers see the credits in Diamond Classroom, under the rules they set for their class (daily or weekly,
  minimum minutes, cap, minimum grade, and only courses aligned with Civics & Government (Social Studies, Civics and U.S. History courses)).

`js/classroom.js` is shared, unchanged, with Diamond Hub and the other learning games; `js/kit.js` and
`css/kit.css` are shared by the games. Update every copy together.

## Files

```
index.html        screens: home, map, quiz, Bill to Law, Checks & Balances, results
css/style.css     look
js/main.js        the game
js/civics.js      questions, map facts, bill steps and checks
js/classroom.js   Classroom Credits (shared with Diamond Hub)
js/kit.js         shared game helpers: grade picker, sound, confetti, storage
css/kit.css       shared styles for the grade picker and Classroom Credits card
icon.svg          favicon
```
