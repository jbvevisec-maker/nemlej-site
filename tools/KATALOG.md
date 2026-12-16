# Nemlej og Nemtracks katalog

Sådan får nemlej.dk udlejere og udstyr fra Nemtrack. Siden er statisk (GitHub Pages), så kataloget hentes på forhånd af et script og lægges i repoet som en fil. Den besøgendes browser spørger kun Nemtrack om to ting: ledighed i de datoer, man vælger, og udlejerens bookingside i en iframe.

## Kort fortalt

1. `tools/hent_katalog.mjs` henter `GET https://app.nemtrack.dk/api/nemlej/udlejere` med servernøglen i `X-Nemlej-Key`.
2. Svaret tjekkes mod en tilladt-liste. Kun kendte felter læses, alt andet ignoreres. Tekster renses og forkortes, beløb skal være tal, CVR skal være 8 cifre, nøgler og referencer må kun have `A-Z a-z 0-9 _ -`.
3. Hver types billede hentes og gemmes i `img/katalog/<sha1 af adressen>.webp|jpg|png` (højst 2 MB, ellers springes det over). Siden henter aldrig billeder fra Nemtrack.
4. Scriptet skriver `katalog.json` i sitets eget format. Filer skrives kun, når indholdet er ændret, og billeder, der ikke bruges mere, slettes.
5. `katalog.js` læser `katalog.json`. Har den mindst én udlejer, vises den. Ellers vises eksempeldata fra `data.js` som før, med banneret "udlejere, priser og billeder er eksempler".

Hentes kataloget ikke (fejl, forkert svar, ikke JSON), stopper scriptet uden at røre `katalog.json`. Svarer Nemtrack med en tom liste (fx hvis udlejeren slår "Vis på Nemlej" fra), bliver `katalog.json` tom, og siden går tilbage til eksempeldata.

## Hvad siden viser

| Fra kataloget | På siden |
|---|---|
| `name` (udlejer) | udlejerens navn |
| `cvr` | "Du laver aftalen med ..., CVR ...". Uden CVR vises kun navnet |
| `pickup` | afhentningssted og nål på kortet. Kun det, udlejeren selv har slået til. Uden koordinater bruges postnummeret som omtrentligt sted (stiplet nål) |
| `area` | by, hvis der ikke er et afhentningssted |
| `machineTypes[].name`, `specs`, `description`, `picture` | udstyrets navn, én linje specifikation, beskrivelse og billede |
| `category.key` | sitets kategori (se nedenfor) |
| `priceFrom.perDayInclVat` | "fra X kr. pr. døgn" |
| `weekendPrice`, `weekPrice` | weekend- og ugepris (inkl. moms) |
| `deposit.amount` | depositum (ingen moms) |
| `delivery` | "Levering X kr. pr. tur inden for N km" eller "Levering efter aftale" |
| `bookingKey`, `ref` | bookingsiden og ledighed |

Det, kataloget ikke har, vises ikke i rigtig tilstand: ingen "Ledig nu", ingen kørekortmærke, ingen "Velegnet til", "Godt at vide" eller "Med i lejen" pr. udstyr, ingen opdigtede åbningstider og ingen afstand, før man har valgt et sted.

### Kategorier

`katalog.js` har en fast liste (`KAT_MAP`) fra katalogets nøgler til sitets kategorier:

| Nøgle | Kategori |
|---|---|
| `trailers` | Trailere (typen lukket/åben/maskin gættes ud fra navnet, ellers ingen type) |
| `modules` | Mandskabsvogne |
| `excavators` | Maskiner, minigravere |
| `vans` | Varevogne (gæt) |
| `loaders` | Maskiner, læssere (gæt) |

Kun `trailers`, `modules` og `excavators` står i API-dokumentet. De andre er gæt og skal tjekkes mod Nemtracks standardkatalog (`RentalCategories.CATALOG`). En ukendt nøgle eller `null` (kontoens egen kategori) bliver "Andet": det vises på forsiden, på kortet og i søgning, men ikke i menuerne.

## I browseren

