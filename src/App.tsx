import React, {useEffect, useMemo, useState} from 'react';
import createPlotlyComponent from 'react-plotly.js/factory';
import Plotly from 'plotly.js-dist-min';
import Papa from 'papaparse';
import {ungzip} from 'pako';
import './style.css';

const Plot = createPlotlyComponent(Plotly as any);

type Row = Record<string, string> & {
  tsne_1: string;
  tsne_2: string;
  __index: number;
};

const COLOR_VARIABLES = [
  {key: 'country_group', label: 'País de procedencia'},
  {key: 'nights_group', label: 'Número de noches'},
  {key: 'adr', label: 'ADR (€)'},
  {key: 'group_profile', label: 'Perfil de grupo'},
  {key: 'stay_context_group', label: 'Tipo de viaje / estancia'},
  {key: 'season', label: 'Estación'},
  {key: 'reserved_room_type', label: 'Tipo de habitación'},
  {key: 'market_segment', label: 'Segmento de mercado'},
  {key: 'deposit_type', label: 'Tipo de depósito'},
  {key: 'meal', label: 'Régimen de comidas'},
  {key: 'guests_group', label: 'Huéspedes por reserva'},
  {key: 'arrival_date_month', label: 'Mes'},
  {key: 'stay_type', label: 'Tipo de estancia'},
  {key: 'weekend_nights_group', label: 'Noches de fin de semana'},
  {key: 'weekday_nights_group', label: 'Noches entre semana'},
  {key: 'lead_time_group', label: 'Antelación de reserva'},
  {key: 'adr_group', label: 'Precio ADR por grupos'},
  {key: 'distribution_channel', label: 'Canal de distribución'},
  {key: 'customer_type', label: 'Tipo de cliente'},
  {key: 'repeated_guest_group', label: 'Cliente repetidor'},
  {key: 'special_requests_group', label: 'Solicitudes especiales'},
  {key: 'booking_changes_group', label: 'Cambios en la reserva'},
  {key: 'previous_cancellations_group', label: 'Cancelaciones anteriores'},
  {key: 'previous_bookings_group', label: 'Reservas anteriores'},
] as const;

const VARIABLE_LABELS = Object.fromEntries(
  COLOR_VARIABLES.map(({key, label}) => [key, label]),
);
const NUMERIC_VARIABLES = new Set(['adr']);
const CATEGORY_ORDER: Record<string, string[]> = {
  stay_context_group: ['Trabajo', 'Fin de semana', 'Entre semana', 'Mixta', 'Otros'],
  group_profile: ['Solo', 'Pareja', 'Familia', 'Grupo adultos', 'Otros'],
  season: ['Invierno', 'Primavera', 'Verano', 'Otoño'],
  arrival_date_month: [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ],
  stay_type: ['Solo fin de semana', 'Solo entre semana', 'Mixta', 'Sin noches'],
  guests_group: ['1', '2', '3', '4', '5', '>5'],
  nights_group: ['1', '2', '3', '4–6', '7', '8–14', '>14'],
  weekend_nights_group: ['0', '1', '2', '3', '>3'],
  weekday_nights_group: ['0', '1', '2', '3', '4–5', '6–7', '>7'],
  lead_time_group: ['0–7', '8–30', '31–90', '91–180', '181–365', '>365 días'],
  adr_group: ['≤50', '50–75', '75–100', '100–150', '150–200', '200–300', '>300'],
  repeated_guest_group: ['Nuevo cliente', 'Cliente repetidor'],
  special_requests_group: ['0', '1', '2', '3 o más'],
  booking_changes_group: ['0', '1', '2', '3 o más'],
  previous_cancellations_group: ['0', '1', '2', '3 o más'],
  previous_bookings_group: ['0', '1', '2', '3 o más'],
};
const PALETTES: Record<string, string[]> = {
  Set1: ['#e41a1c', '#377eb8', '#4daf4a', '#984ea3', '#ff7f00', '#ffff33', '#a65628', '#f781bf', '#999999'],
  Set2: ['#66c2a5', '#fc8d62', '#8da0cb', '#e78ac3', '#a6d854', '#ffd92f', '#e5c494', '#b3b3b3'],
  Set3: ['#8dd3c7', '#ffffb3', '#bebada', '#fb8072', '#80b1d3', '#fdb462', '#b3de69', '#fccde5', '#d9d9d9', '#bc80bd', '#ccebc5', '#ffed6f'],
  Paired: ['#a6cee3', '#1f78b4', '#b2df8a', '#33a02c', '#fb9a99', '#e31a1c', '#fdbf6f', '#ff7f00', '#cab2d6', '#6a3d9a', '#ffff99', '#b15928'],
  Pastel1: ['#fbb4ae', '#b3cde3', '#ccebc5', '#decbe4', '#fed9a6', '#ffffcc', '#e5d8bd', '#fddaec', '#f2f2f2'],
  Dark2: ['#1b9e77', '#d95f02', '#7570b3', '#e7298a', '#66a61e', '#e6ab02', '#a6761d', '#666666'],
  Tableau10: ['#4e79a7', '#f28e2b', '#e15759', '#76b7b2', '#59a14f', '#edc949', '#af7aa1', '#ff9da7', '#9c755f', '#bab0ab'],
  'Okabe-Ito': ['#e69f00', '#56b4e9', '#009e73', '#f0e442', '#0072b2', '#d55e00', '#cc79a7', '#000000'],
  Viridis: ['#440154', '#482878', '#3e4989', '#31688e', '#26828e', '#1f9e89', '#35b779', '#6ece58', '#b5de2b', '#fde725'],
  Plasma: ['#0d0887', '#46039f', '#7201a8', '#9c179e', '#bd3786', '#d8576b', '#ed7953', '#fb9f3a', '#fdca26', '#f0f921'],
  Inferno: ['#000004', '#1b0c41', '#4a0c6b', '#781c6d', '#a52c60', '#cf4446', '#ed6925', '#fb9b06', '#f7d13d', '#fcffa4'],
  Cividis: ['#00204c', '#123570', '#3b496c', '#575d6d', '#707173', '#8a8678', '#a59c74', '#c3b369', '#e1cc55', '#fee838'],
  Turbo: ['#30123b', '#4145ab', '#4675ed', '#39a2fc', '#1bcfd4', '#24eca6', '#61fc6c', '#a4fc3c', '#d1e834', '#f9ba38', '#f57c22', '#d93806'],
};
const NUMERIC_COLOR_SCALES: Record<string, string> = {
  Set1: 'Viridis',
  Set2: 'Viridis',
  Set3: 'Viridis',
  Paired: 'Cividis',
  Pastel1: 'Viridis',
  Dark2: 'Plasma',
  Tableau10: 'Cividis',
  'Okabe-Ito': 'Turbo',
  Viridis: 'Viridis',
  Plasma: 'Plasma',
  Inferno: 'Inferno',
  Cividis: 'Cividis',
  Turbo: 'Turbo',
};

