# SQE-konvensjon for redigerbare kodeblokker

Redigeringsverktøyet viser felt bare for elementer som er merket med `data-sqe-*`-attributter. Alt annet (struktur, CSS, JS) er skjult for kunden og blir ikke endret.

## Attributter

| Attributt | Hvor | Hva kan redigeres |
|---|---|---|
| `data-sqe-block="unik-id"` | Blokkens rotelement (påkrevd) | Markerer en redigerbar blokk. ID-en må være unik på siden. |
| `data-sqe-title="Navn"` | Rotelementet | Blokkens navn i panelet. |
| `data-sqe-colors="--var: Etikett; --var2: Etikett"` | Rotelementet | Farger. Selve verdiene må stå i det samme elementets `style`-attributt, f.eks. `style="--var:#1f6f5c"`. |
| `data-sqe-text="Etikett"` | Ethvert tekstelement | Ren tekst; linjeskift blir `<br>`. Elementet skal ikke inneholde andre elementer. |
| `data-sqe-html` | Sammen med `data-sqe-text` | Tillater enkel formatering: `<strong>`, `<em>`, `<br>`, `<a>`, `<span>` osv. |
| `data-sqe-link="Etikett"` | `<a>` | Tekst, adresse og «Åpne i ny fane». |
| `data-sqe-link-text` | Element inne i `<a>` | Brukes når knappen har et ikon: bare dette elementets tekst redigeres. |
| `data-sqe-image="Etikett"` | `<img>` | Bildeadresse og `alt`. Når adressen endres, fjernes `srcset`. |
| `data-sqe-list="Etikett"` | Beholder for gjentatte elementer | Lar deg legge til, duplisere, fjerne og sortere elementer. |
| `data-sqe-item` | Direkte barn av listen | Ett gjentatt element. |

## Regler

1. All HTML i blokken, også `<style>`, ligger inne i rotelementet. `<script>` kan stå etter det.
2. Farger defineres bare som CSS-variabler i rotelementets `style`-attributt; CSS bruker dem via `var(--var)`.
3. CSS-klasser har et unikt prefiks (f.eks. `gx-`) så de ikke kolliderer med Squarespace-stilene.
4. Skript skal ikke endre tekst eller attributter i merkede elementer, ellers fungerer ikke direkte forhåndsvisning.
5. Elementene i en liste må ha samme struktur, så duplisering ikke ødelegger oppsettet.

## Instruksjon til Claude-prosjektet (lim inn i Project instructions)

```
Når du lager HTML for en Squarespace-kodeblokk, følg SQE-konvensjonen:
- Pakk hele blokken inn i ett rotelement med data-sqe-block="<kort-unik-id>" og data-sqe-title="<navn på norsk>".
- Definer alle farger som CSS-variabler i rotelementets style-attributt, og list dem i data-sqe-colors i formatet "--var: Etikett; --var2: Etikett". Bruk bare var(--var) i CSS.
- Legg til data-sqe-text="<etikett på norsk>" på hver tekst kunden skal kunne endre. Ikke legg andre elementer inne i et slikt element; trengs formatering, legg til data-sqe-html.
- Legg til data-sqe-link="<etikett>" på hver knapp og lenke. Har lenken et ikon, pakk teksten inn i <span data-sqe-link-text>.
- Legg til data-sqe-image="<etikett>" og alt-tekst på hvert bilde.
- Legg gjentatte elementer (kort, spørsmål og svar, omtaler) i en beholder med data-sqe-list="<etikett>", og merk hvert element med data-sqe-item.
- Legg <style> inne i rotelementet, og bruk et unikt prefiks på klassene. Skript skal ikke endre innholdet i merkede elementer.
```
