# Zavičaj

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24785700.svg)](https://doi.org/10.5281/zenodo.24785700)

**Srbija, selo po selo, od 1948. do danas** · *Serbia, village by village, 1948 to today*

**[Open the map → vladanpantelic-code.github.io/zavicaj](https://vladanpantelic-code.github.io/zavicaj/)** · Licence: MIT · DOI: [10.5281/zenodo.24785700](https://doi.org/10.5281/zenodo.24785700)

Zavičaj (Serbian for one's native place, the home village) is an interactive map of Serbia built only from public data.
It follows each of 4,720 settlements through the nine censuses from 1948 to 2022.

- **Time machine 1948–2022:** population density in every census on one colour scale, with a slider and a play button.
- **A page for every settlement:** its population curve since 1948, its peak and the fall since, age, households, homes
  and farms, and a card to download and share.
- **Disappearing villages:** the 761 settlements with fewer than 50 people and at least 80% fewer than at their peak.
- **Night lights:** the census 1 km² grid as points of light, one per inhabited square kilometre.
- **Most similar places:** the five municipalities or settlements most alike by density, change, age, households,
  empty homes and farming.
- **Latin, Cyrillic and English.**

Kosovo and Metohija is shown hatched, without data: the 2022 census was not carried out there, as on the Statistical
Office's own maps.

## Data

Almost everything comes from the Statistical Office of the Republic of Serbia (RZS): the 2022 Census by settlement,
the 1 km² grid, the comparative population series since 1948, the 2023 Agricultural Census and wages by municipality.
Elevation comes from the Copernicus GLO-90 model. Every download is recorded in `pipeline/manifest.json` with its
address, date, size and SHA-256 fingerprint, and the build stops if a source changes unnoticed.

## Run it

```sh
cd pipeline
bash fetch.sh && bash fetch_tables.sh      # download the sources (curl only)
uv run python -m zavicaj.fetch             # check and fingerprint them
uv run --with openpyxl python -m zavicaj.build   # write web/public/data

cd ../web
npm install
npm run dev                                # http://localhost:5173
npm test
```

## Credits

- **Idea, direction and choice of data:** Vladan Pantelić.
- **Code and data processing:** Claude Opus 5.5 (Anthropic), in [Claude Code](https://claude.com/claude-code).
- **Data:** Statistical Office of the Republic of Serbia (RZS), Copernicus.
- **Acknowledgements:** the idea of a country map built only from public data comes from Andrej Karpathy's
  [usaciv](https://karpathy.ai/usaciv/). Zavičaj builds on the open code of [Hexpaña](https://github.com/Jossifresben/spainciv)
  by Jose Fresco Benaim (MIT, [DOI 10.5281/zenodo.24702253](https://doi.org/10.5281/zenodo.24702253)).

## Licence

Code: MIT (see `LICENSE`, which keeps Hexpaña's copyright notice for the parts based on it).
Data: © RZS, reuse with attribution; Copernicus DEM © DLR and Airbus, EU.
