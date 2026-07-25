const GSS_BASE_URL = 'https://statsbank.statsghana.gov.gh/api/v1/en';

export const fetchTableMetadata = async (tablePath) => {
  const res = await fetch(`${GSS_BASE_URL}/${tablePath}`);
  if (!res.ok) throw new Error(`GSS metadata fetch failed (${res.status}) for ${tablePath}`);
  return res.json();
};

export const queryTable = async (tablePath, query) => {
  const res = await fetch(`${GSS_BASE_URL}/${tablePath}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, response: { format: 'json-stat2' } }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`GSS query failed (${res.status}) for ${tablePath}: ${text.slice(0, 300)}`);
  }
  return res.json();
};

/**
 * json-stat2 responses encode an N-dimensional cube as a flat value array.
 * This pulls out {label -> value} for a single target dimension, assuming
 * every other dimension was pinned to exactly one category in the query.
 */
export const extractDimensionValues = (jsonStatResult, dimensionCode) => {
  const dims = jsonStatResult.dimension || {};
  const dimOrder = jsonStatResult.id || [];
  const sizes = jsonStatResult.size || [];
  const dimIdx = dimOrder.indexOf(dimensionCode);
  if (dimIdx === -1) throw new Error(`Dimension ${dimensionCode} not present in result`);

  const dim = dims[dimensionCode];
  const categoryLabels = dim.category?.label || {};
  const categoryIndex = dim.category?.index || {};
  const stride = sizes.slice(dimIdx + 1).reduce((a, b) => a * b, 1);

  const out = {};
  Object.keys(categoryLabels).forEach((key) => {
    const label = categoryLabels[key];
    const idx = categoryIndex[key] * stride;
    const val = jsonStatResult.value?.[idx];
    if (val !== undefined && val !== null) out[label.trim()] = val;
  });
  return out;
};
