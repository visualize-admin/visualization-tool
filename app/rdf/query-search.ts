import { descending } from "d3-array";
import groupBy from "lodash/groupBy";
import uniqBy from "lodash/uniqBy";
import ParsingClient from "sparql-http-client/ParsingClient";

import { SearchCube } from "@/domain/data";
import { truthy } from "@/domain/types";
import { SearchCubeFilter, SearchCubeFilterType, TimeUnit } from "@/graphql/resolver-types";
import { defaultLocale } from "@/locales/locales";
import { pragmas } from "@/rdf/create-source";
import { unitsToNode } from "@/rdf/mappings";
import { buildSearchCubes } from "@/rdf/parse-search-results";
import { computeScores, highlight } from "@/rdf/query-search-score-utils";
import {
  buildLocalizedBind,
  buildLocalizedOptionals,
  buildLocalizedSubQuery,
  GROUP_SEPARATOR,
  iriToNode,
  makeVisualizeDatasetFilter,
} from "@/rdf/query-utils";

/**
 * SharedDimension and TemporalDimensions filters are exclusive and cannot be done together due
 * to how the SPARQL query is done.
 */
const fanOutExclusiveFilters = (
  filters: SearchCubeFilter[] | null | undefined
): (SearchCubeFilter[] | null | undefined)[] => {
  if (!filters) {
    return [filters];
  }

  const { exclusive = [], common = [] } = groupBy(filters, (f) => {
    return f.type === SearchCubeFilterType.DataCubeTermset ||
      f.type === SearchCubeFilterType.TemporalDimension
      ? "exclusive"
      : "common";
  });

  if (!exclusive.length) {
    return [common];
  }

  return exclusive.map((ef) => [ef, ...common]);
};

export const mergeSearchCubes = (
  a: SearchCube | undefined,
  b: SearchCube
): SearchCube => {
  const mergedDimensions = uniqBy(
    [...(a?.dimensions ?? []), ...(b.dimensions ?? [])],
    "id"
  ).map((d) => ({
    ...d,
    termsets: uniqBy(d.termsets, "iri"),
  }));

  const mergedTermsets = uniqBy(
    [...(a?.termsets ?? []), ...(b.termsets ?? [])],
    "iri"
  );

  return {
    ...a,
    ...b,
    dimensions: mergedDimensions,
    termsets: mergedTermsets,
  };
};

export const searchCubes = async ({
  query,
  locale: _locale,
  filters,
  includeDrafts,
  fetchDimensionTermsets,
  sparqlClient,
}: {
  query?: string | null;
  locale?: string | null;
  filters?: SearchCubeFilter[] | null;
  includeDrafts?: Boolean | null;
  fetchDimensionTermsets?: boolean | null;
  sparqlClient: ParsingClient;
}) => {
  const locale = _locale ?? defaultLocale;
  // Search cubeIris along with their score
  const themeValues =
    filters
      ?.filter((x) => x.type === SearchCubeFilterType.DataCubeTheme)
      .map((v) => v.value) ?? [];
  const creatorValues =
    filters
      ?.filter((x) => x.type === SearchCubeFilterType.DataCubeOrganization)
      .map((v) => v.value) ?? [];

  const exclusiveFilters = fanOutExclusiveFilters(filters);
  const scoresQueries = exclusiveFilters.map((filters) =>
    mkScoresQuery(
      locale,
      filters,
      creatorValues,
      themeValues,
      includeDrafts,
      query,
      fetchDimensionTermsets
    )
  );

  const scoreResults = await Promise.all(
    scoresQueries.map((scoresQuery) =>
      sparqlClient.query.construct(scoresQuery, {
        operation: "postUrlencoded",
      })
    )
  );

  const parsedCubes = Object.values(
    scoreResults
      .map((x) => buildSearchCubes([...x]))
      .flatMap((d) => d)
      .reduce(
        (acc, d) => {
          acc[d.iri] = mergeSearchCubes(acc[d.iri], d);
          return acc;
        },
        {} as Record<string, SearchCube>
      )
  );

  const infoByCube = computeScores(parsedCubes, { query });

  const cubes = parsedCubes.filter(truthy);

  return cubes
    .sort((a, b) =>
      descending(infoByCube[a.iri].score, infoByCube[b.iri].score)
    )
    .map((cube) => ({
      cube,
      // Always go through highlight, so that the metadata is HTML-escaped even
      // when there is nothing to highlight.
      highlightedTitle: highlight(cube.title, query ?? ""),
      highlightedDescription: cube.description
        ? highlight(cube.description, query ?? "")
        : cube.description,
    }));
};

export type SearchResult = Awaited<ReturnType<typeof searchCubes>>[0];

