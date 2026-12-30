import { describe, expect, it } from "vitest";

import { buildLocalizedSubQuery, makeVisualizeDatasetFilter } from "./query-utils";

describe("buildLocalizedSubQuery", () => {
  it("should build a subquery with the given locale", () => {
    const subQuery = buildLocalizedSubQuery("s", "p", "o", {
      locale: "it",
    });

    // it locale must be first!
    expect(subQuery).toMatchInlineSnapshot(`
      "OPTIONAL { ?s p ?o_it . FILTER(LANG(?o_it) = "it") }
      OPTIONAL { ?s p ?o_de . FILTER(LANG(?o_de) = "de") }
      OPTIONAL { ?s p ?o_fr . FILTER(LANG(?o_fr) = "fr") }
      OPTIONAL { ?s p ?o_en . FILTER(LANG(?o_en) = "en") }
      OPTIONAL { ?s p ?o_ . FILTER(LANG(?o_) = "") }
      BIND(COALESCE(?o_it, ?o_de, ?o_fr, ?o_en, ?o_) AS ?o)"
    `);
  });

  it("should build a subquery with the given locale, falling back to non-localized property", () => {
    const subQuery = buildLocalizedSubQuery("s", "p", "o", {
      locale: "en",
      fallbackToNonLocalized: true,
    });
    expect(subQuery).toMatchInlineSnapshot(`
      "OPTIONAL { ?s p ?o_en . FILTER(LANG(?o_en) = "en") }
      OPTIONAL { ?s p ?o_de . FILTER(LANG(?o_de) = "de") }
      OPTIONAL { ?s p ?o_fr . FILTER(LANG(?o_fr) = "fr") }
      OPTIONAL { ?s p ?o_it . FILTER(LANG(?o_it) = "it") }
      OPTIONAL { ?s p ?o_ . FILTER(LANG(?o_) = "") }
      OPTIONAL {
        ?s p ?o_raw .
      }
      BIND(COALESCE(?o_en, ?o_de, ?o_fr, ?o_it, ?o_, ?o_raw) AS ?o)"
    `);
  });
});

describe("makeVisualizeDatasetFilter", () => {
  it("only excludes cubes with an expiry in the past", () => {
    const filter = makeVisualizeDatasetFilter({ cubeIriVar: "?cube" });

    expect(filter.replace(/\s+/g, " ")).toContain(
      "FILTER NOT EXISTS { ?cube schema:expires ?expiryDate . " +
        "FILTER(<http://www.w3.org/2001/XMLSchema#dateTime>(?expiryDate) < NOW()) }"
    );
  });
});
