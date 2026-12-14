import { CubeFilter } from "./model/cube-dimension-filter";
import {
    CONSTRUCT_TEMPLATE,
    createDimensionSelector,
    createDimensionValuesWhere,
    createObservationFilterPatterns,
    SPARQL_PREFIXES,
} from "./shared-query-parts";

/**
 * Gets the values for an unversioned dimension from the observations of a cube.
 *
 * @param cubeIri the cube iri
 * @param dimensionIri the dimensionIri
 * @param filters filters on other dimensions, restricting the observations
 * @param locale the locale for which to load the labels and descriptions
 * @returns a sparql CONSTRUCT query
 */
export function getValuesForUnversionedDimensionFromObservations(cubeIri: string, dimensionIri: string, filters: CubeFilter[], locale: string): string {
    const hasFilters = filters.length > 0;

    const valuePatterns = `${createDimensionSelector(cubeIri, dimensionIri, false)}
            ${hasFilters
                ? ""
                // without filters, dimensions with an sh:in list are served by the sh:in query
                : "FILTER NOT EXISTS { ?dimension sh:in ?in . }"}
            <${cubeIri}> cube:observationSet/cube:observation ?observation .
            ${createObservationFilterPatterns(filters)}
            ?observation <${dimensionIri}> ?versionedValue .`;

    return `
${SPARQL_PREFIXES}

# unversioned values for dimension from observations (${hasFilters ? "with" : "no"} filters)

CONSTRUCT {
    ${CONSTRUCT_TEMPLATE}
    ${hasFilters ? "?dimensionIri app:unversionedValuesFromObservations ?unversionedValue ." : ""}
}
${createDimensionValuesWhere({ dimensionIri, versioned: false, valuePatterns, locale })}
`;
}
