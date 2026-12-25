# MEIRUM WORLD RADIO 1.0

Torben Meirums private radioprojekt. Ingen tilknytning til KVI.

Selvstændigt GitHub-repository: https://github.com/hse-safety/radio.
Kort adresse (25 tegn): https://is.gd/meirumradio

Direkte adresse: https://hse-safety.github.io/radio/

Udgivelse: https://github.com/hse-safety/radio/releases/tag/v1.0

## Adskillelse

- Kildekode: mappen MEIRUM WORLD RADIO på skrivebordet.
- Eget Supabase-projekt: MEIRUM WORLD RADIO (`hiejxnffvbkrnexnipww`).
- Egne konti, database, Edge Function og browserlager.
- Egen PWA med scope `./`; ingen service worker på tværs af apps.
- Safety Walks repository og Supabase-projekt ændres ikke.

Radioens Supabase-projekt og GitHub-repository kan lukkes eller slettes uden at ændre Safety Walk. Undgå at lukke hele den fælles konto/organisation.

## Administrator og brugere

Administrator: torben@meirum.eu. Ved første opsætning indtastes denne e-mail og en ny adgangskode på mindst 6 tegn på login-siden. Vælg Første opsætning af administrator og bekræft e-mailen. Log derefter ind igen. Rollen tildeles først efter bekræftet e-mail. Der kopieres ingen adgangskoder fra Safety Walk.

Administrator kan oprette brugere med e-mail og adgangskode på mindst 6 tegn, aktivere/deaktivere, ændre roller, nulstille adgangskoder, logge brugere ud og slette brugere. Der kræves ingen bestemte tegnklasser eller gentagelse af adgangskoden. Supabase Auth håndhæver mindst 6 tegn; kortere adgangskoder afvises også af backend. Ejerens konto er beskyttet i backend.

Serveren tillader kun den senest oprettede login-session. Den tidligere enhed mister adgang til backend straks, og den åbne afspiller stopper ved næste kontrol (højst ca. 10 sekunder i en aktiv browser; baggrundstimer afhænger af browseren). Ved mistet netværk låses appen. Direkte offentlige radiostreams er ikke beskyttet af appens login.

## Udgivelse

GitHub Pages skal bygges fra main, rodmappen. `index.html` er startsiden, så adressen kræver intet filnavn. Tag: `v1.0`. Ingen hemmelige servernøgler i repository.

`database/setup.sql` og `supabase/functions/radio-admin/index.ts` indeholder backend-kilden. Projektet bruger kun en offentlig publishable key i browseren.

Radio Browser bruges fortsat til stationskataloget. Favoritter gemmes pr. bruger og browser. Besøgstæller viser aktive/unikke konti; landeopdeling og sangmetadata fra den tidligere Sites-server findes ikke i GitHub-udgaven. Den oprindelige webapp og Mac-app er uændrede.