function HotelIcon({kind}: {kind: 'city' | 'resort'}) {
  const commonProps = {
    'aria-hidden': true,
    fill: 'none',
    stroke: 'currentColor',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    strokeWidth: 1.4,
    viewBox: '0 0 20 20',
  };

  if (kind === 'city') {
    return (
      <svg {...commonProps}>
        <path d="M6 17V3.5h8V17M3.5 17h13"/>
        <path d="M8.2 6h.01M11.8 6h.01M8.2 9h.01M11.8 9h.01M8.2 12h.01M11.8 12h.01"/>
        <path d="M9 17v-2h2v2"/>
      </svg>
    );
  }

  return (
    <svg {...commonProps}>
      <path d="M3 17h14M5 17v-5h10v5M4 12l6-4 6 4"/>
      <path d="M7.5 14.5h1M11.5 14.5h1"/>
      <circle cx="15.5" cy="5.5" r="1.5"/>
      <path d="M15.5 2.8v-.7M15.5 8.9v-.7M12.8 5.5h-.7M18.9 5.5h-.7"/>
    </svg>
  );
}

function HotelHeading({kind, title}: {kind: 'city' | 'resort'; title: string}) {
  return (
    <div className="plot-heading" role="heading" aria-level={2}>
      <HotelIcon kind={kind}/>
      <span>{title}</span>
    </div>
  );
}

const fmt = (value: unknown) =>
  value === undefined || value === null || value === ''
    ? '—'
    : Number.isFinite(Number(value))
      ? Number(value).toLocaleString('es-ES', {maximumFractionDigits: 2})
      : String(value);

