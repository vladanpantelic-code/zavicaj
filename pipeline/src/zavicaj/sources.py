"""Registry of every public source Zavičaj reads. Nothing else enters the data path.

The Serbian government hosts block Claude's shell, so raw files are downloaded on the
user's machine by pipeline/fetch.sh (curl only) into the cache. `register` in
fetch.py then checks, fingerprints and records them in manifest_serbia.json.
Layer ids were read from the live ArcGIS services on 2026-12-01.
"""

from __future__ import annotations

from dataclasses import dataclass
from urllib.parse import quote

RZS = "Republički zavod za statistiku (RZS)"
RZS_LICENSE = "Free reuse; the source must be cited: \"Izvor: Republički zavod za statistiku\""
GIS = "https://gis.stat.gov.rs/server/rest/services/Hosted"
CENSUS = f"{GIS}/Indikatori_popis_stanivnistva_2022_1/FeatureServer"
GRID = f"{GIS}/Indikatori_Popis_stanovistva_grid_4/FeatureServer"
AGRI = f"{GIS}/Indikatori_popis_poljoprivrede_2023_naselja_1/FeatureServer"
KIM = "https://gis.stat.gov.rs/server/rest/services/GeoRS/kosovo_i_metohija/FeatureServer"
XLSX = "https://popis2022.stat.gov.rs/media"
GEOCENSUS_PAGE = "https://geocensus.stat.gov.rs"
XLSX_PAGE = "https://popis2022.stat.gov.rs/en-US/popisni-podaci-eksel-tabele"
OD = "https://opendata.stat.gov.rs/data/WcfJsonRestService.Service1.svc/dataset"
OD_PAGE = "https://opendata.stat.gov.rs/odata/"
NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_admin_0_countries.geojson"


@dataclass(frozen=True)
class Source:
    id: str
    url: str
    page: str
    title_sr: str
    title_en: str
    kind: str = "file"            # "file" or "arcgis" (paged JSON from a FeatureServer layer)
    filename: str = ""            # for kind="file"
    expected_count: int | None = None  # for kind="arcgis": features with idjezik=2
    publisher: str = RZS
    license: str = RZS_LICENSE


def _layer(id_: str, url: str, sr: str, en: str, expected: int | None = None) -> Source:
    return Source(id_, url, GEOCENSUS_PAGE, sr, en, kind="arcgis", expected_count=expected)


def _xlsx(id_: str, path: str, sr: str, en: str) -> Source:
    folder, name = path.split("/", 1)
    return Source(id_, f"{XLSX}/{folder}/{quote(name)}", XLSX_PAGE, sr, en, filename=name)


def _od(id_: str, dataset: str, en: str) -> Source:
    """A dataset from the RZS open-data service, as CSV."""
    return Source(id_, f"{OD}/{dataset}/1/csv", OD_PAGE, en, en, filename=f"{dataset}.csv")