- **Ledighed:** når man har valgt begge datoer, spørger siden `GET https://app.nemtrack.dk/api/nemlej/udlejere/{nøgle}/ledighed?type=&fra=&til=`. Simpel GET uden egne headers og uden cookies. Kun kort, der er synlige på skærmen, spørger, og svar huskes kun i hukommelsen, så længe siden er åben. Højst tre kald ad gangen. 404, 429 og fejl giver "Se ledighed i bookingen" i stedet for en påstand.
- **Bookingside:** `udstyr.html` viser `https://app.nemtrack.dk/booking/<nøgle>?source=nemlej&type=<ref>[&fra=&til=]&visning=kompakt` i en iframe. Datoer sendes kun med, når begge er gyldige. Siden lytter kun på beskeder fra `https://app.nemtrack.dk` med `type: "nemlej-booking"` og bruger kun `height` (300 til 3000 px) og `status: "sendt"`. Der er altid en knap "Åbn bookingen i nyt vindue".
- **Ingen cookies og intet lager:** hverken `localStorage` eller `sessionStorage`. `privatliv.html` og `cookies.html` beskriver kaldene til Nemtrack.

## Test uden nøgle

```
node tools/hent_katalog.mjs --demo
```

Læser den fiktive fixture `tools/katalog-demo.json` (præcis samme form som API-svaret, tre opdigtede udlejere) og skriver `katalog.demo.json` og `img/katalog-demo/`. Begge står i `.gitignore`. Billederne i fixturen peger på sitets egne billeder (sidste led i stien er navnet på en fil i `img/`).

Se siden med kataloget lokalt: tilføj `?kilde=katalog` (fx `kort.html?kilde=katalog`). Lokalt bruges `katalog.demo.json`, når `katalog.json` er tom. `?kilde=demo` tvinger eksempeldata. Parameteren følger med, når man klikker videre.

En anden fixture, fx med én udlejer: `node tools/hent_katalog.mjs --demo --fixture=sti/til/fil.json`.

Lokalt svarer Nemtrack ikke på ledighed (CORS tillader kun nemlej.dk), så kortene viser "Se ledighed i bookingen", og konsollen viser en CORS-fejl. Det er forventet.

## Go-live

1. Release 1219 (kataloget, trin 2 til 4) er i drift på app.nemtrack.dk, og sikkerhedsgennemgangen af trin 2 er færdig.
2. Superadmin sætter flueben ved Nemlej på kunden (Kunder, kunden, Moduler).
3. Udlejeren slår "Vis på Nemlej" til under Udlejning, Indstillinger, vælger maskintyper og eventuelt afhentningssted, levering og CVR (Mit firma).
4. Tjek, at kataloget svarer: `NEMLEJ_KEY=... node tools/hent_katalog.mjs` lokalt. Se `katalog.json` og siderne igennem, uden `?kilde`.
5. Jonas lægger servernøglen som repo-secret `NEMLEJ_KEY` (Settings, Secrets and variables, Actions). Nøglen må aldrig stå i en fil, en commit eller en log.
6. Workflowet flyttes: `git mv tools/workflow-hent-katalog.yml .github/workflows/hent-katalog.yml`. Kør det med hånden første gang, og slå derefter `schedule` til i filen.
7. Banneret skifter selv til "udstyr og priser kommer direkte fra udlejerne", når `katalog.json` har udlejere.

## Filer

- `tools/hent_katalog.mjs`: hentescriptet (Node 18+, ingen afhængigheder).
- `tools/katalog-demo.json`: fiktiv fixture i API-formen.
- `tools/workflow-hent-katalog.yml`: skabelon til GitHub Actions (ikke aktiv).
- `katalog.json`: kataloget i sitets format (tom indtil go-live).
- `katalog.js`: vælger kilde, mapper til sitets udstyr, ledighed.
- `img/katalog/`: udlejernes billeder. `img/ingen-billede.svg` bruges, når en type ikke har et billede.

Bemærk: mappen `tools/` ligger i repoet og bliver derfor også vist på nemlej.dk/tools/. Der står intet hemmeligt i den.