function App() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'all' | 'split'>('all');
  const [colorBy, setColorBy] = useState('group_profile');
  const [palette, setPalette] = useState('Set1');
  const [pointSize, setPointSize] = useState(4);
  const [opacity, setOpacity] = useState(0.4);
  const [showLegend, setShowLegend] = useState(true);
  const [searchCategory, setSearchCategory] = useState('');
  const [detail, setDetail] = useState<Row | null>(null);
  const [hiddenCats, setHiddenCats] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const response = await fetch(
          `${import.meta.env.BASE_URL}data/hotel_bookings_tsne.csv.gz`,
        );
        if (!response.ok) {
          throw new Error(
            'No se encuentra public/data/hotel_bookings_tsne.csv.gz. Ejecuta primero el script de preparación.',
          );
        }
        const bytes = new Uint8Array(await response.arrayBuffer());
        const isGzip = bytes[0] === 0x1f && bytes[1] === 0x8b;
        const csv = new TextDecoder().decode(isGzip ? ungzip(bytes) : bytes);
        const parsed = Papa.parse<Row>(csv, {
          header: true,
          skipEmptyLines: true,
          dynamicTyping: false,
        });
        if (parsed.errors.length) console.warn(parsed.errors.slice(0, 3));
        parsed.data.forEach((row, index) => {
          row.__index = index;
        });
        setRows(parsed.data);
      } catch (caught) {
        const message = caught instanceof Error ? caught.message : String(caught);
        setError(message || 'Error cargando los datos');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const isNumeric = NUMERIC_VARIABLES.has(colorBy);
  const colorNotes: Record<string, string> = {
    country_group: 'Top 8 países de procedencia; el resto se agrupa como Otros.',
    group_profile: 'Otros se mantiene en la leyenda aunque no haya reservas de ese perfil.',
    stay_context_group: 'Trabajo = segmentos Corporate/Aviation; las demás reservas se agrupan por noches. Otros se mantiene en la leyenda aunque no haya casos.',
    guests_group: 'El dataset indica huéspedes por reserva, no cuántas habitaciones incluye.',
  };
  const colorNote = colorNotes[colorBy] ?? '';
  const orderedCategories = (field: string, source: Row[]) => {
    const counts = new Map<string, number>();
    source.forEach((row) => {
      const value = String(row[field] ?? 'Missing');
      counts.set(value, (counts.get(value) ?? 0) + 1);
    });
    const present = [...counts.keys()];
    const preferred = CATEGORY_ORDER[field] ?? [];
    const showEmptyOther = field === 'group_profile' || field === 'stay_context_group';
    const fixed = preferred.filter(
      (value) => counts.has(value) || (showEmptyOther && value === 'Otros'),
    );
    const remaining = present
      .filter((value) => !preferred.includes(value))
      .sort((a, b) => (counts.get(b)! - counts.get(a)!) || a.localeCompare(b));
    if (field === 'country_group') {
      const othersIndex = remaining.indexOf('Otros');
      if (othersIndex !== -1) remaining.push(...remaining.splice(othersIndex, 1));
    }
    return [...fixed, ...remaining];
  };
  const categories = useMemo(
    () => orderedCategories(colorBy, rows),
    [colorBy, rows],
  );
  const visibleRows = useMemo(
    () => rows.filter((row) => !hiddenCats.includes(String(row[colorBy] ?? 'Missing'))),
    [rows, hiddenCats, colorBy],
  );
  const splitRows = (hotel: string) => visibleRows.filter((row) => row.hotel === hotel);

  const makeTraces = (
    data: Row[],
    field: string,
    numeric: boolean,
    categorySource: Row[] = data,
  ) => {
    if (numeric) {
      const values = data.map((row) => Number(row[field]));
      const scaleValues = categorySource
        .map((row) => Number(row[field]))
        .filter(Number.isFinite);
      const cmin = scaleValues.reduce((minimum, value) => Math.min(minimum, value), Infinity);
      const cmax = scaleValues.reduce((maximum, value) => Math.max(maximum, value), -Infinity);
      return [{
        type: 'scattergl',
        mode: 'markers',
        x: data.map((row) => Number(row.tsne_1)),
        y: data.map((row) => Number(row.tsne_2)),
        customdata: data.map((row) => [
          row.__index, row.hotel, row.country, row[field], row.lead_time,
        ]),
        marker: {
          size: pointSize,
          opacity,
          color: values,
          cmin,
          cmax,
          colorscale: NUMERIC_COLOR_SCALES[palette] ?? 'Viridis',
          showscale: true,
          colorbar: {title: 'ADR (€)', thickness: 10, len: 0.7},
        },
        hovertemplate:
          '<b>%{customdata[1]}</b><br>País: %{customdata[2]}' +
          '<br>Antelación: %{customdata[4]}<br>ADR: €%{customdata[3]}<extra></extra>',
      }];
    }

    const categoriesForTrace = orderedCategories(field, categorySource);
    const colors = PALETTES[palette] ?? PALETTES.Viridis;
    return categoriesForTrace.map((category, index) => {
      const subset = data.filter(
        (row) => String(row[field] ?? 'Missing') === category,
      );
      return {
        type: 'scattergl',
        mode: 'markers',
        name: category,
        x: subset.map((row) => Number(row.tsne_1)),
        y: subset.map((row) => Number(row.tsne_2)),
        customdata: subset.map((row) => [
          row.__index, row.hotel, row.country, row.adr, row.lead_time, row[field],
        ]),
        marker: {
          size: pointSize,
          opacity,
          color: colors[index % colors.length],
        },
        hovertemplate:
          `<b>${category}</b><br>Hotel: %{customdata[1]}` +
          '<br>País: %{customdata[2]}<br>ADR: %{customdata[3]}' +
          '<br>Antelación: %{customdata[4]}<extra></extra>',
      };
    }).filter((trace) =>
      trace.x.length > 0
      || (field === 'group_profile' && trace.name === 'Otros')
      || (field === 'stay_context_group' && trace.name === 'Otros'),
    );
  };

  const layout = (title: string | null = null) => ({
    title: title ? {text: title, font: {size: 13, color: '#344054'}} : undefined,
    paper_bgcolor: '#fff',
    plot_bgcolor: '#fff',
    margin: {l: 35, r: 10, t: 32, b: 35},
    font: {family: 'Inter,system-ui,sans-serif', size: 10, color: '#667085'},
    showlegend: showLegend,
    legend: {orientation: 'h' as const, y: -0.18, x: 0, font: {size: 9}},
    xaxis: {
      title: 't-SNE 1',
      zeroline: false,
      showgrid: true,
      gridcolor: '#eef0f2',
      constrain: 'domain',
      constraintoward: 'center',
    },
    yaxis: {
      title: 't-SNE 2',
      zeroline: false,
      showgrid: true,
      gridcolor: '#eef0f2',
      scaleanchor: 'x',
      scaleratio: 1,
    },
    dragmode: 'pan' as const,
    uirevision: 'hotel-tsne',
    hoverlabel: {bgcolor: '#101828', font: {color: '#fff'}},
  });

  const onClick = (event: any) => {
    const index = event?.points?.[0]?.customdata?.[0];
    if (index !== undefined) setDetail(rows[Number(index)] ?? null);
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"/>
        <b>Cargando reservas de hotel</b>
        <span>Leyendo las coordenadas precomputadas…</span>
      </div>
    );
  }
  if (error) {
    return (
      <main className="setup">
        <div className="eyebrow">RESERVAS DE HOTEL / DATOS</div>
        <h1>Explorador t-SNE</h1>
        <p>{error}</p>
        <p className="muted">
          Genera los datos con <code>py scripts\prepare_data.py hotel_bookings.csv</code>.
        </p>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <div className="eyebrow">ANÁLISIS VISUAL / HOTELERÍA</div>
          <h1>RESERVAS DE HOTEL <span>·</span> EXPLORADOR t-SNE</h1>
        </div>
      </header>
      <div className="workspace">
        <aside className="sidebar">
          <section>
            <div className="section-label">VISTA</div>
            <div className="segmented">
              <button
                className={mode === 'split' ? 'active' : ''}
                onClick={() => setMode('split')}
              >
                City vs Resort
              </button>
              <button
                className={mode === 'all' ? 'active' : ''}
                onClick={() => setMode('all')}
              >
                Hoteles juntos
              </button>
            </div>
          </section>
          <section>
            <div className="section-label">COLOREAR PUNTOS POR</div>
            <select
              value={colorBy}
              onChange={(event) => {
                setColorBy(event.target.value);
                setHiddenCats([]);
              }}
            >
              {COLOR_VARIABLES.map(({key, label}) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
            {colorNote && <p className="color-note">{colorNote}</p>}
            {!isNumeric && (
              <>
                <div className="legend-tools">
                  <span>{categories.length} categorías</span>
                  <button onClick={() => setHiddenCats([])}>Mostrar todas</button>
                </div>
                <input
                  placeholder="Buscar categoría…"
                  value={searchCategory}
                  onChange={(event) => setSearchCategory(event.target.value)}
                />
                <div className="category-list">
                  {categories
                    .filter((category) => category.toLowerCase().includes(searchCategory.toLowerCase()))
                    .map((category, index) => {
                      const colors = PALETTES[palette] ?? PALETTES.Viridis;
                      return (
                        <label key={category}>
                          <input
                            type="checkbox"
                            checked={!hiddenCats.includes(category)}
                            onChange={() => setHiddenCats((previous) =>
                              previous.includes(category)
                                ? previous.filter((item) => item !== category)
                                : [...previous, category])}
                          />
                          <span
                            className="swatch"
                            style={{
                              background: colors[index % colors.length],
                            }}
                          />
                          <span title={category}>{category}</span>
                        </label>
                      );
                    })}
                </div>
              </>
            )}
          </section>
          <section>
            <div className="section-label">APARIENCIA</div>
            <label className="range-label">
              Tamaño del punto <b>{pointSize}px</b>
            </label>
            <input
              type="range"
              min="1"
              max="8"
              value={pointSize}
              onChange={(event) => setPointSize(Number(event.target.value))}
            />
            <label className="range-label">
              Opacidad <b>{Math.round(opacity * 100)}%</b>
            </label>
            <input
              type="range"
              min=".15"
              max="1"
              step=".05"
              value={opacity}
              onChange={(event) => setOpacity(Number(event.target.value))}
            />
            <div className="palette-heading">Paleta de colores</div>
            <div className="palette-grid">
              {Object.entries(PALETTES).map(([name, colors]) => (
                <button
                  type="button"
                  key={name}
                  className={`palette-option${palette === name ? ' active' : ''}`}
                  aria-pressed={palette === name}
                  onClick={() => setPalette(name)}
                >
                  <span>{name}</span>
                  <span className="palette-preview" aria-hidden="true">
                    {colors.slice(0, 7).map((color, index) => (
                      <i key={`${name}-${index}`} style={{backgroundColor: color}}/>
                    ))}
                  </span>
                </button>
              ))}
            </div>
            <label className="check">
              <input
                type="checkbox"
                checked={showLegend}
                onChange={(event) => setShowLegend(event.target.checked)}
              />
              Mostrar leyenda
            </label>
          </section>
        </aside>
        <main className="main-area">
          <div className={mode === 'split' ? 'plots split' : 'plots all'}>
            {mode === 'split' ? (
              <>
                <div className="plot-card">
                  <HotelHeading kind="city" title="CITY HOTEL"/>
                  <Plot
                    key={mode}
                    data={makeTraces(splitRows('City Hotel'), colorBy, isNumeric, rows) as any}
                    layout={layout() as any}
                    config={{responsive: true, displaylogo: false, scrollZoom: true}}
                    style={{width: '100%', height: '100%'}}
                    useResizeHandler
                    onClick={onClick}
                  />
                </div>
                <div className="plot-card">
                  <HotelHeading kind="resort" title="RESORT HOTEL"/>
                  <Plot
                    key={mode}
                    data={makeTraces(splitRows('Resort Hotel'), colorBy, isNumeric, rows) as any}
                    layout={layout() as any}
                    config={{responsive: true, displaylogo: false, scrollZoom: true}}
                    style={{width: '100%', height: '100%'}}
                    useResizeHandler
                    onClick={onClick}
                  />
                </div>
              </>
            ) : (
              <div className="plot-card">
                <Plot
                  key={mode}
                  data={makeTraces(visibleRows, colorBy, isNumeric, rows) as any}
                  layout={layout('TODOS LOS HOTELES') as any}
                  config={{
                    responsive: true,
                    displaylogo: false,
                    scrollZoom: true,
                    modeBarButtonsToRemove: ['toImage', 'sendDataToCloud'],
                  } as any}
                  style={{width: '100%', height: '100%'}}
                  useResizeHandler
                  onClick={onClick}
                />
              </div>
            )}
          </div>
        </main>
        {detail && (
          <aside className="detail">
            <div className="detail-head">
              <div>
                <div className="section-label">RESERVA</div>
                <h3>Detalles</h3>
              </div>
              <button onClick={() => setDetail(null)}>×</button>
            </div>
            {Object.entries(detail)
              .filter(([key]) => key !== 'tsne_1' && key !== 'tsne_2' && key !== '__index')
              .map(([key, value]) => (
                <div className="detail-line" key={key}>
                  <span>{VARIABLE_LABELS[key] ?? key.replaceAll('_', ' ')}</span>
                  <b>{fmt(value)}</b>
                </div>
              ))}
            <div className="detail-line">
              <span>t-SNE 1 / 2</span>
              <b>{fmt(detail.tsne_1)} / {fmt(detail.tsne_2)}</b>
            </div>
          </aside>
        )}
      </div>
      <footer className="source-footer">
        <span>
          Datos:{' '}
          <a
            href="https://doi.org/10.1016/j.dib.2018.11.126"
            target="_blank"
            rel="noreferrer"
          >
            Hotel Booking Demand, Antonio, Almeida y Nunes (2019)
          </a>
        </span>
        <span>Autora: Aitana Tomás San Martín</span>
      </footer>
    </div>
  );
}

export default App;