SOURCES: dict[str, Source] = {s.id: s for s in [
    Source("naturalearth_admin0", NE, "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/",
           "Natural Earth: države sveta, 1:10 miliona (v5.1.2)", "Natural Earth: countries of the world, 1:10m (v5.1.2)",
           filename="ne_10m_admin_0_countries.geojson", publisher="Natural Earth", license="Public domain"),
    _layer("settlements_pop", f"{CENSUS}/29", "Popis 2022: broj stanovnika po naseljima, sa granicama",
           "Census 2022: population by settlement, with boundaries", 4721),
    _layer("settlements_households", f"{CENSUS}/23", "Popis 2022: broj domaćinstava po naseljima",
           "Census 2022: households by settlement", 4721),
    _layer("settlements_dwellings", f"{CENSUS}/17", "Popis 2022: broj stanova po naseljima",
           "Census 2022: dwellings by settlement", 4721),
    _layer("settlements_density", f"{CENSUS}/11", "Popis 2022: gustina naseljenosti po naseljima",
           "Census 2022: population density by settlement", 4721),
    _layer("settlements_hhsize", f"{CENSUS}/5", "Popis 2022: prosečan broj članova domaćinstva po naseljima",
           "Census 2022: average household size by settlement", 4721),
    Source("kosovo_metohija", f"{KIM}/0", GEOCENSUS_PAGE, "AP Kosovo i Metohija: granica (RZS nema podatke Popisa 2022)",
           "Kosovo and Metohija: outline (no 2022 census data at RZS)", kind="arcgis", expected_count=1),
    _layer("municipalities_pop", f"{CENSUS}/24", "Popis 2022: broj stanovnika po opštinama, sa granicama",
           "Census 2022: population by municipality, with boundaries"),
    *[_layer(f"grid_{i}", f"{GRID}/{i - 1}", f"Popis 2022: indikator {i} na mreži 1 km²",
             f"Census 2022: indicator {i} on the 1 km² grid", 79000) for i in range(1, 6)],
    *[_layer(f"agri_settlements_{i}", f"{AGRI}/{i - 1}", f"Popis poljoprivrede 2023: indikator {i} po naseljima",
             f"Agricultural census 2023: indicator {i} by settlement") for i in range(1, 5)],
    _xlsx("xlsx_total_population", "31355/0_ukupan-broj-stanovnika-naselja.xlsx",
          "Ukupan broj stanovnika po naseljima", "Total population by settlement"),
    _xlsx("xlsx_age_sex", "31356/1_stanovnistvo-prema-starosti-i-polu.xlsx",
          "Stanovništvo prema starosti i polu, po naseljima", "Population by age and sex, by settlement"),
    _xlsx("xlsx_households_size", "31357/2_domacinstva-prema-broju-clanova.xlsx",
          "Domaćinstva prema broju članova, po naseljima", "Households by number of members, by settlement"),
    _xlsx("xlsx_families", "31358/3_porodice-prema-tipu-i-broju-clanova.xlsx",
          "Porodice prema tipu i broju članova, po naseljima", "Families by type, by settlement"),
    _xlsx("xlsx_pop_1948_2022", "31418/4_uporedni-pregled-broja-stanovnika-1948-2022.xlsx",
          "Uporedni pregled broja stanovnika 1948-2022, po naseljima",
          "Population by settlement at the censuses 1948-2022"),
    _xlsx("xlsx_households_1948_2022", "31419/5_uporedni-pregled-broja-domacinstava-1948-2022.xlsx",
          "Uporedni pregled broja domaćinstava 1948-2022, po naseljima",
          "Households by settlement at the censuses 1948-2022"),
    _xlsx("xlsx_housing_units", "31429/t1i.xlsx",
          "Broj i spratnost stambenih jedinica, po naseljima", "Number and floor of housing units, by settlement"),
    # Census 2022 tables by municipality and RZS open data (second batch, fetch_tables.sh)
    _xlsx("mun_total_population", "31359/0_ukupan-broj-stanovnika.xlsx", "Total population, by municipality", "Total population, by municipality"),
    _xlsx("mun_ethnicity", "31360/1_stanovnistvo-prema-nacionalnoj-pripadnosti-i-polu.xlsx", "Population by ethnicity and sex, by municipality", "Population by ethnicity and sex, by municipality"),
    _xlsx("mun_age_sex", "31361/2_stanovnistvo-prema-starosti-i-polu.xlsx", "Population by age and sex, by municipality", "Population by age and sex, by municipality"),
    _xlsx("mun_education", "31362/3_stanovnistvo-staro-15-i-vise-godina-prema-skolskoj-spremi-i-polu.xlsx", "Population 15+ by educational attainment and sex, by municipality", "Population 15+ by educational attainment and sex, by municipality"),
    _xlsx("mun_literacy", "31363/4_stanovnistvo-staro-10-i-vise-godina-prema-polu-a-nepismeni-i-prema-starosti.xlsx", "Population 10+ by sex, and illiterates by age, by municipality", "Population 10+ by sex, and illiterates by age, by municipality"),
    _xlsx("mun_computer_literacy", "31364/5_stanovnistvo-staro-15-i-vise-godina-prema-kompjuterskoj-pismenosti-i-polu.xlsx", "Population 15+ by computer literacy and sex, by municipality", "Population 15+ by computer literacy and sex, by municipality"),
    _xlsx("mun_religion", "31365/6_stanovnistvo-prema-veroispovesti.xlsx", "Population by religion, by municipality", "Population by religion, by municipality"),
    _xlsx("mun_mother_tongue", "31366/7_stanovnistvo-prema-maternjem-jeziku.xls", "Population by mother tongue, by municipality", "Population by mother tongue, by municipality"),
    _xlsx("mun_consensual_union", "31368/9_stanovnistvo-staro-15-i-vise-godina-koje-zivi-u-vanbracnoj-zajednici-prema-starosti-i-polu.xlsx", "Population 15+ in consensual union by age and sex, by municipality", "Population 15+ in consensual union by age and sex, by municipality"),
    _xlsx("mun_fertility", "31369/10_stanovnistvo-staro-15-i-vise-godina-prema-polu-starosti-i-broju-zivorođene-dece.xlsx", "Population 15+ by sex, age and number of liveborn children, by municipality", "Population 15+ by sex, age and number of liveborn children, by municipality"),
    _xlsx("mun_education_settlement_type", "31417/20_stanovnistvo-staro-15-i-vise-godina-prema-skolskoj-spremi-polu-starosti-i-tipu-naselja.xlsx", "Population 15+ by education, sex, age and settlement type, by municipality", "Population 15+ by education, sex, age and settlement type, by municipality"),
    _xlsx("mun_households_size", "31370/11_domacinstva-prema-broju-clanova.xlsx", "Households by number of members, by municipality", "Households by number of members, by municipality"),
    _xlsx("mun_elderly_households", "31371/12_staracka-domacinstva.xlsx", "Elderly households, by municipality", "Elderly households, by municipality"),
    _xlsx("mun_migration", "31372/13_stanovnistvo-prema-migratornim-obelezjima.xlsx", "Population by migratory characteristics, by municipality", "Population by migratory characteristics, by municipality"),
    _xlsx("mun_migrants_origin", "31373/14_doseljeno-stanovnistvo-prema-podrucju-sa-kojeg-se-doselilo-periodu-doseljenja-i-polu.xlsx", "Migrant population by origin, period and sex, by municipality", "Migrant population by origin, period and sex, by municipality"),
    _xlsx("mun_families_children", "31374/15_porodice-s-decom-prema-tipu-porodice-broju-i-starosti-dece.xlsx", "Families with children by type, number and age of children, by municipality", "Families with children by type, number and age of children, by municipality"),
    _xlsx("mun_families_type", "31375/16_porodice-prema-tipu.xlsx", "Families by type, by municipality", "Families by type, by municipality"),
    _xlsx("mun_economic_activity", "31414/17_stanovnistvo-prema-ekonomskoj-aktivnosti-starosti-i-polu.xlsx", "Population by economic activity, age and sex, by municipality", "Population by economic activity, age and sex, by municipality"),
    _xlsx("mun_disability", "31415/18_stanovnistvo-prema-statusu-invaliditeta-starosti-polu-i-tipu-naselja.xlsx", "Population 2+ by disability status, by municipality", "Population 2+ by disability status, by municipality"),
    _xlsx("mun_disability_type", "31416/19_osobe-s-invaliditetom-prema-vrsti-problema-starosti-i-polu.xlsx", "Persons with disability by type of problem, by municipality", "Persons with disability by type of problem, by municipality"),
    _xlsx("mun_dwellings_rooms", "31430/т2i.xlsx", "Dwellings by number of rooms, by municipality", "Dwellings by number of rooms, by municipality"),
    _xlsx("mun_dwellings_auxiliary", "31431/т4.xlsx", "Dwellings by auxiliary premises, by municipality", "Dwellings by auxiliary premises, by municipality"),
    _xlsx("mun_dwellings_space_a", "31432/т5.xlsx", "Occupied dwellings by floor space per occupant (1), by municipality", "Occupied dwellings by floor space per occupant (1), by municipality"),
    _xlsx("mun_dwellings_space_b", "31433/т6.xlsx", "Occupied dwellings by floor space per occupant (2), by municipality", "Occupied dwellings by floor space per occupant (2), by municipality"),
    _xlsx("mun_dwellings_tenure", "31434/т7.xlsx", "Dwellings by ownership and tenure, by municipality", "Dwellings by ownership and tenure, by municipality"),
    _xlsx("mun_dwellings_water", "31435/т8.xlsx", "Dwellings by water supply and sewage, by municipality", "Dwellings by water supply and sewage, by municipality"),
    _xlsx("mun_dwellings_energy_heating", "31436/т9.xlsx", "Dwellings by electricity, gas and heating, by municipality", "Dwellings by electricity, gas and heating, by municipality"),
    _xlsx("mun_buildings_dwellings", "31438/t10.xlsx", "Residential buildings by number of dwellings, by municipality", "Residential buildings by number of dwellings, by municipality"),
    _xlsx("mun_buildings_age", "31437/t11.xlsx", "Residential buildings by period of construction, by municipality", "Residential buildings by period of construction, by municipality"),
    _xlsx("mun_buildings_floors_lift", "31439/t12.xlsx", "Residential buildings by floors and lift, by municipality", "Residential buildings by floors and lift, by municipality"),
    _xlsx("mun_buildings_walls", "31440/t13.xlsx", "Residential buildings by outer wall material, by municipality", "Residential buildings by outer wall material, by municipality"),
    _xlsx("mun_commuting_students", "31442/dnevne_migracije_učenika_i_studenata_po_polu_i_tipu_naselja.xlsx", "Daily commuting of pupils and students, by municipality", "Daily commuting of pupils and students, by municipality"),
    _xlsx("mun_commuting_workers", "31441/dnevne_migracije_aktivnog_stanovnistva_koje_obavlja_zanimanje_po_polu_i_tipu_naselja.xlsx", "Daily commuting of working population, by municipality", "Daily commuting of working population, by municipality"),
    _xlsx("mun_families_type_size", "31449/23_porodice-prema-tipu-i-broju-clanova.xlsx", "Families by type and number of members, by municipality", "Families by type and number of members, by municipality"),
    _xlsx("mun_workers_industry", "31450/24_ekonomski-aktivno-stanovnistvo-koje-obavlja-zanimanje-prema-delatnosti-i-polu.xlsx", "Working population by industry and sex, by municipality", "Working population by industry and sex, by municipality"),
    _xlsx("mun_workers_occupation", "31451/25_ekonomski-aktivno-stanovnistvo-koje-obavlja-zanimanje-prema-grupama-zanimanja-i-polu.xlsx", "Working population by occupation and sex, by municipality", "Working population by occupation and sex, by municipality"),
    _od("od_settlement_codes", "SIFNAS", "Code list: settlements"),
    _od("od_municipality_codes", "SIFOPS", "Code list: municipalities and cities"),
    _od("od_territory_codes", "NSTJ", "Code list: statistical territorial units (NSTJ)"),
    _od("od_municipal_indicators_annual", "02IND01G01", "Annual municipal indicators (from 2011)"),
    _od("od_municipal_indicators_latest", "03IND01", "Municipal indicators, latest values"),
    _od("od_net_wage_by_residence_annual", "2403040403IND01", "Average monthly net wage for the year, by municipality of residence"),
    _od("od_gross_wage_by_residence_annual", "2403040403IND02", "Average monthly gross wage for the year, by municipality of residence"),
    _od("od_employment_by_residence", "24021105IND01", "Registered employment by sex and municipality of residence"),
    _od("od_livelihood_sources", "18020113IND01", "Population by source of livelihood, sex and settlement type, by municipality (Census 2022)"),
    _od("od_population_estimates_municipal", "18030302IND01", "Population estimates by age and sex, by municipality"),
    _od("od_dwellings_building_age", "0508010601IND01", "Dwellings by building type and year built, by municipality (Census 2022)"),
]}
