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

Kategorien kommer kun fra katalogets `category.key`, som udlejeren selv vælger pr. maskintype. Nemlej gætter aldrig ud fra navnet i rigtig tilstand (heller ikke trailertype). Listen står ét sted: i `katalog.js` mellem `// KATEGORIER START` og `// KATEGORIER SLUT`. `tools/byg_sider.mjs` læser den samme blok.

| Nøgle | Kategori | Adresse |
|---|---|---|
| `excavators` | Gravemaskiner og minigravere | `/lej/minigraver/` |
| `compaction` | Komprimering | `/lej/pladevibrator/` |
| `forklifts` | Gaffeltrucks og teleskoplæssere | `/lej/gaffeltruck/` |
| `lifts` | Lifte | `/lej/lift/` |
| `cranes` | Kraner | `/lej/kran/` |
| `generators` | Generatorer og kompressorer | `/lej/generator/` |
| `heating` | Varme og affugtning | `/lej/affugter/` |
| `modules` | Skurvogne og moduler (også mandskabsvogne på hjul) | `/lej/skurvogn/` |
| `trailers` | Trailere og letvogne | `/lej/trailer/` |
| `scaffolding` | Stilladser og hegn | `/lej/stillads/` |
| `vehicles` | Biler og varebiler (også mandskabsbiler) | `/lej/varebil/` |
| `tools` | Værktøj og rengøring | `/lej/vaerktoej/` |

`null` eller en ukendt nøgle er udlejerens egen kategori: navnet fra kataloget (`category.name`) og en adresse lavet af navnet, fx `/lej/komprimering/`. En kategori uden udstyr har ingen side og står ikke i menuerne.

Valgfrie felter, der kun vises, når de findes: `website` (udlejerens hjemmeside, kun https) og `totalWeightKg` (totalvægt pr. type). Flere billeder og logo bruges ikke endnu.

## Statiske sider (tools/byg_sider.mjs)

Google og AI-crawlere kører ikke JavaScript. Derfor bygges udstyr, priser og udlejere også som færdig HTML. Én kommando henter og bygger:

```
node tools/hent_katalog.mjs && node tools/byg_sider.mjs
```

| Side | Adresse | Indekseres ved lancering, når |
|---|---|---|
| Kategori | `/lej/<kategori>/` | mindst én type med beskrivelse eller billede |
| By | `/lej/<kategori>/<by>/` | se doorway-reglen nedenfor |
| Udlejer | `/udlejer/<navn-by>/` | CVR og mindst én type med beskrivelse eller billede |
| Udstyr | `/udlejer/<navn-by>/<type>/` | typen har beskrivelse eller billede (ellers `noindex,follow` og ikke i sitemap) |
| Guide | `/guides/<emne>/` | altid. Kilden er `tools/guider/<emne>.html` (meta som JSON øverst, så brødteksten) |

By-sider bygges kun, når alle fire holder (SOEGEORD-NEMLEJ.md 3.2): et afhentningssted højst `byRadiusKm` (15) km fra byen, byen har mindst `minIndbyggere` (10.000) indbyggere eller udlejeren ligger i byen, mindst én udfyldt type (beskrivelse eller billede, dagspris, postnummer), og listen er ikke den samme som på en større bys side. Byer og indbyggertal står i `tools/byer.json` (Danmarks Statistik, BY3, 1. januar 2026) og slås op på postnummer i `steder.json`, aldrig på navn. Et kort lokalt afsnit til en by kan skrives i `tools/bytekster/<by>.html`. Uden det står der intet.

Generatoren skriver også:
- `sitemap.xml` (indeks) og `sitemap-sider.xml`, `sitemap-lej.xml`, `sitemap-udlejere.xml`, `sitemap-guides.xml` med billeder. Kun sider, der må indekseres.
- `llms.txt`: fast tekst plus lister over kategorier, udlejere og priser fra rigtige data. Ingen data, ingen liste.
- `sider.json`: hvilke statiske sider der findes. `katalog.js` bruger den til at linke menu, forside, kort og kategorisider til de faste adresser. `udstyr.html?id=` virker stadig, men har canonical til typesiden.
- `tools/redirects.txt`: gamle adresser til nye (de gamle guides). På GitHub Pages står der en tynd side med canonical og meta refresh på den gamle adresse. På nginx bliver hver linje til `location = /gammel.html { return 301 /ny/; }`.
- `tools/sidedatoer.json`: "Opdateret" på en side skifter kun, når sidens indhold ændrer sig. Så committer workflowet ikke hver halve time.
- Sider, der ikke findes mere (fx en udlejer, der slår Nemlej fra), slettes fra `lej/`, `udlejer/` og `guides/`.

