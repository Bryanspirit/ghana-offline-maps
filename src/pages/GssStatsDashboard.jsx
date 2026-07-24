import { useState, useEffect, useRef } from 'react';
import { fetchCatalog, fetchTableMetadata, queryTableData } from '../utils/gssService';
import { useMapboxGl } from '../contexts/GlobalMapContext';
import { buildOfflineStyle } from '../utils/offlineStyle';
import { regionalGeoCodes } from '../utils/key_geocodes';
import ghRegionsData from '../geoData/gh-regions.json';

const GssStatsDashboard = () => {
  const [currentPath, setCurrentPath] = useState('');
  const [catalogItems, setCatalogItems] = useState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [tableMetadata, setTableMetadata] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [queryResults, setQueryResults] = useState(null);
  const [selectionPayload, setSelectionPayload] = useState({});
  const [overlayStatus, setOverlayStatus] = useState('');

  // Map Refs
  const mapboxgl = useMapboxGl();
  const mapRef = useRef(null);
  const mapContainerRef = useRef(null);
  const markersRef = useRef([]);

  // Fetch catalog on path change
  useEffect(() => {
    const loadCatalog = async () => {
      setLoading(true);
      setError(null);
      setSelectedTable(null);
      setTableMetadata(null);
      setQueryResults(null);
      try {
        const data = await fetchCatalog(currentPath);
        setCatalogItems(Array.isArray(data) ? data : []);
      } catch (err) {
        setError('Failed to load statistical directory. Please ensure the Docker container/Vite proxy is active and you are connected to the internet.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    loadCatalog();
  }, [currentPath]);

  // Clean up markers
  const clearMarkers = () => {
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];
  };

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || !mapboxgl || mapRef.current) return;

    mapRef.current = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: buildOfflineStyle(),
      center: [-1.0800271, 8.0300284], // Ghana center
      zoom: 6.0,
      minZoom: 5.5,
    });

    mapRef.current.addControl(new mapboxgl.NavigationControl());

    mapRef.current.on('load', () => {
      // Add GH Regions GeoJSON source
      mapRef.current.addSource('gh-regions', {
        type: 'geojson',
        data: ghRegionsData
      });

      // Add regional fill layer
      mapRef.current.addLayer({
        id: 'gh-regions-fill',
        type: 'fill',
        source: 'gh-regions',
        paint: {
          'fill-color': '#1e293b',
          'fill-opacity': 0.65,
          'fill-outline-color': '#475569'
        }
      });
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [mapboxgl]);

  // Helper to match region names
  const matchRegionName = (label) => {
    return regionalGeoCodes.find(r => 
      r.regionName.toLowerCase().includes(label.toLowerCase()) ||
      label.toLowerCase().includes(r.regionName.toLowerCase().replace(' region', ''))
    );
  };

  // Update map markers and choropleth fill when queryResults change
  useEffect(() => {
    if (!mapRef.current || !queryResults || !mapboxgl) return;

    clearMarkers();

    const dimensions = queryResults.dimension;
    if (!dimensions) return;

    const regionKey = Object.keys(dimensions).find(key => key.toLowerCase() === 'region');
    if (!regionKey) return;

    const regionDim = dimensions[regionKey];
    const categoryLabels = regionDim.category?.label || {};
    const categoryIndex = regionDim.category?.index || {};
    
    const dimensionOrder = queryResults.id || [];
    const regionDimensionIdx = dimensionOrder.indexOf(regionKey);

    if (regionDimensionIdx === -1) return;

    const sizes = queryResults.size || [];
    const stride = sizes.slice(regionDimensionIdx + 1).reduce((a, b) => a * b, 1);

    // Calculate Min & Max for Choropleth scaling
    const parsedData = [];
    Object.keys(categoryLabels).forEach((key) => {
      const regionLabel = categoryLabels[key];
      const valIdx = categoryIndex[key] * stride;
      const val = queryResults.value?.[valIdx];
      if (val !== undefined && val !== null) {
        parsedData.push({ regionLabel, val });
      }
    });

    const values = parsedData.map(d => d.val);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const valRange = maxVal - minVal || 1;

    // Color Interpolation (Blue scale from slate-900 to bright cyan)
    const getColor = (value) => {
      const pct = (value - minVal) / valRange;
      if (pct < 0.2) return '#1e3a8a'; // Deep blue
      if (pct < 0.4) return '#2563eb'; // Medium blue
      if (pct < 0.6) return '#3b82f6'; // Bright blue
      if (pct < 0.8) return '#06b6d4'; // Cyan
      return '#22d3ee'; // Light cyan
    };

    // Update map layer choropleth fill
    if (mapRef.current.getLayer('gh-regions-fill')) {
      const matchExpression = ['match', ['get', 'name']];
      
      parsedData.forEach(({ regionLabel, val }) => {
        // Strip " Region" from match label
        const matchName = regionLabel.replace(' Region', '');
        matchExpression.push(matchName, getColor(val));
      });

      // Default fallback color
      matchExpression.push('#1e293b');

      mapRef.current.setPaintProperty('gh-regions-fill', 'fill-color', matchExpression);
    }

    // Place markers
    parsedData.forEach(({ regionLabel, val }) => {
      const matchedRegion = matchRegionName(regionLabel);

      if (matchedRegion) {
        const el = document.createElement('div');
        el.className = 'flex items-center justify-center bg-slate-900/90 text-cyan-400 font-extrabold text-xs border border-cyan-500/50 rounded-full shadow-xl cursor-pointer hover:scale-110 hover:border-cyan-400 transition-all';
        el.style.width = '38px';
        el.style.height = '38px';
        el.innerText = typeof val === 'number' ? (val >= 1000 ? `${(val/1000).toFixed(1)}k` : val) : 'N/A';

        const popup = new mapboxgl.Popup({ offset: 25 })
          .setHTML(`
            <div class="text-slate-950 p-2 font-sans">
              <h4 class="font-bold text-sm border-b pb-1 mb-1">${matchedRegion.regionName}</h4>
              <p class="text-[10px] text-slate-500">${queryResults.label || 'Indicator Value'}</p>
              <p class="font-bold text-blue-600 mt-1 text-base">${Number(val).toLocaleString()}</p>
            </div>
          `);

        const marker = new mapboxgl.Marker(el)
          .setLngLat([matchedRegion.longitude, matchedRegion.latitude])
          .setPopup(popup)
          .addTo(mapRef.current);

        markersRef.current.push(marker);
      }
    });

    if (markersRef.current.length > 0) {
      const firstLngLat = markersRef.current[0].getLngLat();
      mapRef.current.easeTo({
        center: firstLngLat,
        zoom: 6.3,
        duration: 1000
      });
    }
  }, [queryResults, mapboxgl]);

  const handleItemClick = async (item) => {
    const itemId = item.id || item.dbid;
    if (!itemId) return;

    if (item.type === 'l' || (itemId && itemId.endsWith('.px'))) {
      setLoading(true);
      setError(null);
      try {
        const fullTablePath = currentPath ? `${currentPath}/${itemId}` : itemId;
        setSelectedTable(fullTablePath);
        const meta = await fetchTableMetadata(fullTablePath);
        setTableMetadata(meta);

        // Prepopulate selection fields
        const initialSelections = {};
        if (meta.variables && Array.isArray(meta.variables)) {
          meta.variables.forEach((variable) => {
            const codes = variable.valueCodes || variable.values || [];
            initialSelections[variable.code] = codes[0] ? [codes[0]] : [];
          });
        }
        setSelectionPayload(initialSelections);
      } catch (err) {
        setError('Failed to fetch table metadata.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    } else {
      const nextPath = currentPath ? `${currentPath}/${itemId}` : itemId;
      setCurrentPath(nextPath);
    }
  };

  const handleSelectChange = (variableCode, selectedValues) => {
    setSelectionPayload((prev) => ({
      ...prev,
      [variableCode]: selectedValues,
    }));
  };

  const handleQuerySubmit = async () => {
    setLoading(true);
    setError(null);
    try {
      const formattedQuery = {
        query: Object.keys(selectionPayload).map((code) => ({
          code,
          selection: {
            filter: 'item',
            values: selectionPayload[code],
          },
        })),
        response: {
          format: 'json-stat2',
        },
      };

      const result = await queryTableData(selectedTable, formattedQuery);
      setQueryResults(result);
      setOverlayStatus('');
    } catch (err) {
      setError('Failed to retrieve table data. Verify the query parameters.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (!currentPath) return;
    const parts = currentPath.split('/');
    parts.pop();
    setCurrentPath(parts.join('/'));
  };

  const sendToOverlay = () => {
    if (!queryResults || !selectedTable) return;
    localStorage.setItem('overlayGssData', JSON.stringify({
      selectedTable,
      queryResults
    }));
    setOverlayStatus('Saved! Visit the "Advanced" map page to view the layered region choropleth overlay.');
    setTimeout(() => setOverlayStatus(''), 6000);
  };

  const downloadJSON = () => {
    if (!queryResults) return;
    const blob = new Blob([JSON.stringify(queryResults, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selectedTable.split('/').pop() || 'gss-data'}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const downloadCSV = () => {
    if (!queryResults || !queryResults.value) return;
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Index,Indicator,Value\n";
    queryResults.value.forEach((val, idx) => {
      const label = queryResults.label || 'Indicator Metric';
      csvContent += `${idx},"${label.replace(/"/g, '""')}",${val !== null ? val : 'N/A'}\n`;
    });
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.href = encodedUri;
    link.download = `${selectedTable.split('/').pop() || 'gss-data'}.csv`;
    link.click();
  };

  // Decode JSON-stat query list to generate beautiful chart datasets
  const getChartData = () => {
    if (!queryResults || !queryResults.value) return [];
    const dimensions = queryResults.dimension || {};
    const dimensionOrder = queryResults.id || [];
    const sizes = queryResults.size || [];

    return queryResults.value.map((val, idx) => {
      let tempIdx = idx;
      const labels = dimensionOrder.map((dimKey, dimIdx) => {
        const stride = sizes.slice(dimIdx + 1).reduce((a, b) => a * b, 1);
        const coord = Math.floor(tempIdx / stride);
        tempIdx %= stride;
        const dim = dimensions[dimKey];
        const categoryLabels = dim?.category?.label || {};
        const keys = Object.keys(categoryLabels);
        return categoryLabels[keys[coord]] || coord;
      });
      return {
        label: labels.join(' - '),
        value: val !== null ? Number(val) : 0
      };
    }).filter(d => d.value > 0);
  };

  const chartData = getChartData();
  const maxChartValue = Math.max(...chartData.map(d => d.value), 1);

  return (
    <div className="w-full h-full min-h-screen bg-slate-950 text-slate-100 flex flex-col p-6 overflow-y-auto">
      <div className="max-w-7xl mx-auto w-full">
        {/* Header */}
        <header className="mb-8">
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-blue-400">GHANA STATISTICAL SERVICE</span>
          <h1 className="text-3xl font-extrabold bg-gradient-to-r from-blue-400 via-indigo-400 to-cyan-400 bg-clip-text text-transparent mt-1">
            GSS StatsBank Explorer & Mapper
          </h1>
          <p className="text-slate-400 text-sm mt-2">
            Browse macro-indicators and render GSS regional data points interactively on the map style.
          </p>
        </header>

        {/* Breadcrumbs */}
        <div className="flex items-center gap-2 mb-6 bg-slate-900 border border-slate-800 rounded-xl p-3 text-sm">
          <button
            onClick={() => setCurrentPath('')}
            className="text-blue-400 hover:text-blue-300 transition-colors font-semibold"
          >
            StatsBank Root
          </button>
          {currentPath.split('/').filter(Boolean).map((part, idx, arr) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="text-slate-600">/</span>
              <button
                onClick={() => setCurrentPath(arr.slice(0, idx + 1).join('/'))}
                className="text-blue-400 hover:text-blue-300 transition-colors font-semibold"
              >
                {part}
              </button>
            </div>
          ))}
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-300 p-4 rounded-xl mb-6 text-sm">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Catalog Browser */}
          <div className="lg:col-span-4 bg-slate-900/60 border border-slate-800 rounded-2xl p-5 flex flex-col h-[700px]">
            <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
              <h2 className="font-bold text-slate-200">Catalog Directory</h2>
              {currentPath && (
                <button
                  onClick={handleBack}
                  className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1 rounded-lg transition-colors"
                >
                  ← Go Back
                </button>
              )}
            </div>

            {loading && !tableMetadata ? (
              <div className="flex-1 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-2 pr-2">
                {catalogItems.length === 0 ? (
                  <p className="text-slate-500 text-sm text-center mt-10">No datasets found in this category.</p>
                ) : (
                  catalogItems.map((item, idx) => {
                    const itemId = item.id || item.dbid || `idx-${idx}`;
                    return (
                      <button
                        key={itemId}
                        onClick={() => handleItemClick(item)}
                        className="w-full text-left p-3 rounded-xl border border-slate-800 hover:border-slate-700 bg-slate-900/40 hover:bg-slate-800/40 transition-all flex justify-between items-center group"
                      >
                        <div className="flex-1 pr-2">
                          <p className="text-sm font-semibold text-slate-300 group-hover:text-blue-400 transition-colors line-clamp-2">
                            {item.text}
                          </p>
                          <span className="text-xs text-slate-500 block mt-0.5">
                            ID: {itemId}
                          </span>
                        </div>
                        <span className="text-slate-600 group-hover:text-blue-500 transition-colors text-lg">
                          {item.type === 'l' || (item.id && item.id.endsWith('.px')) ? '📊' : '📁'}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Map Viewer & Controls */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Table Details & Query Builder */}
              {tableMetadata ? (
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between min-h-[300px]">
                  <div>
                    <h2 className="text-lg font-bold text-slate-100 mb-1 line-clamp-2">{tableMetadata.title || 'Table Query'}</h2>
                    <p className="text-[10px] text-slate-500 mb-4 font-mono break-all">Endpoint: {selectedTable}</p>

                    <h3 className="text-xs font-bold text-slate-400 mb-3 uppercase tracking-wider">Select Filters</h3>
                    <div className="space-y-3 overflow-y-auto max-h-[220px] pr-2">
                      {tableMetadata.variables?.map((variable) => (
                        <div key={variable.code} className="flex flex-col gap-1">
                          <label className="text-xs font-semibold text-slate-300 flex justify-between">
                            <span>{variable.text}</span>
                            <span className="text-[10px] text-slate-500 font-mono">({variable.code})</span>
                          </label>
                          <select
                            value={selectionPayload[variable.code]?.[0] || ''}
                            onChange={(e) => handleSelectChange(variable.code, [e.target.value])}
                            className="bg-slate-950 border border-slate-800 text-slate-300 p-2 rounded-xl text-xs focus:border-blue-500 outline-none w-full"
                          >
                            {(variable.valueCodes || variable.values || []).map((code, idx) => (
                              <option key={code} value={code}>
                                {variable.values ? variable.values[idx] : code}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={handleQuerySubmit}
                    disabled={loading}
                    className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold py-2.5 px-4 rounded-xl shadow-lg shadow-blue-500/10 transition-all hover:shadow-blue-500/20 disabled:opacity-50 mt-4 text-sm"
                  >
                    {loading ? 'Retrieving Data...' : 'Query StatsBank Table'}
                  </button>
                </div>
              ) : (
                <div className="bg-slate-900/40 border border-slate-800/80 border-dashed rounded-2xl p-6 text-center flex flex-col items-center justify-center min-h-[300px]">
                  <span className="text-3xl mb-2">📊</span>
                  <p className="text-slate-400 text-sm font-semibold">Select a table from the catalog directory to begin building your query.</p>
                </div>
              )}

              {/* Map Canvas */}
              <div className="relative bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden min-h-[300px] h-[350px] md:h-auto">
                <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />
                <div className="absolute top-3 left-3 bg-slate-950/80 border border-slate-800 px-3 py-1.5 rounded-lg text-[10px] text-slate-300 pointer-events-none font-bold">
                  🗺️ Regional Choropleth Map
                </div>
              </div>
            </div>

            {/* Results Viewer */}
            {queryResults && (
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-6">
                {/* Result header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-3 border-b border-slate-800">
                  <div>
                    <h3 className="text-lg font-bold text-slate-200">Query Results</h3>
                    <span className="text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-md mt-1 inline-block">
                      Active JSON-stat2
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={sendToOverlay}
                      className="bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-400 border border-cyan-500/30 text-xs font-semibold py-1.5 px-3 rounded-lg transition-all"
                    >
                      🔗 Overlay on Main Map
                    </button>
                    <button
                      onClick={downloadCSV}
                      className="bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-500/30 text-xs font-semibold py-1.5 px-3 rounded-lg transition-all"
                    >
                      📥 Download CSV
                    </button>
                    <button
                      onClick={downloadJSON}
                      className="bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-400 border border-indigo-500/30 text-xs font-semibold py-1.5 px-3 rounded-lg transition-all"
                    >
                      📥 Download JSON
                    </button>
                  </div>
                </div>

                {overlayStatus && (
                  <div className="bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 p-3 rounded-xl text-xs">
                    {overlayStatus}
                  </div>
                )}

                {/* SVG-based Bar Chart Overlay */}
                {chartData.length > 0 && (
                  <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-5">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Value Distribution Chart</h4>
                    <div className="space-y-3">
                      {chartData.map((d, idx) => {
                        const pct = (d.value / maxChartValue) * 100;
                        return (
                          <div key={idx} className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <span className="w-full sm:w-1/3 text-xs text-slate-400 truncate" title={d.label}>
                              {d.label}
                            </span>
                            <div className="flex-1 bg-slate-900 h-6 rounded-md overflow-hidden relative border border-slate-800/80">
                              <div 
                                className="bg-gradient-to-r from-blue-600 to-cyan-500 h-full rounded-md transition-all duration-500" 
                                style={{ width: `${pct}%` }}
                              />
                              <span className="absolute inset-y-0 right-3 flex items-center text-[10px] font-mono font-bold text-cyan-400">
                                {d.value.toLocaleString()}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Table Data */}
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 overflow-x-auto max-h-[250px]">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-semibold">
                        <th className="py-2 px-3">Variable / Category Location</th>
                        <th className="py-2 px-3 text-right">Value / Metric</th>
                      </tr>
                    </thead>
                    <tbody>
                      {queryResults.value?.map((val, idx) => {
                        const dimensions = queryResults.dimension || {};
                        const dimensionOrder = queryResults.id || [];
                        const sizes = queryResults.size || [];

                        let tempIdx = idx;
                        const labels = dimensionOrder.map((dimKey, dimIdx) => {
                          const stride = sizes.slice(dimIdx + 1).reduce((a, b) => a * b, 1);
                          const coord = Math.floor(tempIdx / stride);
                          tempIdx %= stride;
                          const dim = dimensions[dimKey];
                          const categoryLabels = dim?.category?.label || {};
                          const keys = Object.keys(categoryLabels);
                          return categoryLabels[keys[coord]] || coord;
                        });

                        return (
                          <tr key={idx} className="border-b border-slate-900 hover:bg-slate-900/20 transition-colors">
                            <td className="py-2 px-3 text-slate-300">
                              {labels.join(' - ') || queryResults.label || 'Indicator Metric'}
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-blue-400 font-bold">
                              {val !== null ? Number(val).toLocaleString() : 'N/A'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div>
                  <details className="cursor-pointer group">
                    <summary className="text-xs text-slate-500 group-hover:text-slate-400 transition-colors">
                      View Raw JSON Payload
                    </summary>
                    <pre className="mt-2 text-xs bg-slate-950 p-4 rounded-xl border border-slate-800 text-slate-400 max-h-[200px] overflow-y-auto">
                      {JSON.stringify(queryResults, null, 2)}
                    </pre>
                  </details>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default GssStatsDashboard;
