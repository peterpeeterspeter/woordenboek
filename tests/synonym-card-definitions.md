# Korte definities op synoniemkaartjes

Reproduceren vanuit de projectroot, zonder Next-build of installatie:

```sh
node --test tests/synonym-card-definitions.test.cjs
npm run generate:synonym-cards
node tests/bench-synonym-cards.cjs
```

`npm run dev` en `npm run build` genereren de index opnieuw uit de huidige `data/*_dict.json`; Vercel gebruikt `npm run build`. Voer bij rechtstreeks gebruik van de Next-CLI de generator zelf uit na een datawijziging en vóór de start/build. Ontbreekt de index helemaal, dan leest de helper alleen de betreffende dict-letter. `generated/synonym-card-definitions.json` is afgeleide data en hoort niet in Git.

## Lokale meting (2026-12-06)

Data op `7c03922`, Node v24.21.0. De vaste steekproef van 12 woorden leverde 6 pagina’s met samen 37 synoniemkaartjes op. Elk van de drie meetparen gebruikt een nieuw Node-proces per variant. Alleen het ophalen van de kaartteksten is gemeten, inclusief de eerste index-read/parse, exclusief indexgeneratie, hoofdwoordlookup en HTML-rendering. De OS-bestandscache is niet geleegd.

| Tijd voor alle 37 kaartjes (ms) | Run 1 | Run 2 | Run 3 | Mediaan |
| --- | ---: | ---: | ---: | ---: |
| CPU, volledige woordentry | 7396,32 | 6615,76 | 6499,25 | 6615,76 |
| CPU, compacte index | 109,21 | 152,59 | 139,54 | 139,54 |
| Wandtijd, volledige woordentry | 4942,19 | 4431,34 | 4158,26 | 4431,34 |
| Wandtijd, compacte index | 81,29 | 121,91 | 107,96 | 107,96 |

Alle zes uitvoerdigests waren gelijk (`772a4166f5adef9f0b6576eeaebff5934f66aef04aa3904e1856372fb173850a`). De index bevatte 41.655 genormaliseerde sleutels met tekst, in 3.038.772 bytes ongecomprimeerde JSON. De datasettest vergelijkt de uitvoer met de eerste definitie onder exact de oude zoeksleutel, ook als die ontbreekt. De fixturetest controleert onder meer de 80/81-grens, hoofdletters, overgeërfde objecteigenschappen en het ontbreken van extra reads bij een miss in de compacte index.
