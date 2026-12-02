# SQE — Squarespace Code bloko turinio redaktorius (v0.1.0)

Squarespace redaktoriuje Code blokų tekstus, spalvas, mygtukus, paveikslėlius ir pasikartojančius elementus paverčia paprastais laukais. Viena eilutė Code Injection skiltyje, vienas failas GitHub'e, veikia bet kuriame projekte.

## Failai

- `sqe.js` – pats įrankis (vienintelis failas, kurį reikia talpinti).
- `KONVENCIJA.md` – atributų aprašas ir instrukcija Claude projektui.
- `pavyzdys-blokas.html` – pavyzdinis blokas testavimui.
- `test/index.html` – vietinis testas be Squarespace (atidarykite naršyklėje).

## 1. GitHub ir CDN

1. Sukurkite **viešą** repozitoriją, pvz. `sqe-editor`, ir įkelkite šiuos failus.
2. Sukurkite versijos žymą (Releases → Draft a new release → tag `v0.1.0`).
3. Failas bus pasiekiamas per jsDelivr:
   `https://cdn.jsdelivr.net/gh/<GITHUB-VARTOTOJAS>/sqe-editor@v0.1.0/sqe.js`

Visada naudokite konkrečią versijos žymą, ne `@main`: jsDelivr talpina failus spartinančioje atmintyje, todėl `@main` atnaujinimai gali pasiekti svetaines tik po kelių valandų. Išleidę naują versiją, pakeiskite žymą Code Injection eilutėje.

## 2. Įdiegimas svetainėje

Squarespace: **Settings → Developer Tools → Code Injection → Footer** (senesnėse versijose **Settings → Advanced → Code Injection**). Įklijuokite:

```html
<script src="https://cdn.jsdelivr.net/gh/<GITHUB-VARTOTOJAS>/sqe-editor@v0.1.0/sqe.js" defer></script>
```

Viešame puslapyje skriptas tik patikrina, ar atidarytas redaktorius, ir iškart baigia darbą. Code Injection prieinamas ne visuose Squarespace planuose.

## 3. Testavimas (demoside.squarespace.com/test-claude)

1. Puslapyje `test-claude` pridėkite Code bloką ir įklijuokite `pavyzdys-blokas.html` turinį.
2. Išsaugokite puslapį ir atidarykite jį redagavimo režimu.
3. Apačioje dešinėje atsiras mygtukas **Turinys**. Atidarykite jį.
4. Atidarykite Code bloko redagavimą (Edit). Panelėje turi atsirasti laukai.
5. Pakeiskite antraštę, spalvą, pridėkite DUK punktą, spauskite **Perkelti į kodo bloką**, tada išsaugokite bloką ir puslapį.

**Jei laukai neatsiranda** (4 žingsnis): Squarespace kodo redaktoriaus vidinė sandara nėra dokumentuota, todėl pirmame bandyme jos atpažinimą gali reikėti pataisyti. Kai Code blokas atidarytas, panelėje spauskite **Diagnostika** ir atsiųskite nukopijuotą tekstą. Kol pataisysime, veikia atsarginis kelias: **Kopijuoti HTML** ir įklijuoti kodą į bloką rankiniu būdu.

Papildomam derinimui naršyklės konsolėje: `localStorage.setItem('sqe-debug','1')`.

## Žinomi apribojimai (v0.1.0)

- Paveikslėliai keičiami įklijuojant adresą; Squarespace Asset Library naršyklės kol kas nėra.
- Įrašant kodas perserializuojamas: turinys nekinta, bet gali minimaliai pasikeisti formatavimas (pvz., `&` nuorodose virsta `&amp;`).
- Jei bloko skriptai keičia pažymėtus elementus, gyva peržiūra tam blokui išjungiama (pakeitimai matomi po perkėlimo).
- Pasiūlymai nuorodų laukui imami iš puslapyje esančių vidinių nuorodų.
