// Lending Planner: turns a shortlist of districts into a lending plan.
// Channel and entry-product suggestions are lending RULES (configurable), built
// on the model's district estimates — they are labelled as such in the UI.

/** Delivery channel by phone ownership: who can be reached, and how. */
export const channelFor = (d) => {
  if (d.phone_ownership_pct >= 85) return "Mobile money app & USSD";
  if (d.phone_ownership_pct >= 70) return "USSD + mobile money agents";
  return "Agent-assisted field officers";
};

/** First product to launch, from how banked the district's farmers already are. */
export const entryProductFor = (d) => {
  if (d.farmer_formal_account_pct < 35) return "Digital savings + crop payments";
  if (d.farmer_digital_info_pct >= 20) return "Input credit, then green asset pilot";
  return "Seasonal input credit";
};

export const summarizePlan = (rows) => {
  const farmers = rows.reduce((s, r) => s + (r.farmers || 0), 0);
  const weighted = (key) => (farmers ? rows.reduce((s, r) => s + (r[key] || 0) * (r.farmers || 0), 0) / farmers : null);
  return {
    districts: rows.length,
    farmers,
    reachableUnbanked: rows.reduce((s, r) => s + (r.reachable_unbanked_farmers || 0), 0),
    farmerFormalAccountPct: weighted("farmer_formal_account_pct"),
    phoneOwnershipPct: weighted("phone_ownership_pct"),
    regions: [...new Set(rows.map((r) => r.region))].sort(),
  };
};

const CSV_COLUMNS = [
  ["District", (r) => r.name],
  ["Region", (r) => r.region],
  ["Green opportunity (percentile)", (r) => r.opportunity_pct?.toFixed(0)],
  ["Farmers 15+", (r) => Math.round(r.farmers ?? 0)],
  ["Reachable unbanked farmers", (r) => Math.round(r.reachable_unbanked_farmers ?? 0)],
  ["Farmers with formal account (%)", (r) => r.farmer_formal_account_pct?.toFixed(1)],
  ["Adults with formal account (%)", (r) => r.formal_account_pct?.toFixed(1)],
  ["Phone ownership (%)", (r) => r.phone_ownership_pct?.toFixed(1)],
  ["Suggested channel", channelFor],
  ["Suggested entry product", entryProductFor],
];

const csvCell = (v) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const planToCsv = (rows) =>
  [CSV_COLUMNS.map(([h]) => h), ...rows.map((r) => CSV_COLUMNS.map(([, get]) => get(r)))]
    .map((line) => line.map(csvCell).join(","))
    .join("\n");

// ---- Farmer pipeline (assessments saved from the Credit Check) ----

export const PIPELINE_STEPS = [
  ["connect", "Get connected"],
  ["save", "Digital savings"],
  ["input_credit", "Seasonal input credit"],
  ["green_asset", "Green asset loan"],
];

export const summarizePipeline = (farmers) => ({
  total: farmers.length,
  byStep: Object.fromEntries(PIPELINE_STEPS.map(([id]) => [id, farmers.filter((f) => f.step === id).length])),
  greenTerms: farmers.filter((f) => f.greenTerms).length,
  cautions: farmers.filter((f) => f.foodOnCredit).length,
});

const n = (v) => Math.round(v).toLocaleString();

/** Plain-language plan summary for a credit committee, built only from the numbers on screen. */
export const planNarrative = (rows, farmers) => {
  if (rows.length === 0) return "";
  const s = summarizePlan(rows);
  const top = [...rows].sort((a, b) => b.reachable_unbanked_farmers - a.reachable_unbanked_farmers).slice(0, 3);
  const channels = Object.entries(
    rows.reduce((acc, r) => ({ ...acc, [channelFor(r)]: (acc[channelFor(r)] || 0) + 1 }), {})
  ).sort((a, b) => b[1] - a[1]);
  const parts = [
    `We propose entering ${s.districts} district${s.districts === 1 ? "" : "s"} across ${s.regions.join(", ")}, home to an estimated ${n(s.farmers)} farmers. Of these, ${n(s.reachableUnbanked)} own a phone but have no formal account: they are reachable through mobile channels but currently outside formal finance.`,
    `The largest opportunities are ${top.map((r) => `${r.name} (${n(r.reachable_unbanked_farmers)})`).join(", ")}.`,
    `Main delivery channel: ${channels[0][0]} (${channels[0][1]} of ${rows.length} districts).`,
  ];
  if (farmers.length > 0) {
    const p = summarizePipeline(farmers);
    const steps = PIPELINE_STEPS.filter(([id]) => p.byStep[id] > 0).map(([id, label]) => `${p.byStep[id]} for ${label.toLowerCase()}`);
    parts.push(
      `Field assessments so far: ${p.total} farmer${p.total === 1 ? "" : "s"}, with ${steps.join(", ")}. ${p.greenTerms} qualif${p.greenTerms === 1 ? "ies" : "y"} for green loan terms.${p.cautions ? ` ${p.cautions} ${p.cautions === 1 ? "shows" : "show"} cash-flow stress (buying food on credit) and should receive smaller first loans.` : ""}`
    );
  }
  parts.push("Farmer counts and access rates are model estimates (World Bank Findex 2025 applied to the GSS 2021 census).");
  return parts.join(" ");
};
