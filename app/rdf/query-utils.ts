import { locales } from "@/locales/locales";

export const GROUP_SEPARATOR = "|||";

export const iriToNode = (iri: string) => {
  return `<${iri}>`;
};

type LocalizedSubQueryOptions = {
  locale: string;
  fallbackToNonLocalized?: boolean;
  additionalFallbacks?: string[];
};

/**
 * The OPTIONAL lookups of `buildLocalizedSubQuery`, without the final BIND.
 *
 * GraphDB evaluates a group strictly in order and does not carry bindings
 * across a BIND, so OPTIONALs placed after a BIND can be evaluated as if their
 * subject were unbound (full scan of the predicate). When several localized
 * lookups share a group, emit all the optionals first and the binds last.
 */
export const buildLocalizedOptionals = (
  s: string,
  p: string,
  o: string,
  { locale, fallbackToNonLocalized }: LocalizedSubQueryOptions
) => {
  const locales = getQueryLocales(locale);

  return `${locales
    .map(
      (locale) =>
        `OPTIONAL { ?${s} ${p} ?${o}_${locale} . FILTER(LANG(?${o}_${locale}) = "${locale}") }`
    )
    .join("\n")}${
    fallbackToNonLocalized
      ? `\nOPTIONAL {
  ?${s} ${p} ?${o}_raw .
}`
      : ""
  }`;
};

/** The COALESCE BIND of `buildLocalizedSubQuery`. */
export const buildLocalizedBind = (
  o: string,
  { locale, fallbackToNonLocalized, additionalFallbacks }: LocalizedSubQueryOptions
) => {
  const locales = getQueryLocales(locale);

  return `BIND(COALESCE(${locales.map((locale) => `?${o}_${locale}`).join(", ")}${
    fallbackToNonLocalized ? `, ?${o}_raw` : ``
  }${
    additionalFallbacks
      ? ", " + additionalFallbacks.map((d) => `?${d}`).join(", ")
      : ""
  }) AS ?${o})`;
};

export const buildLocalizedSubQuery = (
  s: string,
  p: string,
  o: string,
  options: LocalizedSubQueryOptions
) => {
  return `${buildLocalizedOptionals(s, p, o, options)}
${buildLocalizedBind(o, options)}`;
};

export const getQueryLocales = (locale: string) => {
  return [locale, ...locales.filter((l) => l !== locale), ""];
};

export const makeVisualizeDatasetFilter = (options?: {
  includeDrafts?: boolean;
  cubeIriVar?: string;
}) => {
  const cubeIriVar = options?.cubeIriVar ?? "?iri";
  const includeDrafts = options?.includeDrafts ?? false;

  return `
    ${cubeIriVar} schema:workExample <https://ld.admin.ch/application/visualize> .
    ${
      includeDrafts
        ? ""
        : `${cubeIriVar} schema:creativeWorkStatus <https://ld.admin.ch/vocabulary/CreativeWorkStatus/Published> .`
    }
    ${cubeIriVar} cube:observationConstraint ?shape .
    FILTER NOT EXISTS { ${cubeIriVar} schema:expires ?expiryDate }`;
};
