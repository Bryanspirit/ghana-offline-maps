import { existsSync } from "fs";
import { join } from "path";
import { describe, expect, it } from "vitest";
import DistrictsData from "../geoData/District_272.json";
import { slug, staticPathFor } from "./api";

const PUBLIC = join(__dirname, "..", "..", "public");

describe("static API paths", () => {
  it("maps live API paths onto static files", () => {
    expect(staticPathFor("/api/districts/summary?model=finance_access_v1")).toBe("/static-api/districts/summary/finance-access-v1.json");
    expect(staticPathFor("/api/districts/indicator?code=population_total&year=2021")).toBe(
      "/static-api/districts/indicator/population-total-2021.json"
    );
    expect(staticPathFor("/api/districts/insights?name=AMA-Ablekuma%20South&region=Greater%20Accra")).toBe(
      "/static-api/districts/insights/greater-accra--ama-ablekuma-south.json"
    );
    expect(staticPathFor("/api/admin/ingest")).toBeNull();
  });

  it("slugs are stable and file-name safe", () => {
    expect(slug("Sefwi Akontombra")).toBe("sefwi-akontombra");
    expect(slug("Effia Kwesimintsim Municipal (STMA)")).toBe("effia-kwesimintsim-municipal-stma");
  });

  // Only meaningful once `npm run export:static` has been run.
  it.runIf(existsSync(join(PUBLIC, "static-api")))("has an exported insights file for every map district", () => {
    const missing = DistrictsData.features
      .map((f) => staticPathFor(`/api/districts/insights?name=${encodeURIComponent(f.properties.District)}&region=${encodeURIComponent(f.properties.Region)}`))
      .filter((p) => !existsSync(join(PUBLIC, p)));
    expect(missing).toEqual([]);
  });
});