const CREATOR_GRAPHS = `<https://lindas.admin.ch/fch/rvov> <https://lindas.admin.ch/sfa/opendataswiss>`;
const CREATOR_TYPES = `schema:Organization schema:GovernmentOrganization`;
const BAFU_CREATOR_IRI =
  "https://register.ld.admin.ch/opendataswiss/org/bundesamt-fur-umwelt-bafu";

const escapeSparqlString = (value: string) =>
  value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

/**
 * Builds the search CONSTRUCT query.
 *
 * Structure (each part is a UNION branch, CONSTRUCT merges their triples):
 *   1. core metadata (title, description, publisher, …)
 *   2. themes, aggregated per cube
 *   3. termsets
 *   4. creator
 *   5. subthemes (only when filtering by BAFU)
 *   6. dimensions (only for temporal / shared dimension filters)
 *
 * Every branch starts from the same cube selection (visualize dataset filter
 * plus all restricting search filters, expressed as FILTER EXISTS). This
 * keeps themes, termsets and creators from multiplying against each other,
 * and lets the database filter the cubes before any label lookups happen.
 *
 * Within a branch, localized BINDs come after all OPTIONALs: GraphDB evaluates
 * groups in order and doesn't carry bindings across a BIND, so an OPTIONAL
 * placed after one is evaluated as a full predicate scan.
 */
