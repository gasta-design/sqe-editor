# SQE — innholdsredigering for Squarespace-kodeblokker (v0.3.0)

Gjør tekster, farger, knapper, bilder og gjentatte elementer i Squarespace-kodeblokker om til enkle felt i Squarespace-redigeringsverktøyet. Én linje i Code Injection, én fil på GitHub, fungerer i alle prosjekter.

## Filer

- `sqe.js` – selve verktøyet (den eneste filen som må lastes inn).
- `KONVENSJON.md` – beskrivelse av attributtene og instruksjon til Claude-prosjektet.
- `eksempel-blokk.html` – eksempelblokk for testing.
- `test/index.html` – lokal test uten Squarespace (åpnes i nettleseren).

## 1. Installasjon på et nettsted

Squarespace: **Pages → Custom Code → Code Injection → Footer** (søk etter «code injection» i Settings hvis du ikke finner den). Legg linjen til nederst, under eventuell eksisterende kode:

```html
<script src="https://cdn.jsdelivr.net/gh/gasta-design/sqe-editor@v0.3.0/sqe.js" defer></script>
```

På den offentlige siden sjekker skriptet bare om redigeringsverktøyet er åpent, og avslutter umiddelbart. Code Injection er ikke tilgjengelig i alle Squarespace-abonnementer.

## 2. Bruk

1. Legg til en kodeblokk (i blokkmenyen heter den **Code (Legacy)**), lim inn HTML som følger `KONVENSJON.md`, og lagre siden.
2. Åpne siden i redigeringsverktøyet. Knappen **Edit custom code** vises i verktøylinjen øverst, ved siden av den svarte **Edit**-knappen (i redigeringsmodus ved siden av **Save/Exit**). Snarvei: **Alt + Shift + I**. Åpnes redigeringsverktøyet fra et annet domene, vises i stedet fanen **Innhold** på venstre kant. Med ⇆ øverst i panelet flytter du panelet til høyre side.
3. Åpne redigering av kodeblokken (Edit). Feltene vises i panelet.
4. Gjør endringene, trykk **Overfør til kodeblokken**, og lagre deretter blokken og siden.

Hvis feltene ikke vises i trinn 3: Squarespace dokumenterer ikke hvordan koderedigereren er bygget, så gjenkjenningen kan trenge justering. Med kodeblokken åpen trykker du **Diagnostikk** i panelet og sender den kopierte teksten til utvikleren. I mellomtiden fungerer **Kopier HTML** og manuell innliming i blokken.

For ekstra feilsøking, skriv i nettleserkonsollen: `localStorage.setItem('sqe-debug','1')`.

## 3. Nye versjoner

Bruk alltid en bestemt versjonstagg, ikke `@main`: jsDelivr mellomlagrer filer, så endringer på `@main` kan bruke flere timer på å nå nettstedene. Når en ny versjon er publisert (GitHub → Releases), bytt tagg i Code Injection-linjen på hvert nettsted.

## Kjente begrensninger (v0.3.0)

- Bilder byttes ved å lime inn en adresse; det finnes ingen bla-funksjon for Squarespace Asset Library ennå.
- Ved lagring blir koden serialisert på nytt: innholdet er det samme, men formateringen kan endre seg litt (f.eks. blir `&` i lenker til `&amp;`).
- Hvis skript i blokken endrer merkede elementer, slås direkte forhåndsvisning av for den blokken (endringene vises etter overføring).
- Forslag i lenkefeltet hentes fra interne lenker på siden.
