#!/bin/bash
# Second batch: municipality-level census tables, RZS open data (wages, employment,
# municipal indicators) and official code lists. Run on your own Mac:
#   cd ~/Sites/srbijaciv/pipeline && bash fetch_tables.sh
# Safe to re-run: files already downloaded are skipped.
set -u
cd "$(dirname "$0")"
RAW=".cache/zavicaj/raw"
FAILED=0
get() { # url dest
  [ -s "$2" ] && return 0
  mkdir -p "$(dirname "$2")"
  if curl -sS -f -L --retry 4 --retry-delay 3 -m 600 -A "zavicaj-pipeline" -o "$2.part" "$1"; then
    mv "$2.part" "$2"
  else
    echo "  FAILED: $1"; rm -f "$2.part"; FAILED=1; return 1
  fi
  sleep 0.3
}
echo "== Census 2022 tables by municipality"
get "https://popis2022.stat.gov.rs/media/31359/0_ukupan-broj-stanovnika.xlsx" "$RAW/mun_total_population/0_ukupan-broj-stanovnika.xlsx" && echo "mun_total_population ok"
get "https://popis2022.stat.gov.rs/media/31360/1_stanovnistvo-prema-nacionalnoj-pripadnosti-i-polu.xlsx" "$RAW/mun_ethnicity/1_stanovnistvo-prema-nacionalnoj-pripadnosti-i-polu.xlsx" && echo "mun_ethnicity ok"
get "https://popis2022.stat.gov.rs/media/31361/2_stanovnistvo-prema-starosti-i-polu.xlsx" "$RAW/mun_age_sex/2_stanovnistvo-prema-starosti-i-polu.xlsx" && echo "mun_age_sex ok"
get "https://popis2022.stat.gov.rs/media/31362/3_stanovnistvo-staro-15-i-vise-godina-prema-skolskoj-spremi-i-polu.xlsx" "$RAW/mun_education/3_stanovnistvo-staro-15-i-vise-godina-prema-skolskoj-spremi-i-polu.xlsx" && echo "mun_education ok"
get "https://popis2022.stat.gov.rs/media/31363/4_stanovnistvo-staro-10-i-vise-godina-prema-polu-a-nepismeni-i-prema-starosti.xlsx" "$RAW/mun_literacy/4_stanovnistvo-staro-10-i-vise-godina-prema-polu-a-nepismeni-i-prema-starosti.xlsx" && echo "mun_literacy ok"
get "https://popis2022.stat.gov.rs/media/31364/5_stanovnistvo-staro-15-i-vise-godina-prema-kompjuterskoj-pismenosti-i-polu.xlsx" "$RAW/mun_computer_literacy/5_stanovnistvo-staro-15-i-vise-godina-prema-kompjuterskoj-pismenosti-i-polu.xlsx" && echo "mun_computer_literacy ok"
get "https://popis2022.stat.gov.rs/media/31365/6_stanovnistvo-prema-veroispovesti.xlsx" "$RAW/mun_religion/6_stanovnistvo-prema-veroispovesti.xlsx" && echo "mun_religion ok"
get "https://popis2022.stat.gov.rs/media/31366/7_stanovnistvo-prema-maternjem-jeziku.xls" "$RAW/mun_mother_tongue/7_stanovnistvo-prema-maternjem-jeziku.xls" && echo "mun_mother_tongue ok"
get "https://popis2022.stat.gov.rs/media/31368/9_stanovnistvo-staro-15-i-vise-godina-koje-zivi-u-vanbracnoj-zajednici-prema-starosti-i-polu.xlsx" "$RAW/mun_consensual_union/9_stanovnistvo-staro-15-i-vise-godina-koje-zivi-u-vanbracnoj-zajednici-prema-starosti-i-polu.xlsx" && echo "mun_consensual_union ok"
get "https://popis2022.stat.gov.rs/media/31369/10_stanovnistvo-staro-15-i-vise-godina-prema-polu-starosti-i-broju-zivoro%C4%91ene-dece.xlsx" "$RAW/mun_fertility/10_stanovnistvo-staro-15-i-vise-godina-prema-polu-starosti-i-broju-zivorođene-dece.xlsx" && echo "mun_fertility ok"
get "https://popis2022.stat.gov.rs/media/31417/20_stanovnistvo-staro-15-i-vise-godina-prema-skolskoj-spremi-polu-starosti-i-tipu-naselja.xlsx" "$RAW/mun_education_settlement_type/20_stanovnistvo-staro-15-i-vise-godina-prema-skolskoj-spremi-polu-starosti-i-tipu-naselja.xlsx" && echo "mun_education_settlement_type ok"
get "https://popis2022.stat.gov.rs/media/31370/11_domacinstva-prema-broju-clanova.xlsx" "$RAW/mun_households_size/11_domacinstva-prema-broju-clanova.xlsx" && echo "mun_households_size ok"
get "https://popis2022.stat.gov.rs/media/31371/12_staracka-domacinstva.xlsx" "$RAW/mun_elderly_households/12_staracka-domacinstva.xlsx" && echo "mun_elderly_households ok"
get "https://popis2022.stat.gov.rs/media/31372/13_stanovnistvo-prema-migratornim-obelezjima.xlsx" "$RAW/mun_migration/13_stanovnistvo-prema-migratornim-obelezjima.xlsx" && echo "mun_migration ok"
get "https://popis2022.stat.gov.rs/media/31373/14_doseljeno-stanovnistvo-prema-podrucju-sa-kojeg-se-doselilo-periodu-doseljenja-i-polu.xlsx" "$RAW/mun_migrants_origin/14_doseljeno-stanovnistvo-prema-podrucju-sa-kojeg-se-doselilo-periodu-doseljenja-i-polu.xlsx" && echo "mun_migrants_origin ok"
get "https://popis2022.stat.gov.rs/media/31374/15_porodice-s-decom-prema-tipu-porodice-broju-i-starosti-dece.xlsx" "$RAW/mun_families_children/15_porodice-s-decom-prema-tipu-porodice-broju-i-starosti-dece.xlsx" && echo "mun_families_children ok"
get "https://popis2022.stat.gov.rs/media/31375/16_porodice-prema-tipu.xlsx" "$RAW/mun_families_type/16_porodice-prema-tipu.xlsx" && echo "mun_families_type ok"
get "https://popis2022.stat.gov.rs/media/31414/17_stanovnistvo-prema-ekonomskoj-aktivnosti-starosti-i-polu.xlsx" "$RAW/mun_economic_activity/17_stanovnistvo-prema-ekonomskoj-aktivnosti-starosti-i-polu.xlsx" && echo "mun_economic_activity ok"
get "https://popis2022.stat.gov.rs/media/31415/18_stanovnistvo-prema-statusu-invaliditeta-starosti-polu-i-tipu-naselja.xlsx" "$RAW/mun_disability/18_stanovnistvo-prema-statusu-invaliditeta-starosti-polu-i-tipu-naselja.xlsx" && echo "mun_disability ok"
get "https://popis2022.stat.gov.rs/media/31416/19_osobe-s-invaliditetom-prema-vrsti-problema-starosti-i-polu.xlsx" "$RAW/mun_disability_type/19_osobe-s-invaliditetom-prema-vrsti-problema-starosti-i-polu.xlsx" && echo "mun_disability_type ok"
get "https://popis2022.stat.gov.rs/media/31430/%D1%822i.xlsx" "$RAW/mun_dwellings_rooms/т2i.xlsx" && echo "mun_dwellings_rooms ok"
get "https://popis2022.stat.gov.rs/media/31431/%D1%824.xlsx" "$RAW/mun_dwellings_auxiliary/т4.xlsx" && echo "mun_dwellings_auxiliary ok"
get "https://popis2022.stat.gov.rs/media/31432/%D1%825.xlsx" "$RAW/mun_dwellings_space_a/т5.xlsx" && echo "mun_dwellings_space_a ok"
get "https://popis2022.stat.gov.rs/media/31433/%D1%826.xlsx" "$RAW/mun_dwellings_space_b/т6.xlsx" && echo "mun_dwellings_space_b ok"
get "https://popis2022.stat.gov.rs/media/31434/%D1%827.xlsx" "$RAW/mun_dwellings_tenure/т7.xlsx" && echo "mun_dwellings_tenure ok"
get "https://popis2022.stat.gov.rs/media/31435/%D1%828.xlsx" "$RAW/mun_dwellings_water/т8.xlsx" && echo "mun_dwellings_water ok"
get "https://popis2022.stat.gov.rs/media/31436/%D1%829.xlsx" "$RAW/mun_dwellings_energy_heating/т9.xlsx" && echo "mun_dwellings_energy_heating ok"
get "https://popis2022.stat.gov.rs/media/31438/t10.xlsx" "$RAW/mun_buildings_dwellings/t10.xlsx" && echo "mun_buildings_dwellings ok"
get "https://popis2022.stat.gov.rs/media/31437/t11.xlsx" "$RAW/mun_buildings_age/t11.xlsx" && echo "mun_buildings_age ok"
get "https://popis2022.stat.gov.rs/media/31439/t12.xlsx" "$RAW/mun_buildings_floors_lift/t12.xlsx" && echo "mun_buildings_floors_lift ok"
get "https://popis2022.stat.gov.rs/media/31440/t13.xlsx" "$RAW/mun_buildings_walls/t13.xlsx" && echo "mun_buildings_walls ok"
get "https://popis2022.stat.gov.rs/media/31442/dnevne_migracije_u%C4%8Denika_i_studenata_po_polu_i_tipu_naselja.xlsx" "$RAW/mun_commuting_students/dnevne_migracije_učenika_i_studenata_po_polu_i_tipu_naselja.xlsx" && echo "mun_commuting_students ok"
get "https://popis2022.stat.gov.rs/media/31441/dnevne_migracije_aktivnog_stanovnistva_koje_obavlja_zanimanje_po_polu_i_tipu_naselja.xlsx" "$RAW/mun_commuting_workers/dnevne_migracije_aktivnog_stanovnistva_koje_obavlja_zanimanje_po_polu_i_tipu_naselja.xlsx" && echo "mun_commuting_workers ok"
get "https://popis2022.stat.gov.rs/media/31449/23_porodice-prema-tipu-i-broju-clanova.xlsx" "$RAW/mun_families_type_size/23_porodice-prema-tipu-i-broju-clanova.xlsx" && echo "mun_families_type_size ok"
get "https://popis2022.stat.gov.rs/media/31450/24_ekonomski-aktivno-stanovnistvo-koje-obavlja-zanimanje-prema-delatnosti-i-polu.xlsx" "$RAW/mun_workers_industry/24_ekonomski-aktivno-stanovnistvo-koje-obavlja-zanimanje-prema-delatnosti-i-polu.xlsx" && echo "mun_workers_industry ok"
get "https://popis2022.stat.gov.rs/media/31451/25_ekonomski-aktivno-stanovnistvo-koje-obavlja-zanimanje-prema-grupama-zanimanja-i-polu.xlsx" "$RAW/mun_workers_occupation/25_ekonomski-aktivno-stanovnistvo-koje-obavlja-zanimanje-prema-grupama-zanimanja-i-polu.xlsx" && echo "mun_workers_occupation ok"
echo "== RZS open data: wages, employment, municipal indicators, code lists"
get "https://opendata.stat.gov.rs/data/WcfJsonRestService.Service1.svc/dataset/SIFNAS/1/csv" "$RAW/od_settlement_codes/SIFNAS.csv" && echo "od_settlement_codes ok"
get "https://opendata.stat.gov.rs/data/WcfJsonRestService.Service1.svc/dataset/SIFOPS/1/csv" "$RAW/od_municipality_codes/SIFOPS.csv" && echo "od_municipality_codes ok"
get "https://opendata.stat.gov.rs/data/WcfJsonRestService.Service1.svc/dataset/NSTJ/1/csv" "$RAW/od_territory_codes/NSTJ.csv" && echo "od_territory_codes ok"
get "https://opendata.stat.gov.rs/data/WcfJsonRestService.Service1.svc/dataset/02IND01G01/1/csv" "$RAW/od_municipal_indicators_annual/02IND01G01.csv" && echo "od_municipal_indicators_annual ok"
get "https://opendata.stat.gov.rs/data/WcfJsonRestService.Service1.svc/dataset/03IND01/1/csv" "$RAW/od_municipal_indicators_latest/03IND01.csv" && echo "od_municipal_indicators_latest ok"
get "https://opendata.stat.gov.rs/data/WcfJsonRestService.Service1.svc/dataset/2403040403IND01/1/csv" "$RAW/od_net_wage_by_residence_annual/2403040403IND01.csv" && echo "od_net_wage_by_residence_annual ok"
get "https://opendata.stat.gov.rs/data/WcfJsonRestService.Service1.svc/dataset/2403040403IND02/1/csv" "$RAW/od_gross_wage_by_residence_annual/2403040403IND02.csv" && echo "od_gross_wage_by_residence_annual ok"
get "https://opendata.stat.gov.rs/data/WcfJsonRestService.Service1.svc/dataset/24021105IND01/1/csv" "$RAW/od_employment_by_residence/24021105IND01.csv" && echo "od_employment_by_residence ok"
get "https://opendata.stat.gov.rs/data/WcfJsonRestService.Service1.svc/dataset/18020113IND01/1/csv" "$RAW/od_livelihood_sources/18020113IND01.csv" && echo "od_livelihood_sources ok"
get "https://opendata.stat.gov.rs/data/WcfJsonRestService.Service1.svc/dataset/18030302IND01/1/csv" "$RAW/od_population_estimates_municipal/18030302IND01.csv" && echo "od_population_estimates_municipal ok"
get "https://opendata.stat.gov.rs/data/WcfJsonRestService.Service1.svc/dataset/0508010601IND01/1/csv" "$RAW/od_dwellings_building_age/0508010601IND01.csv" && echo "od_dwellings_building_age ok"
echo
du -sh "$RAW" 2>/dev/null
if [ $FAILED -ne 0 ]; then echo "Some downloads failed. Re-run the same command; finished files are skipped."; exit 1; fi
echo "All done. Tell Claude it finished."
