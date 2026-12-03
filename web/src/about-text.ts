/** About page copy. Markup is our own (trusted); {placeholders} are filled with computed numbers. */
const sr = {
  title: "O Zavičaju",
  intro:
    "Zavičaj je interaktivna mapa Srbije napravljena isključivo od javnih podataka. Prati svako od {dcount} naselja kroz devet popisa, od 1948. do 2022: gde su se ljudi skupili, gde su sela opustela i kako izgleda mesto iz kog potiče tvoja porodica. Svaki broj potiče iz zvaničnog izvora i računa ga kod koji svako može da ponovi.",
  featTitle: "Šta možeš da vidiš",
  feat1: "<strong>Vremeplov 1948–2022.</strong> Gustina naseljenosti u svakom popisu, na istoj skali za sve godine. Pritisni „Pusti“ i gledaj kako se sela prazne, a Beograd, Novi Sad i Niš rastu.",
  feat2: "<strong>Stranica za svako naselje.</strong> Potraži svoje selo: kriva broja stanovnika od 1948, vrhunac i pad od njega, starost, domaćinstva, stanovi i gazdinstva. Karticu možeš da preuzmeš kao sliku i podeliš.",
  feat3: "<strong>Sela koja nestaju.</strong> {ghosts} naselja koja imaju manje od 50 stanovnika i bar 80% manje nego u svom najvećem popisu, na mapi i na listi.",
  feat4: "<strong>Noćna svetla.</strong> Mreža RZS od 1 km² kao tačke svetla: {cities} naseljenih kvadratnih kilometara, svaki onoliko svetao koliko ljudi u njemu živi.",
  feat5: "<strong>Najsličnija mesta.</strong> Za svaku opštinu i naselje: pet mesta najsličnijih po gustini, promeni od 1948, starosti, domaćinstvima, praznim stanovima i poljoprivredi.",
  feat6: "<strong>Ćirilica i latinica.</strong> Cela mapa na oba pisma, i na engleskom.",
  authorTitle: "Autori",
  author:
    'Ideja, vođenje i izbor podataka: <strong>Vladan Pantelić</strong>.<br>Kod i obrada podataka: <strong>Claude Opus 5.5</strong> (Anthropic), u <a href="https://claude.com/claude-code" target="_blank" rel="noopener">Claude Code</a>, po uputstvima Vladana Pantelića.<br>Podaci: <strong>Republički zavod za statistiku</strong>.',
  creditTitle: "Zahvalnice",
  credit:
    '<strong>Andrej Karpati (Andrej Karpathy)</strong> je napravio <a href="https://karpathy.ai/usaciv/" target="_blank" rel="noopener">usaciv</a>, mapu SAD kao igru Civilization, u kojoj svaki broj dolazi iz javnih podataka. To je prvobitna ideja na kojoj ovo počiva. Zavičaj se oslanja na otvoreni kod projekta <a href="https://github.com/Jossifresben/spainciv" target="_blank" rel="noopener">Hexpaña</a>, autora <strong>Jose Fresco Benaim</strong> (MIT licenca). Mapa koristi i <a href="https://maplibre.org/" target="_blank" rel="noopener">MapLibre GL</a>, podlogu <a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> (© OpenMapTiles, © saradnici OpenStreetMap), reljef <a href="https://mapterhorn.com/" target="_blank" rel="noopener">Mapterhorn</a>, granice država Natural Earth i model visina Copernicus.',
  howTitle: "Kako radi",
  how1:
    "<strong>Izvori.</strong> Skoro sve potiče od Republičkog zavoda za statistiku (RZS): Popis 2022. po naseljima (granice i pokazatelji sa servera GeoCensus i tabele po naseljima), mreža od 1 km², uporedni pregled broja stanovnika od 1948, Popis poljoprivrede 2023. i prosečne zarade po opštinama. Svako preuzimanje se beleži sa adresom, datumom, veličinom i SHA-256 otiskom, pa se svaka verzija mape može proveriti.",
  how2:
    "<strong>Naselja.</strong> Osnovna jedinica je naselje ({dcount}, sa granicama RZS). Tabele Popisa navode naselja samo po imenu; povezujemo ih sa šiframa po imenu unutar opštine, i za svako povezano naselje broj stanovnika iz 2022. tačno se poklapa sa slojem mape.",
  how3:
    "<strong>Vremeplov.</strong> Uporedni pregled RZS daje broj stanovnika svakog naselja u svih devet popisa od 1948, preračunat na današnje granice naselja. Gustina se računa na današnju površinu naselja, a sve godine dele istu skalu boja.",
  how4:
    "<strong>Pad od vrhunca.</strong> Za naselje: broj stanovnika 2022. prema najvećem broju u nekom popisu. Za opštinu i Srbiju računa se vrhunac njihovog ukupnog broja, ne zbir vrhunaca naselja.",
  how5:
    "<strong>Sela koja nestaju.</strong> Naselje je na listi ako je 2022. imalo manje od 50 stanovnika i bar 80% manje nego u svom najvećem popisu. Prag je naš izbor i služi da se pojava vidi, a ne kao zvanična kategorija.",
  how6:
    "<strong>Noćna svetla i mreža od 1 km².</strong> {cities} ćelija od 1 km² u kojima neko živi. RZS ne objavljuje male brojeve u nekim ćelijama radi zaštite podataka; one su prikazane kao najmanje tačke i nikad se ne procenjuju.",
  how7:
    "<strong>Vrednosti kao razlomci.</strong> Svaki pokazatelj je zbir brojioca kroz zbir imenioca (ljudi, domaćinstva, stanovi), nikad prosek proseka, pa naselje, opština i cela Srbija daju dosledne brojeve.",
  how8:
    "<strong>Najsličnija mesta.</strong> Pokazatelji se standardizuju (gustina na logaritamskoj skali), pa se traži pet mesta na najmanjoj udaljenosti. To je statistička sličnost, a ne ocena.",
  how10:
    "<strong>Zarade, starost i teren.</strong> Prosečna neto zarada postoji samo po opštinama. Starosne piramide sabrane su iz tabela Popisa {pyear}. po naseljima. Visina i nagib računaju se iz modela Copernicus GLO-90.",
  lensesTitle: "Pokazatelji",
  fullLenses: "Pun spisak pokazatelja (godina, vrednost za Srbiju, pokrivenost, izvor)",
  historyShort: "gustina naseljenosti u svakom od devet popisa, 1948–2022",
  colLens: "Pokazatelj",
  colYear: "Godina",
  colCountry: "Srbija",
  colCoverage: "Opštine sa podatkom",
  imputedNote: "Ništa nije procenjeno: mesta bez podatka su šrafirana.",
  colSource: "Izvor",
  sourcesTitle: "Izvori i pokazatelji",
  sources: "<li><strong>Republički zavod za statistiku (RZS)</strong>: Popis stanovništva, domaćinstava i stanova 2022 (<a href=\"https://geocensus.stat.gov.rs\" target=\"_blank\" rel=\"noopener\">GeoCensus</a> i <a href=\"https://popis2022.stat.gov.rs/en-US/popisni-podaci-eksel-tabele\" target=\"_blank\" rel=\"noopener\">tabele Popisa</a>, uključujući uporedni pregled broja stanovnika 1948–2022), mreža od 1 km², Popis poljoprivrede 2023, granica Kosova i Metohije i <a href=\"https://opendata.stat.gov.rs/odata/\" target=\"_blank\" rel=\"noopener\">otvoreni podaci</a> (zarade po opštinama).</li><li><strong>Copernicus</strong>: <a href=\"https://registry.opendata.aws/copernicus-dem/\" target=\"_blank\" rel=\"noopener\">digitalni model visina GLO-90</a> © DLR i Airbus, EU i ESA.</li><li><strong>Natural Earth</strong>: <a href=\"https://www.naturalearthdata.com/\" target=\"_blank\" rel=\"noopener\">granice država</a> (javno dobro).</li><li><strong>OpenStreetMap</strong>: podloga <a href=\"https://openfreemap.org/\" target=\"_blank\" rel=\"noopener\">OpenFreeMap</a> (© OpenMapTiles, © saradnici OpenStreetMap) i reljef <a href=\"https://mapterhorn.com/\" target=\"_blank\" rel=\"noopener\">Mapterhorn</a>.</li>",
  fullList: "Pun spisak datoteka (za proveru)",
  sourcesIntro: "Tačne datoteke od kojih je napravljena ova verzija, sa datumom preuzimanja, veličinom i SHA-256 otiskom, po kom svako može da proveri da su podaci isti.",
  colTitle: "Skup podataka",
  colRetrieved: "Preuzeto",
  colSize: "Veličina",
  colSha: "SHA-256",
  colLicense: "Licenca",
  limitsTitle: "Ograničenja",
  limit1: "Popis 2022. nije sproveden na Kosovu i Metohiji. Ta oblast je na mapi šrafirana, bez podataka, kao i na mapama RZS.",
  limit2: "Svi brojevi pre 2022. su u današnjim granicama naselja; naselja koja su se spajala ili delila RZS je preračunao.",
  limit3: "Zarade postoje samo po opštinama; ne postoje javni podaci o prihodima po naseljima.",
  limit4: "Naselje Bukoloram (2 stanovnika) ne postoji u tabelama po naseljima i nema podatke o starosti, domaćinstvima ni istoriji.",
  limit5: "Mreža od 1 km² ima ćelije skrivene radi zaštite podataka; ukupno oko 5.400 ljudi.",
  limit6: "„Prazni i napušteni stanovi“ sabiraju privremeno nenastanjene i napuštene stanove; stanovi za odmor su poseban pokazatelj.",
  limit7: "Gazdinstva su iz Popisa poljoprivrede 2023, a domaćinstva iz Popisa 2022.",
  limit8: "Model Copernicus je površinski: u gradovima i šumama uključuje zgrade i krošnje.",
  techTitle: "Tehnologija",
  tech: "Python (geopandas, shapely) za obradu podataka, MapLibre GL za mapu, Vite i TypeScript za aplikaciju, fontovi Source Serif 4 i IBM Plex Sans. Posete se broje anonimno, bez kolačića i bez praćenja pojedinaca (GoatCounter).",
  licenseTitle: "Licenca",
  license: "Kod je pod MIT licencom i zadržava napomenu o autorskim pravima projekta Hexpaña (© 2026 Jose Fresco Benaim), na čijem kodu se zasniva. Podaci: © Republički zavod za statistiku, korišćenje uz navođenje izvora; Copernicus DEM © DLR i Airbus, EU.",
  citeTitle: "Kako citirati",
  cite: "Pantelić, Vladan (2026). Zavičaj: Interaktivna mapa Srbije po naseljima, 1948–2022, iz podataka Republičkog zavoda za statistiku. DOI: <a href='https://doi.org/10.5281/zenodo.24785699' target='_blank' rel='noopener'>10.5281/zenodo.24785699</a>",
  back: "← Nazad na mapu",
  generated: "Podaci generisani {d}.",
};
type AboutKey = keyof typeof sr;

