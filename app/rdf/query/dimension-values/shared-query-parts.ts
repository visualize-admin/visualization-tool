import { CubeDimension } from "rdf-cube-view-query";

import { FIELD_VALUE_NONE } from "@/configurator/constants";
import { isMostRecentValue } from "@/domain/most-recent-value";
import { getFiltersList } from "@/rdf/query-dimension-values";
import { getQueryLocales } from "@/rdf/query-utils";

import {
    CubeDimensionFilterType,
    CubeFilter,
    CubeMultiFilter,
    CubeSingleFilter,
} from "./model/cube-dimension-filter";

export const SPARQL_PREFIXES = `
PREFIX cube: <https://cube.link/>
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
PREFIX schema: <http://schema.org/>
PREFIX sh: <http://www.w3.org/ns/shacl#>
PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
PREFIX app: <http://visualize.admin.ch/vocabulary#>
`;


export const CONSTRUCT_TEMPLATE = `
    ?dimensionIri rdf:first ?unversionedValue .

    ?unversionedValue schema:name ?name ;
        schema:alternateName ?alternateName ;
        schema:description ?description ;
        schema:identifier ?identifier ;
        schema:position ?position ;
        schema:color ?color ;
        geo:hasGeometry ?geometry ;
        schema:latitude ?latitude ;
        schema:longitude ?longitude ;
    .

`;

const LOCALIZED_PROPERTIES = [
    ["schema:name", "name"],
    ["schema:description", "description"],
    ["schema:alternateName", "alternateName"],
] as const;

/**
 * Metadata lookups for ?versionedValue.
 *
 * All BINDs are emitted after all OPTIONALs: GraphDB evaluates a group in
 * order and does not carry bindings across a BIND, so an OPTIONAL placed after
 * a BIND is evaluated as a scan over the whole predicate.
 *
 * @param extraBinds additional BIND clauses to emit at the very end
 */
export function createWhereTemplate(locale: string, extraBinds: string[] = []) {
    const locales = getQueryLocales(locale);
    const optionals = LOCALIZED_PROPERTIES.flatMap(([p, o]) =>
        locales.map(
            (l) => `OPTIONAL { ?versionedValue ${p} ?${o}_${l} . FILTER(LANG(?${o}_${l}) = "${l}") }`
        )
    );
    const binds = LOCALIZED_PROPERTIES.map(
        ([, o]) => `BIND(COALESCE(${locales.map((l) => `?${o}_${l}`).join(", ")}) AS ?${o})`
    );

    return `
    ${optionals.join("\n    ")}
    OPTIONAL { ?versionedValue schema:identifier ?identifier . }
    OPTIONAL { ?versionedValue schema:position ?position . }
    OPTIONAL { ?versionedValue schema:color ?color . }
    OPTIONAL { ?versionedValue geo:hasGeometry ?geometry . }
    OPTIONAL { ?versionedValue schema:latitude ?latitude . }
    OPTIONAL { ?versionedValue schema:longitude ?longitude . }
    ${[...binds, ...extraBinds].join("\n    ")}
`;
}

/**
 * Builds the WHERE clause shared by all dimension value queries.
 *
 * The distinct values come from a single flat sub-SELECT (`valuePatterns`
 * must bind ?versionedValue). Keeping the dimension check, the observation
 * filters and the value lookup in one group lets the database order them
 * freely; nested sub-SELECTs and BINDs between them prevent bindings from
 * being passed along, which made this query very slow on GraphDB.
 *
 * Versioned values are mapped to their unversioned counterpart via
 * schema:sameAs, unversioned values are used as-is.
 */
export function createDimensionValuesWhere({
    dimensionIri,
    versioned,
    valuePatterns,
    locale,
}: {
    dimensionIri: string;
    versioned: boolean;
    valuePatterns: string;
    locale: string;
}) {
    const extraBinds = [`BIND(<${dimensionIri}> AS ?dimensionIri)`];
    if (!versioned) {
        extraBinds.push("BIND(?versionedValue AS ?unversionedValue)");
    }

    return `WHERE {
    {
        SELECT DISTINCT ?versionedValue WHERE {
            ${valuePatterns}
        }
    }
    ${versioned ? "?versionedValue schema:sameAs ?unversionedValue ." : ""}
    ${createWhereTemplate(locale, extraBinds)}
}`;
}

/**
 * Patterns selecting the dimension in the cube shape, either requiring or
 * excluding a schema:version on it.
 */
export function createDimensionSelector(cubeIri: string, dimensionIri: string, versioned: boolean) {
    return `<${cubeIri}> cube:observationConstraint/sh:property ?dimension .
            ?dimension sh:path <${dimensionIri}> .
            ${versioned
                ? "?dimension schema:version ?version ."
                : "FILTER NOT EXISTS { ?dimension schema:version ?version . }"}`;
}

/**
 * Converts the filters on other dimensions into flat triple patterns on
 * ?observation, ordered from most to least selective: single non-literal,
 * multi non-literal, single literal, multi literal.
 */
export function createObservationFilterPatterns(filters: CubeFilter[]) {
    const levels = [
        filters.filter((f) => f.filterType === CubeDimensionFilterType.single && !f.isLiteralFilter()),
        filters.filter((f) => f.filterType === CubeDimensionFilterType.multi && !f.isLiteralFilter()),
        filters.filter((f) => f.filterType === CubeDimensionFilterType.single && f.isLiteralFilter()),
        filters.filter((f) => f.filterType === CubeDimensionFilterType.multi && f.isLiteralFilter()),
    ].filter((level) => level.length > 0);

    return levels
        .flatMap((level, i) =>
            level.map((f, index) => f.toSparqlFilter("observation", `dimension${i}_${index}`))
        )
        .map((block) =>
            block
                .split("\n")
                .map((l) => l.trim())
                .filter((l) => l.length > 0)
                .join("\n            ")
        )
        .filter((block) => block.length > 0)
        .join("\n            ");
}


export function createQueryFilter(
    filtersList: ReturnType<typeof getFiltersList>,
    dimensions: CubeDimension[],
    dimensionIri: string
): CubeFilter[] {

    if (filtersList.length === 0) {
        return [];
    }

    return filtersList
        .flatMap(([iri, value]): CubeFilter[] => {
            const dimension = dimensions.find((d) => d.path?.value === iri);

            if (!dimension) {
                console.warn(`Could not find dimension for filter with iri ${iri}`);
                return [];
            }

            // ignore the current dimension
            if (dimensionIri === iri) {
                return [];
            }

            // ignore filters with no value or with the special value
            if (
                value.type === "single" &&
                (value.value === FIELD_VALUE_NONE || isMostRecentValue(value.value))
            ) {
                return [];
            }

            // ignore range filters for now
            if (value.type === "range") {
                return [];
            }

            if (value.type === "multi") {
                const multiFilter = new CubeMultiFilter(dimension, value.values);
                return [multiFilter];
            }

            if (value.type === "single") {
                const singleFilter = new CubeSingleFilter(dimension, value.value);
                return [singleFilter];
            }
            return [];
        })
};