Regler, generatoren følger: titel højst 60 tegn og beskrivelse 70 til 160 tegn, canonical på alle sider, `noindex` på alt, så længe `LANCERET` er `false` i `tools/indstillinger.json`. Prisboksen bruger kun rigtige priser: under tre udlejere nævnes de ved navn, en midterpris kun ved fem eller flere, og ledighed står aldrig som fast faktum. Schema: Organization og WebSite på forsiden, BreadcrumbList overalt, ItemList på kategori- og bysider, LocalBusiness på udlejere (adresse kun som offentligt afhentningssted), Product og Offer med pris pr. døgn inkl. moms på udstyr, Article og FAQPage på guides. Aldrig AggregateRating eller Review.

### Test med demo-data

```
node tools/hent_katalog.mjs --demo && node tools/byg_sider.mjs --demo && node tools/tjek_sider.mjs
```

Skriver en kopi af sitet i `_preview/` (git-ignoreret) med de opdigtede udlejere fra `tools/katalog-demo.json`, så intet opdigtet havner i de committede sider. JavaScript-siderne i `_preview/` kører i rigtig tilstand med demo-kataloget. `tools/tjek_sider.mjs` tjekker, at alle ld+json-blokke kan læses, at alle interne links og billeder findes, titel- og beskrivelseslængder, og at alt har `noindex`, så længe sitet ikke er lanceret. `node tools/tjek_sider.mjs .` tjekker sitet selv.

### Lancering

1. Fjern eksempeldata og testbanner (se AI-SYNLIGHED-NEMLEJ.md).
2. Sæt `"LANCERET": true` i `tools/indstillinger.json` og kør `node tools/byg_sider.mjs`.
3. Kopiér `tools/robots-lancering.txt` til `robots.txt`.

### Senere: cron på VPS'en (ikke sat op)

Når nemlej.dk flytter til egen server (nginx på samme VPS som nemtrack.dk), kan workflowet erstattes af et cron-job. Forslag:

- Repoet klones til fx `/srv/nemlej/site`, og nginx peger `root` på den mappe med `try_files $uri $uri/ =404;` og `location ~ ^/(tools|\.git)/ { return 404; }`.
- Nøglen lægges i en fil, som kun cron-brugeren kan læse, fx `/etc/nemlej/noegle` (mode 600), og læses ind i miljøet. Aldrig i crontab selv.
- Crontab for en bruger uden andre rettigheder:
  ```
  */30 6-23 * * * cd /srv/nemlej/site && { NEMLEJ_KEY="$(cat /etc/nemlej/noegle)" node tools/hent_katalog.mjs && node tools/byg_sider.mjs; } >> /var/log/nemlej-byg.log 2>&1
  ```
- Linjerne i `tools/redirects.txt` bliver til 301 i nginx (se ovenfor). Derefter kan de tynde sider på de gamle adresser slettes.
- Hvis siderne også skal i git, kan cron committe som workflowet gør. Ellers er serveren kilden, og GitHub er kun backup af koden.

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
- `katalog.js`: vælger kilde, mapper til sitets udstyr, ledighed, kategorilisten (KATEGORIER).
- `tools/byg_sider.mjs`: bygger de statiske sider. `tools/tjek_sider.mjs`: tjekker dem.
- `tools/indstillinger.json`: `LANCERET`, domæne, by-radius, mindste indbyggertal og Nemlejs standardtekst.
- `tools/byer.json`: byer med mindst 10.000 indbyggere og deres postnummer (Danmarks Statistik).
- `tools/guider/`: kilden til guiderne. Ret her, ikke i `guides/`.
- `tools/robots-lancering.txt`: robots.txt til lanceringen.
- `sider.css`, `artikel.css`: stil til de genererede sider og guiderne.
- `img/katalog/`: udlejernes billeder. `img/ingen-billede.svg` bruges, når en type ikke har et billede.

Bemærk: mappen `tools/` ligger i repoet og bliver derfor også vist på nemlej.dk/tools/. Der står intet hemmeligt i den.
