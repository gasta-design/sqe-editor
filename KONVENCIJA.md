# SQE konvencija redaguojamiems Code blokams

Redaktorius rodo laukus tik tiems elementams, kurie pažymėti `data-sqe-*` atributais. Visa kita (struktūra, CSS, JS) klientui nematoma ir nekeičiama.

## Atributai

| Atributas | Kur dedamas | Ką redaguoja |
|---|---|---|
| `data-sqe-block="unikalus-id"` | Bloko šakninis elementas (privalomas) | Pažymi redaguojamą bloką. ID turi būti unikalus puslapyje. |
| `data-sqe-title="Pavadinimas"` | Šakninis elementas | Bloko pavadinimas panelėje. |
| `data-sqe-colors="--kint: Etiketė; --kint2: Etiketė"` | Šakninis elementas | Spalvos. Pačios reikšmės turi būti to paties elemento `style` atribute, pvz. `style="--kint:#1f6f5c"`. |
| `data-sqe-text="Etiketė"` | Bet kuris tekstinis elementas | Paprastas tekstas; naujos eilutės tampa `<br>`. Viduje neturi būti kitų elementų. |
| `data-sqe-html` | Kartu su `data-sqe-text` | Leidžia `<strong>`, `<em>`, `<br>`, `<a>`, `<span>` ir kt. paprastą formatavimą. |
| `data-sqe-link="Etiketė"` | `<a>` | Tekstas, adresas, „atidaryti naujame skirtuke“. |
| `data-sqe-link-text` | Elementas `<a>` viduje | Naudokite, kai mygtuke yra ikona: redaguojamas tik šio elemento tekstas. |
| `data-sqe-image="Etiketė"` | `<img>` | Paveikslėlio adresas ir `alt`. Keičiant adresą `srcset` pašalinamas. |
| `data-sqe-list="Etiketė"` | Pasikartojančių elementų konteineris | Leidžia pridėti, dubliuoti, šalinti ir rikiuoti elementus. |
| `data-sqe-item` | Tiesioginis sąrašo vaikas | Vienas pasikartojantis elementas. |

## Taisyklės

1. Visas bloko HTML, įskaitant `<style>`, yra šakninio elemento viduje. `<script>` gali būti po juo.
2. Spalvos aprašomos tik per CSS kintamuosius šakniniame `style` atribute; CSS jas naudoja per `var(--kint)`.
3. CSS klasės turi unikalų priešdėlį (pvz., `gx-`), kad nesikirstų su Squarespace stiliais.
4. Skriptai neturi keisti redaguojamų elementų teksto ar atributų, kitaip neveiks gyva peržiūra.
5. Sąrašo elementai turi būti vienodos struktūros, kad dubliavimas nesugadintų išdėstymo.

## Instrukcija Claude projektui (įklijuokite į Project instructions)

```
Kai kuri HTML Squarespace Code blokui, laikykis SQE konvencijos:
- Visą bloką apgaubk vienu šakniniu elementu su data-sqe-block="<trumpas-unikalus-id>" ir data-sqe-title="<pavadinimas lietuviškai>".
- Visas spalvas aprašyk kaip CSS kintamuosius šakninio elemento style atribute ir išvardyk jas data-sqe-colors atribute formatu "--kint: Etiketė; --kint2: Etiketė". CSS naudok tik var(--kint).
- Kiekvienam klientui keičiamam tekstui pridėk data-sqe-text="<etiketė lietuviškai>". Tokio elemento viduje nedėk kitų elementų; jei reikia formatavimo, pridėk data-sqe-html.
- Kiekvienam mygtukui ar nuorodai pridėk data-sqe-link="<etiketė>". Jei nuorodoje yra ikona, tekstą apgaubk <span data-sqe-link-text>.
- Kiekvienam paveikslėliui pridėk data-sqe-image="<etiketė>" ir alt tekstą.
- Pasikartojančius elementus (kortelės, DUK, atsiliepimai) dėk į konteinerį su data-sqe-list="<etiketė>", o kiekvieną elementą žymėk data-sqe-item.
- <style> dėk šakninio elemento viduje, klasėms naudok unikalų priešdėlį. Skriptai neturi keisti pažymėtų elementų turinio.
```
