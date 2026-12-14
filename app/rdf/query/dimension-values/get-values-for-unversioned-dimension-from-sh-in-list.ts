import {
    CONSTRUCT_TEMPLATE,
    createDimensionSelector,
    createDimensionValuesWhere,
    SPARQL_PREFIXES,
} from "./shared-query-parts";

/**
 * Get all possible values for a dimension that is not versioned and has an sh:in list as constraint.
 *
 * @param cubeIri the iri of the cube
 * @param dimensionIri the dimension iri
 * @param locale the locale for which to load the labels and descriptions
 * @returns a sparql CONSTRUCT query
 */
export function getValuesForUnversionedDimensionFromShInList(cubeIri: string, dimensionIri: string, locale: string): string {
    const valuePatterns = `${createDimensionSelector(cubeIri, dimensionIri, false)}
            ?dimension sh:in/rdf:rest*/rdf:first ?versionedValue .`;

    return `
${SPARQL_PREFIXES}

CONSTRUCT {
    ${CONSTRUCT_TEMPLATE}
}
${createDimensionValuesWhere({ dimensionIri, versioned: false, valuePatterns, locale })}
`;
}
