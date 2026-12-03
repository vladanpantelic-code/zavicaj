#!/bin/bash
# Download the Serbian census sources into pipeline/.cache/zavicaj/raw/.
# Run on your own Mac (Claude's shell cannot reach the Serbian government sites):
#   cd ~/Sites/srbijaciv/pipeline && bash fetch.sh
# Safe to re-run: files already downloaded are skipped. Takes a few minutes.
set -u
cd "$(dirname "$0")"
RAW=".cache/zavicaj/raw"
GIS="https://gis.stat.gov.rs/server/rest/services/Hosted"
CENSUS="$GIS/Indikatori_popis_stanivnistva_2022_1/FeatureServer"
GRID="$GIS/Indikatori_Popis_stanovistva_grid_4/FeatureServer"
AGRI="$GIS/Indikatori_popis_poljoprivrede_2023_naselja_1/FeatureServer"
KIM="https://gis.stat.gov.rs/server/rest/services/GeoRS/kosovo_i_metohija/FeatureServer"
XLSX="https://popis2022.stat.gov.rs/media"
FAILED=0

get() { # url dest
  [ -s "$2" ] && return 0
  mkdir -p "$(dirname "$2")"
  if curl -sS -f -L --retry 4 --retry-delay 3 -m 300 -A "zavicaj-pipeline" -o "$2.part" "$1"; then
    mv "$2.part" "$2"
  else
    echo "  FAILED: $1"; rm -f "$2.part"; FAILED=1; return 1
  fi
}

layer() { # id url geometry(true|false) where
  id="$1"; url="$2"; geom="$3"; where="${4:-idjezik%3D2}"
  dir="$RAW/$id"; mkdir -p "$dir"
  count=$(curl -sS -f --retry 4 -m 60 "$url/query?where=$where&returnCountOnly=true&f=json" | sed -E 's/.*"count": *([0-9]+).*/\1/')
  case "$count" in ''|*[!0-9]*) echo "  FAILED count for $id"; FAILED=1; return 1;; esac
  echo "$count" > "$dir/count.txt"
  pages=$(( (count + 999) / 1000 ))
  echo "$id: $count features, $pages page(s)"
  p=0
  while [ $p -lt $pages ]; do
    f=$(printf "%s/page_%04d.json" "$dir" $p)
    off=$((p * 1000))
    if get "$url/query?where=$where&outFields=*&returnGeometry=$geom&orderByFields=objectid&resultOffset=$off&resultRecordCount=1000&outSR=32634&f=json" "$f"; then
      if grep -q '"error"' "$f"; then echo "  server error in $f"; mv "$f" "$f.error"; FAILED=1; fi
    fi
    p=$((p + 1)); sleep 0.2
  done
}

echo "== Census 2022: settlements (naselja)"
layer settlements_pop        "$CENSUS/29" true
layer settlements_households "$CENSUS/23" false
layer settlements_dwellings  "$CENSUS/17" false
layer settlements_density    "$CENSUS/11" false
layer settlements_hhsize     "$CENSUS/5"  false
echo "== Census 2022: municipalities"
layer municipalities_pop     "$CENSUS/24" true
echo "== Kosovo and Metohija outline (no 2022 census data)"
layer kosovo_metohija "$KIM/0" true "1%3D1"
echo "== Neighbouring countries (Natural Earth, public domain)"
mkdir -p "$RAW/naturalearth_admin0"
get "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_admin_0_countries.geojson" \
  "$RAW/naturalearth_admin0/ne_10m_admin_0_countries.geojson"
echo "== Census 2022: 1 km grid"
layer grid_1 "$GRID/0" true
layer grid_2 "$GRID/1" false
layer grid_3 "$GRID/2" false
layer grid_4 "$GRID/3" false
layer grid_5 "$GRID/4" false
echo "== Agricultural census 2023: settlements"
layer agri_settlements_1 "$AGRI/0" false
layer agri_settlements_2 "$AGRI/1" false
layer agri_settlements_3 "$AGRI/2" false
layer agri_settlements_4 "$AGRI/3" false
echo "== Census 2022 Excel tables by settlement"
get "$XLSX/31355/0_ukupan-broj-stanovnika-naselja.xlsx"            "$RAW/xlsx_total_population/0_ukupan-broj-stanovnika-naselja.xlsx" && echo "xlsx_total_population ok"
get "$XLSX/31356/1_stanovnistvo-prema-starosti-i-polu.xlsx"         "$RAW/xlsx_age_sex/1_stanovnistvo-prema-starosti-i-polu.xlsx" && echo "xlsx_age_sex ok"
get "$XLSX/31357/2_domacinstva-prema-broju-clanova.xlsx"            "$RAW/xlsx_households_size/2_domacinstva-prema-broju-clanova.xlsx" && echo "xlsx_households_size ok"
get "$XLSX/31358/3_porodice-prema-tipu-i-broju-clanova.xlsx"        "$RAW/xlsx_families/3_porodice-prema-tipu-i-broju-clanova.xlsx" && echo "xlsx_families ok"
get "$XLSX/31418/4_uporedni-pregled-broja-stanovnika-1948-2022.xlsx" "$RAW/xlsx_pop_1948_2022/4_uporedni-pregled-broja-stanovnika-1948-2022.xlsx" && echo "xlsx_pop_1948_2022 ok"
get "$XLSX/31419/5_uporedni-pregled-broja-domacinstava-1948-2022.xlsx" "$RAW/xlsx_households_1948_2022/5_uporedni-pregled-broja-domacinstava-1948-2022.xlsx" && echo "xlsx_households_1948_2022 ok"
get "$XLSX/31429/t1i.xlsx"                                           "$RAW/xlsx_housing_units/t1i.xlsx" && echo "xlsx_housing_units ok"

echo
du -sh "$RAW" 2>/dev/null
if [ $FAILED -ne 0 ]; then echo "Some downloads failed. Re-run the same command; finished files are skipped."; exit 1; fi
echo "All done. Tell Claude it finished."
