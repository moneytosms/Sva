# Kerala wheelchair access: link out, do not import

Research for [#399](https://github.com/moneytosms/Sva/issues/399), 2026-12-13. **All links in this note were accessed on 2026-12-13 (UTC).** The tag definitions below are mapping conventions. The recommendations are engineering judgements for Sva, not survey results or a legal opinion.

**Decision for M6:** Keep the [Kerala places seed](https://github.com/moneytosms/Sva/blob/496d823a2418270f15e272a66d8d9a3bfd92fa06/docs/places-sources.md) independent. If offering OpenStreetMap (OSM), let people deliberately open the [external map](https://www.openstreetmap.org/) without sending a health query, profile or current location. Do not embed tiles, retrieve tags, prefetch a link or copy values into the APK, static website or offline cache. This is a recommendation, not a new integration. Coverage is unmeasured; [a positive tag is not a guarantee of suitability](https://wiki.openstreetmap.org/wiki/Wheelchair_accessible_toilets), and importing records introduces [redistribution duties](https://opendatacommons.org/licenses/odbl/1-0/).

## What the tags can tell us

Treat each mapped feature separately. Keep [`wheelchair`](https://wiki.openstreetmap.org/wiki/Key:wheelchair) values distinct: `yes` indicates unrestricted access, `limited` partial access or possible assistance, `no` no unrestricted access, and `designated` a purpose-built or designated feature. For Sva, keep missing, unsupported or conflicting evidence **unknown**, never a negative. Do not turn proximity into a facility match.

| Question | Evidence and limits |
| --- | --- |
| Which entrance? | Check [`entrance=*` plus `wheelchair=*`](https://wiki.openstreetmap.org/wiki/Key:entrance) on that entrance node. Exclude `entrance=no`. A general [venue rating](https://wiki.openstreetmap.org/wiki/Key:wheelchair) does not identify a specific door. |
| Is there designated parking? | On `amenity=parking`, [`capacity:disabled`](https://wiki.openstreetmap.org/wiki/Key:capacity:disabled) may give a number, `yes` (count unknown) or `no`. An individual bay may use `parking_space=disabled`. Neither establishes current availability or a continuous path to the door. |
| Is there seating? | A mapped [`amenity=bench` with `wheelchair=*`](https://wiki.openstreetmap.org/wiki/Tag:amenity%3Dbench) describes that bench. Neither it nor a [venue-wide rating](https://wiki.openstreetmap.org/wiki/Key:wheelchair) confirms accessible waiting-room seating. Keep that field unknown without direct evidence. |
| Is the toilet accessible? | Use [`toilets:wheelchair`](https://wiki.openstreetmap.org/wiki/Key:toilets:wheelchair) on a venue, or [`amenity=toilets`](https://wiki.openstreetmap.org/wiki/Tag:amenity%3Dtoilets) with [`wheelchair`](https://wiki.openstreetmap.org/wiki/Wheelchair_accessible_toilets) for a separately mapped toilet. Do not infer from entrance access. Check user restrictions, fees and hours separately. |
| What are the limitations? | [`wheelchair:description`](https://wiki.openstreetmap.org/wiki/Key:wheelchair:description) and language-specific forms such as `wheelchair:description:en` are notes. Do not promote free text to a verified boolean. |

**Freshness:** [`check_date`](https://wiki.openstreetmap.org/wiki/Key:check_date) can refer only to the object's existence. Prefer a check scoped to the specific key (`check_date:<key>`) when present. [`survey:date`](https://wiki.openstreetmap.org/wiki/Key:survey:date) records an in-person survey of the object, not necessarily a test of each feature. Keep object survey, attribute check and download dates separate. If a field has no usable check date, report freshness unknown.

## Kerala coverage: not measured

**Not run successfully, 2026-12-13 UTC.** The [Overpass endpoint](https://overpass-api.de/api/interpreter) refused the count request from the research environment. No counts were returned. This is not zero coverage. The exact [Overpass QL](https://wiki.openstreetmap.org/wiki/Overpass_API/Overpass_QL) request follows for reproduction on an authorised instance.

```text
[out:json][timeout:90];
area["boundary"="administrative"]["ISO3166-2"="IN-KL"]->.kl;
.kl out count;
nwr(area.kl)["amenity"~"^(hospital|clinic|pharmacy)$"]->.fac;
.fac out count;
nwr.fac["wheelchair"]; out count;
nwr.fac["wheelchair"="yes"]; out count;
nwr.fac["toilets:wheelchair"]; out count;
nwr.fac["wheelchair:description"]; out count;
node(area.kl)["entrance"]["entrance"!="no"]->.doors;
.doors out count;
node.doors["wheelchair"]; out count;
nwr(area.kl)["amenity"="parking"]->.parks;
.parks out count;
nwr.parks["capacity:disabled"]; out count;
nwr(area.kl)["amenity"="toilets"]->.wc;
.wc out count;
nwr.wc["wheelchair"]; out count;
```

Read the [count outputs](https://wiki.openstreetmap.org/wiki/Overpass_API/Overpass_QL) in order. Require exactly one Kerala area and a complete response without errors. Record the run date, data timestamp and totals. Rows 2 to 6 give the mapped hospital/clinic/pharmacy denominator, then counts with any wheelchair value, explicit yes, a toilet rating and an unlocalised description. Divide each numerator by row 2 only if nonzero. Rows 7/8, 9/10 and 11/12 are denominator/tagged pairs for entrances, parking and toilets statewide. These are separate populations, **not** necessarily attached to care facilities. Tag presence includes negative answers. No waiting-room seating proxy is counted. Object counts are not unique institutions or a measure of all Kerala facilities. Before reconsidering import, separately match and manually check a sample against the [seed sources](https://github.com/moneytosms/Sva/blob/496d823a2418270f15e272a66d8d9a3bfd92fa06/docs/places-sources.md).

## APK and web distribution

- **External link only (recommended).** On the no-copy design above, neither build distributes an OSM database or displays an OSM-derived result. Our reading of [ODbL §§1, 4.2 to 4.6](https://opendatacommons.org/licenses/odbl/1-0/) is that this link alone does not trigger database share-alike or a download offer. Reassess if Sva starts rendering or storing OSM content.
- **If bundling later.** Treat a substantial extract enriched or transformed into a directory as a derivative database. For both APK assets and web downloads, preserve notices and include the licence or URI with the data and documentation. Display, next to public results, “© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), data under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)”. Keep the credit and URLs readable offline. See [OSMF attribution guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) and [ODbL §§4.2 to 4.4](https://opendatacommons.org/licenses/odbl/1-0/).
- **Share-alike is about the database.** Under [ODbL §§2.3, 4.4 to 4.7](https://opendatacommons.org/licenses/odbl/1-0/), publicly using the derivative or publishing results from it requires licensing the derivative under ODbL or permitted terms and offering recipients the machine-readable database or complete changes/method including additions, free online. Offer an unrestricted copy if packaging would restrict those rights. This does not by itself relicense app code or independent databases in a collection. Do not merge incompatible third-party data into the derivative. Review the actual data flow and licences before shipping an import.