const en: Record<AboutKey, string> = {
  title: "About Zavičaj",
  intro:
    "Zavičaj (Serbian for one's native place, the home village) is an interactive map of Serbia built only from public data. It follows each of {dcount} settlements through nine censuses, from 1948 to 2022: where people gathered, where villages emptied, and what the place your family comes from looks like. Every figure comes from an official source and is computed by code anyone can rerun.",
  featTitle: "What you can see",
  feat1: "<strong>Time machine 1948–2022.</strong> Population density in every census, on one colour scale for all years. Press Play and watch villages empty while Belgrade, Novi Sad and Niš grow.",
  feat2: "<strong>A page for every settlement.</strong> Look up your village: its population curve since 1948, its peak and the fall since, age, households, homes and farms. You can download the card as a picture and share it.",
  feat3: "<strong>Disappearing villages.</strong> {ghosts} settlements with fewer than 50 people and at least 80% fewer than in their biggest census, on the map and in a list.",
  feat4: "<strong>Night lights.</strong> The RZS 1 km² grid as points of light: {cities} inhabited square kilometres, each as bright as the number of people living there.",
  feat5: "<strong>Most similar places.</strong> For every municipality and settlement: the five most alike by density, change since 1948, age, households, empty homes and farming.",
  feat6: "<strong>Cyrillic and Latin.</strong> The whole map in both Serbian scripts, and in English.",
  authorTitle: "Authors",
  author:
    'Idea, direction and choice of data: <strong>Vladan Pantelić</strong>.<br>Code and data processing: <strong>Claude Opus 5.5</strong> (Anthropic), in <a href="https://claude.com/claude-code" target="_blank" rel="noopener">Claude Code</a>, under Vladan Pantelić\'s direction.<br>Data: <strong>Statistical Office of the Republic of Serbia</strong>.',
  creditTitle: "Acknowledgements",
  credit:
    '<strong>Andrej Karpathy</strong> made <a href="https://karpathy.ai/usaciv/" target="_blank" rel="noopener">usaciv</a>, the United States drawn as a Civilization-style map where every number comes from public data. That is the original idea this rests on. Zavičaj builds on the open code of <a href="https://github.com/Jossifresben/spainciv" target="_blank" rel="noopener">Hexpaña</a> by <strong>Jose Fresco Benaim</strong> (MIT licence). The map also uses <a href="https://maplibre.org/" target="_blank" rel="noopener">MapLibre GL</a>, <a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> base tiles (© OpenMapTiles, © OpenStreetMap contributors), <a href="https://mapterhorn.com/" target="_blank" rel="noopener">Mapterhorn</a> relief, Natural Earth country borders and the Copernicus elevation model.',
  howTitle: "How it works",
  how1:
    "<strong>Sources.</strong> Almost everything comes from the Statistical Office of the Republic of Serbia (RZS): the 2022 Census by settlement (boundaries and indicators from its GeoCensus server, and tables by settlement), the 1 km² grid, the comparative population series since 1948, the 2023 Agricultural Census and average wages by municipality. Every download is recorded with its address, date, size and SHA-256 fingerprint, so any version of the map can be checked.",
  how2:
    "<strong>Settlements.</strong> The base unit is the settlement ({dcount}, with RZS boundaries). The census tables list settlements by name only; we link them to codes by name within each municipality, and for every linked settlement the 2022 population matches the map layer exactly.",
  how3:
    "<strong>Time machine.</strong> The RZS comparative series gives every settlement's population at all nine censuses since 1948, recalculated to today's settlement boundaries. Density uses today's settlement area, and every year shares one colour scale.",
  how4:
    "<strong>Change since the peak.</strong> For a settlement: its 2022 population against its highest census count. For a municipality and for Serbia, the peak of their own total, not the sum of their settlements' peaks.",
  how5:
    "<strong>Disappearing villages.</strong> A settlement is listed if it had fewer than 50 people in 2022 and at least 80% fewer than in its biggest census. The threshold is our choice, to make the pattern visible; it is not an official category.",
  how6:
    "<strong>Night lights and the 1 km² grid.</strong> {cities} inhabited 1 km² cells. RZS withholds small counts in some cells for confidentiality; they are drawn as the smallest dots and never estimated.",
  how7:
    "<strong>Values as ratios.</strong> Every indicator is a sum of numerators over a sum of denominators (people, households, dwellings), never an average of averages, so a settlement, a municipality and Serbia give consistent figures.",
  how8:
    "<strong>Most similar places.</strong> Indicators are standardised (density on a log scale) and the five nearest places are listed. It is statistical likeness, not a judgement.",
  how10:
    "<strong>Wages, age and terrain.</strong> The average net wage exists only per municipality. Population pyramids are summed from the {pyear} Census tables by settlement. Elevation and slope come from the Copernicus GLO-90 model.",
  lensesTitle: "Indicators",
  fullLenses: "Full list of indicators (year, Serbia's value, coverage, source)",
  historyShort: "population density in each of the nine censuses, 1948–2022",
  colLens: "Indicator",
  colYear: "Year",
  colCountry: "Serbia",
  colCoverage: "Municipalities with data",
  imputedNote: "Nothing is estimated: places without data are hatched.",
  colSource: "Source",
  sourcesTitle: "Sources and indicators",
  sources: "<li><strong>Statistical Office of the Republic of Serbia (RZS)</strong>: 2022 Census of Population, Households and Dwellings (<a href=\"https://geocensus.stat.gov.rs\" target=\"_blank\" rel=\"noopener\">GeoCensus</a> and the <a href=\"https://popis2022.stat.gov.rs/en-US/popisni-podaci-eksel-tabele\" target=\"_blank\" rel=\"noopener\">census tables</a>, including the comparative population series 1948–2022), the 1 km² grid, the 2023 Agricultural Census, the outline of Kosovo and Metohija and <a href=\"https://opendata.stat.gov.rs/odata/\" target=\"_blank\" rel=\"noopener\">open data</a> (wages by municipality).</li><li><strong>Copernicus</strong>: <a href=\"https://registry.opendata.aws/copernicus-dem/\" target=\"_blank\" rel=\"noopener\">GLO-90 digital elevation model</a> © DLR and Airbus, EU and ESA.</li><li><strong>Natural Earth</strong>: <a href=\"https://www.naturalearthdata.com/\" target=\"_blank\" rel=\"noopener\">country borders</a> (public domain).</li><li><strong>OpenStreetMap</strong>: <a href=\"https://openfreemap.org/\" target=\"_blank\" rel=\"noopener\">OpenFreeMap</a> base tiles (© OpenMapTiles, © OpenStreetMap contributors) and <a href=\"https://mapterhorn.com/\" target=\"_blank\" rel=\"noopener\">Mapterhorn</a> relief.</li>",
  fullList: "Full list of files (for checking)",
  sourcesIntro: "The exact files this version was built from, with download date, size and SHA-256 fingerprint, so anyone can check the data are the same.",
  colTitle: "Dataset",
  colRetrieved: "Retrieved",
  colSize: "Size",
  colSha: "SHA-256",
  colLicense: "Licence",
  limitsTitle: "Limitations",
  limit1: "The 2022 Census was not carried out in Kosovo and Metohija. That area is hatched on the map, with no data, as on RZS's own maps.",
  limit2: "Every figure before 2022 is within today's settlement boundaries; RZS recalculated settlements that merged or split.",
  limit3: "Wages exist only per municipality; there are no public income figures by settlement.",
  limit4: "The settlement of Bukoloram (2 residents) is absent from the tables by settlement and has no age, household or history data.",
  limit5: "The 1 km² grid has cells withheld for confidentiality; together about 5,400 people.",
  limit6: "“Empty and abandoned dwellings” adds temporarily unoccupied and abandoned dwellings; holiday homes are a separate indicator.",
  limit7: "Farms come from the 2023 Agricultural Census and households from the 2022 Census.",
  limit8: "The Copernicus model is a surface model: in towns and forests it includes buildings and tree tops.",
  techTitle: "Technology",
  tech: "Python (geopandas, shapely) for the data, MapLibre GL for the map, Vite and TypeScript for the app, Source Serif 4 and IBM Plex Sans for type. Visits are counted anonymously, with no cookies and no tracking of individuals (GoatCounter).",
  licenseTitle: "Licence",
  license: "Code under the MIT licence, keeping the copyright notice of Hexpaña (© 2026 Jose Fresco Benaim), whose code it builds on. Data: © Statistical Office of the Republic of Serbia, reuse with attribution; Copernicus DEM © DLR and Airbus, EU.",
  citeTitle: "How to cite",
  cite: "Pantelić, Vladan (2026). Zavičaj: An interactive map of Serbia by settlement, 1948–2022, from Statistical Office of the Republic of Serbia data. DOI: <a href='https://doi.org/10.5281/zenodo.24785699' target='_blank' rel='noopener'>10.5281/zenodo.24785699</a>",
  back: "← Back to the map",
  generated: "Data generated on {d}.",
};

export const ABOUT = { sr, en };
export type { AboutKey };
