import {
    CONSTRUCT_TEMPLATE,
    createDimensionSelector,
    createDimensionValuesWhere,
    SPARQL_PREFIXES,
} from "./shared-query-parts";

/**
 * Gets the values for a versioned dimension from a SHACL in list constraint on the cube.
 *
 * @param cubeIri the cube iri
 * @param dimensionIri the dimension iri
 * @param locale the locale for which to load the labels and descriptions
 * @returns a sparql CONSTRUCT query
 */
export function getValuesForVersionedDimensionFromShInList(cubeIri: string, dimensionIri: string, locale: string): string {
    const valuePatterns = `${createDimensionSelector(cubeIri, dimensionIri, true)}
            ?dimension sh:in/rdf:rest*/rdf:first ?versionedValue .`;

    return `
${SPARQL_PREFIXES}

CONSTRUCT {
    ${CONSTRUCT_TEMPLATE}
}
${createDimensionValuesWhere({ dimensionIri, versioned: true, valuePatterns, locale })}
`;
}