const mkScoresQuery = (
  locale: string,
  filters: SearchCubeFilter[] | null | undefined,
  creatorValues: string[],
  themeValues: string[],
  includeDrafts: Boolean | null | undefined,
  query: string | null | undefined,
  fetchDimensionTermsets: boolean | null | undefined
) => {
  const localeOptions = { locale };
  const includeSubthemes = creatorValues.includes(BAFU_CREATOR_IRI);
  const keywords = (query ?? "").split(" ").filter((d) => d.length > 0);

  const temporalFilters = (filters ?? []).filter(
    (f) => f.type === SearchCubeFilterType.TemporalDimension
  );
  const temporalUnitNodes = temporalFilters.map((filter) => {
    const value = filter.value as TimeUnit;
    const unitNode = unitsToNode.get(value);
    if (!unitNode) {
      throw Error(`Invalid temporal unit used ${value}`);
    }
    return unitNode;
  });
  const termsetFilters = (filters ?? []).filter(
    (f) => f.type === SearchCubeFilterType.DataCubeTermset
  );
  const termsetFilterValues = termsetFilters.map((f) => f.value.split(";"));

  // ---------------------------------------------------------------------------
  // Cube selection, repeated at the top of every branch
  // ---------------------------------------------------------------------------
  const restrictions = [
    themeValues.length
      ? `FILTER EXISTS {
          ?iri dcat:theme ?filterTheme .
          FILTER (?filterTheme IN (${themeValues.map(iriToNode).join(", ")}))
        }`
      : "",
    creatorValues.length
      ? `FILTER EXISTS {
          ?iri dcterms:creator|schema:creator ?filterCreator .
          FILTER (?filterCreator IN (${creatorValues.map(iriToNode).join(", ")}))
          VALUES ?filterCreatorGraph { ${CREATOR_GRAPHS} }
          GRAPH ?filterCreatorGraph {
            VALUES ?filterCreatorType { ${CREATOR_TYPES} }
            ?filterCreator a ?filterCreatorType .
          }
        }`
      : "",
    ...temporalUnitNodes.map(
      (unitNode) => `FILTER EXISTS {
          ?shape sh:property ?filterDimension .
          ?filterDimension
            sh:path ?filterDimensionIri ;
            cubeMeta:dataKind/time:unitType <${unitNode}> .
        }`
    ),
    ...termsetFilterValues.map((termsets) =>
      fetchDimensionTermsets
        ? `FILTER EXISTS {
          ?shape sh:property ?filterDimension .
          ?filterDimension
            sh:path ?filterDimensionIri ;
            a cube:KeyDimension ;
            sh:in/rdf:first ?filterValue .
          ?filterValue schema:inDefinedTermSet ?filterTermset .
          FILTER (?filterTermset IN (${termsets.map(iriToNode).join(", ")}))
        }`
        : `FILTER EXISTS {
          ?filterTermset meta:isUsedIn ?iri .
          FILTER (?filterTermset IN (${termsets.map(iriToNode).join(", ")}))
        }`
    ),
    keywords.length
      ? `FILTER EXISTS {
          VALUES ?keyword { ${keywords.map((d) => `"${escapeSparqlString(d)}"`).join(" ")} }
          {
            ?iri schema:name|schema:description|dcterms:publisher ?searchText .
          } UNION {
            ?iri dcterms:creator|schema:creator ?searchCreator .
            VALUES ?searchCreatorGraph { ${CREATOR_GRAPHS} }
            GRAPH ?searchCreatorGraph {
              VALUES ?searchCreatorType { ${CREATOR_TYPES} }
              ?searchCreator a ?searchCreatorType .
            }
            {
              GRAPH ?searchCreatorGraph { ?searchCreator schema:name ?searchText . }
            } UNION {
              GRAPH <https://lindas.admin.ch/fch/rvov> { ?searchCreator schema:alternateName ?searchText . }
            }
          } UNION {
            ?iri dcat:theme ?searchTheme .
            GRAPH <https://lindas.admin.ch/sfa/opendataswiss> {
              ?searchTheme a schema:DefinedTerm ;
                schema:inDefinedTermSet <https://register.ld.admin.ch/opendataswiss/category> ;
                schema:name ?searchText .
            }
          }${
            includeSubthemes
              ? ` UNION {
            ?iri schema:about ?searchSubtheme .
            GRAPH <https://lindas.admin.ch/foen/themes> {
              ?searchSubtheme a schema:DefinedTerm ;
                schema:inDefinedTermSet <https://register.ld.admin.ch/foen/theme> .
            }
            ?searchSubtheme schema:name ?searchText .
          }`
              : ""
          }
          FILTER (CONTAINS(LCASE(STR(?searchText)), LCASE(?keyword)))
        }`
      : "",
  ]
    .filter(truthy)
    .join("\n");

  const cubeSelection = `
      {
        ${makeVisualizeDatasetFilter({
          includeDrafts: !!includeDrafts,
          cubeIriVar: "?iri",
        })}
        ?iri a cube:Cube ;
          schema:creativeWorkStatus ?status .
        ${restrictions}
      }`;

  // ---------------------------------------------------------------------------
  // Branches
  // ---------------------------------------------------------------------------
  const coreBranch = `
    {
      # --- Core metadata ---
      ${cubeSelection}
      OPTIONAL { ?unversionedIri schema:hasPart ?iri . }
      OPTIONAL { ?iri dcterms:publisher ?publisher . }
      OPTIONAL { ?iri schema:datePublished ?datePublished . }
      ${buildLocalizedOptionals("iri", "schema:name", "title", localeOptions)}
      ${buildLocalizedOptionals("iri", "schema:description", "description", localeOptions)}
      ${buildLocalizedBind("title", localeOptions)}
      ${buildLocalizedBind("description", localeOptions)}
    }`;

  const themesBranch = `
    {
      # --- Themes, aggregated per cube ---
      SELECT
        ?iri
        (GROUP_CONCAT(DISTINCT ?themeIri; SEPARATOR="${GROUP_SEPARATOR}") AS ?themeIris)
        (GROUP_CONCAT(DISTINCT ?themeLabel; SEPARATOR="${GROUP_SEPARATOR}") AS ?themeLabels)
      WHERE {
        ${cubeSelection}
        OPTIONAL {
          ?iri dcat:theme ?themeIri .
          GRAPH <https://lindas.admin.ch/sfa/opendataswiss> {
            ?themeIri a schema:DefinedTerm ;
              schema:inDefinedTermSet <https://register.ld.admin.ch/opendataswiss/category> .
            ${buildLocalizedSubQuery("themeIri", "schema:name", "themeLabel", localeOptions)}
          }
        }
      }
      GROUP BY ?iri
    }`;

  // With a shared dimension filter (fetchDimensionTermsets), cube termsets
  // are not fetched; with a cube termset filter, only the filtered ones are.
  const termsetsBranch =
    termsetFilters.length && fetchDimensionTermsets
      ? ""
      : `
    {
      # --- Termsets ---
      ${cubeSelection}
      ?termsetIri meta:isUsedIn ?iri .
      ${termsetFilterValues
        .map(
          (termsets) =>
            `FILTER (?termsetIri IN (${termsets.map(iriToNode).join(", ")}))`
        )
        .join("\n")}
      ${buildLocalizedSubQuery("termsetIri", "schema:name", "termsetLabel", localeOptions)}
    }`;

  const creatorBranch = `
    {
      # --- Creator ---
      ${cubeSelection}
      ?iri dcterms:creator|schema:creator ?creatorIri .
      ${
        creatorValues.length
          ? `FILTER (?creatorIri IN (${creatorValues.map(iriToNode).join(", ")}))`
          : ""
      }
      VALUES ?creatorGraph { ${CREATOR_GRAPHS} }
      GRAPH ?creatorGraph {
        VALUES ?creatorType { ${CREATOR_TYPES} }
        ?creatorIri a ?creatorType .
        ${buildLocalizedOptionals("creatorIri", "schema:name", "creatorLabel", localeOptions)}
      }
      OPTIONAL {
        GRAPH <https://lindas.admin.ch/fch/rvov> {
          ${buildLocalizedSubQuery(
            "creatorIri",
            "schema:alternateName",
            "creatorAlternateName",
            localeOptions
          )}
        }
      }
      ${buildLocalizedBind("creatorLabel", localeOptions)}
    }`;

  // Add more subtheme termsets here when they are available
  const subthemesBranch = includeSubthemes
    ? `
    {
      # --- Subthemes ---
      ${cubeSelection}
      ?iri schema:about ?subthemeIri .
      GRAPH <https://lindas.admin.ch/foen/themes> {
        ?subthemeIri a schema:DefinedTerm ;
          schema:inDefinedTermSet <https://register.ld.admin.ch/foen/theme> .
      }
      ${buildLocalizedOptionals("subthemeIri", "schema:name", "subthemeLabel", localeOptions)}
      BIND (<https://register.ld.admin.ch/foen/theme> AS ?subthemeTermset)
      ${buildLocalizedBind("subthemeLabel", localeOptions)}
    }`
    : "";

  const temporalDimensionBranches = temporalUnitNodes.map(
    (unitNode) => `
    {
      # --- Temporal dimensions ---
      ${cubeSelection}
      ?shape sh:property ?dimension .
      ?dimension
        sh:path ?dimensionIri ;
        cubeMeta:dataKind/time:unitType <${unitNode}> .
      ${buildLocalizedOptionals("dimension", "schema:name", "dimensionLabel", localeOptions)}
      BIND (<${unitNode}> AS ?unitType)
      ${buildLocalizedBind("dimensionLabel", localeOptions)}
    }`
  );

  const sharedDimensionBranches = fetchDimensionTermsets
    ? termsetFilterValues.map(
        (termsets) => `
    {
      # --- Shared dimensions ---
      ${cubeSelection}
      ?shape sh:property ?dimension .
      ?dimension
        sh:path ?dimensionIri ;
        a cube:KeyDimension ;
        sh:in/rdf:first ?value .
      ?value schema:inDefinedTermSet ?dimensionTermsetIri .
      FILTER (?dimensionTermsetIri IN (${termsets.map(iriToNode).join(", ")}))
      ${buildLocalizedOptionals("dimension", "schema:name", "dimensionLabel", localeOptions)}
      ${buildLocalizedOptionals("dimensionTermsetIri", "schema:name", "dimensionTermsetLabel", localeOptions)}
      ${buildLocalizedBind("dimensionLabel", localeOptions)}
      ${buildLocalizedBind("dimensionTermsetLabel", localeOptions)}
    }`
      )
    : [];

  const branches = [
    coreBranch,
    themesBranch,
    termsetsBranch,
    creatorBranch,
    subthemesBranch,
    ...temporalDimensionBranches,
    ...sharedDimensionBranches,
  ].filter(truthy);

  return `
  ${pragmas}

  PREFIX cube: <https://cube.link/>
  PREFIX cubeMeta: <https://cube.link/meta/>
  PREFIX dcat: <http://www.w3.org/ns/dcat#>
  PREFIX dcterms: <http://purl.org/dc/terms/>
  PREFIX meta: <https://cube.link/meta/>
  PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
  PREFIX schema: <http://schema.org/>
  PREFIX sh: <http://www.w3.org/ns/shacl#>
  PREFIX time: <http://www.w3.org/2006/time#>
  PREFIX visualize: <https://visualize.admin.ch/>

  CONSTRUCT {
    ?iri
      a cube:Cube ;
      schema:hasPart ?unversionedIri ;
      cube:observationConstraint ?shape ;
      dcterms:publisher ?publisher ;
      schema:about ?subthemeIri;
      schema:creativeWorkStatus ?status ;
      schema:creator ?creatorIri ;
      schema:datePublished ?datePublished;
      schema:description ?description ;
      schema:name ?title ;
      schema:workExample <https://ld.admin.ch/application/visualize> ;
      visualize:hasDimension ?dimensionIri ;
      visualize:hasThemeIris ?themeIris ;
      visualize:hasThemeLabels ?themeLabels .

    ?dimensionIri
      visualize:hasTimeUnit ?unitType ;
      schema:name ?dimensionLabel ;
      visualize:hasTermset ?dimensionTermsetIri .

    ?dimensionTermsetIri schema:name ?dimensionTermsetLabel .

    ?termsetIri
      meta:isUsedIn ?iri ;
      schema:name ?termsetLabel .

    ?creatorIri
      schema:name ?creatorLabel ;
      schema:alternateName ?creatorAlternateName .

    ?subthemeIri
      schema:inDefinedTermSet ?subthemeTermset ;
      schema:name ?subthemeLabel .
  } WHERE {
    ${branches.join("\n    UNION")}
  }`;
};
