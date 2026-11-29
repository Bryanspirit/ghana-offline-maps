import axios from 'axios';

// Base URL configured to route through the Vite dev proxy
// Dev/Docker proxy through /api/gss; a static build (no proxy available on
// GitHub Pages) calls StatsBank directly. It sends Access-Control-Allow-Origin: *.
const GSS_BASE_URL = import.meta.env.VITE_STATIC_DATA === 'true'
  ? 'https://statsbank.statsghana.gov.gh/api/v1/en'
  : '/api/gss';

/**
 * Fetch catalog directory structure or details of a specific database directory.
 * @param {string} path - Optional sub-path (e.g., 'PHC 2021')
 * @returns {Promise<Array>} List of databases/tables/folders
 */
export const fetchCatalog = async (path = '') => {
  try {
    const url = path ? `${GSS_BASE_URL}/${encodeURIComponent(path)}` : GSS_BASE_URL;
    const response = await axios.get(url);
    return response.data;
  } catch (error) {
    console.error('Error fetching GSS Catalog:', error);
    throw error;
  }
};

/**
 * Fetch metadata structure for a specific table (variables, selection codes, etc.).
 * @param {string} tablePath - Complete relative path to the table (e.g., 'PHC 2021/T1')
 * @returns {Promise<Object>} Table metadata
 */
export const fetchTableMetadata = async (tablePath) => {
  try {
    const response = await axios.get(`${GSS_BASE_URL}/${tablePath}`);
    return response.data;
  } catch (error) {
    console.error(`Error fetching metadata for table ${tablePath}:`, error);
    throw error;
  }
};

/**
 * Retrieve statistical data for a table using a query selection payload.
 * @param {string} tablePath - Path to the table
 * @param {Object} queryPayload - The filter selection object following PX-Web API format
 * @returns {Promise<Object>} The statistical dataset results (commonly in JSON-stat or PX format)
 */
export const queryTableData = async (tablePath, queryPayload) => {
  try {
    const response = await axios.post(`${GSS_BASE_URL}/${tablePath}`, queryPayload, {
      headers: {
        'Content-Type': 'application/json',
      },
    });
    return response.data;
  } catch (error) {
    console.error(`Error querying data for table ${tablePath}:`, error);
    throw error;
  }
};
