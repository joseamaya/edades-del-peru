/**
 * The campaign map behind each mission briefing: where the mission happens, the places that frame it
 * and the routes the chronicles or the documented campaigns record. Coordinates are WGS84 degrees
 * (south and west negative), rounded to what a parchment map can show.
 *
 * A route is drawn only when the movement is documented (a chronicle tradition counts for the legend
 * and Inca missions, and is labelled as such by the mission itself); otherwise the place carries only
 * its marker. Sides follow the briefing: `player` is the side the player commands.
 */
export type BriefingSide = 'player' | 'enemy' | 'neutral';

export interface BriefingPlace {
  readonly label: string;
  readonly lat: number;
  readonly lon: number;
  readonly side?: BriefingSide;
  /** Set the label on the left of the banner, where a neighbour sits to the right. */
  readonly labelLeft?: boolean;
}

export interface BriefingRoute {
  readonly side: Exclude<BriefingSide, 'neutral'>;
  /** Ordered stops, first to last; the arrow points at the last one. */
  readonly points: readonly (readonly [lat: number, lon: number])[];
  /** A sea leg: drawn dashed, as a fleet's course rather than a march. */
  readonly sea?: boolean;
}

export interface BriefingMap {
  /** The mission's own site: the map zooms to it and marks it with a crest. */
  readonly site: BriefingPlace;
  readonly places?: readonly BriefingPlace[];
  readonly routes?: readonly BriefingRoute[];
  /**
   * The closest zoom, as the degrees of latitude the screen height covers (default 3.5). The map frames
   * every place and route of the mission; this only stops a lone site from zooming in too far.
   */
  readonly minSpan?: number;
}

const CUSCO = { lat: -13.52, lon: -71.98 } as const;

export const BRIEFING_MAPS: Record<string, BriefingMap> = {
  m1_caral: {
    site: { label: 'Caral', lat: -10.89, lon: -77.52, side: 'player' },
    places: [{ label: 'Áspero', lat: -10.81, lon: -77.74, side: 'player' }],
    // The mission's own arc: from the fishing village at the shore up the Supe valley.
    routes: [
      {
        side: 'player',
        points: [
          [-10.81, -77.74],
          [-10.86, -77.63],
          [-10.89, -77.52],
        ],
      },
    ],
  },
  m2_chavin: {
    site: { label: 'Chavín de Huántar', lat: -9.59, lon: -77.18, side: 'player' },
  },
  m3_moche_recuay: {
    site: { label: 'Huacas de Moche', lat: -8.13, lon: -78.99, side: 'player' },
    places: [
      // The attested contact zone is the southern Moche frontier (Santa, Nepeña), not the huacas.
      { label: 'Pañamarca (Nepeña)', lat: -9.21, lon: -78.37, side: 'player' },
      { label: 'Recuay', lat: -9.72, lon: -77.45, side: 'enemy' },
    ],
  },
  m4_wari: {
    site: { label: 'Wari', lat: -13.06, lon: -74.2, side: 'player' },
    places: [
      { label: 'Pikillacta', lat: -13.61, lon: -71.72, side: 'player' },
      // Cerro Baúl (Moquegua): the one well-documented Wari–Tiwanaku frontier (Williams 2001).
      { label: 'Cerro Baúl', lat: -17.11, lon: -70.85, side: 'player' },
      { label: 'Tiahuanaco', lat: -16.55, lon: -68.67, side: 'enemy' },
    ],
  },
  m5_yahuar_pampa: {
    site: { label: 'Cusco', ...CUSCO, side: 'player' },
    places: [{ label: 'Andahuaylas', lat: -13.66, lon: -73.39, side: 'enemy' }],
    // The Chanca march on the Cusco (Betanzos, Sarmiento): a tradition, as the mission says.
    routes: [
      {
        side: 'enemy',
        points: [
          [-13.66, -73.39],
          [-13.63, -72.88],
          [-13.55, -72.4],
          [-13.52, -72.05],
        ],
      },
    ],
  },
  m6_chimu_inca: {
    site: { label: 'Chan Chan', lat: -8.11, lon: -79.07, side: 'enemy' },
    places: [
      { label: 'Paramonga', lat: -10.67, lon: -77.83, side: 'player' },
      { label: 'Huarmey', lat: -10.07, lon: -78.15 },
      { label: 'Santa', lat: -8.98, lon: -78.6 },
    ],
    // Túpac Yupanqui's advance by Paramonga and the Santa valley: Garcilaso's version, the one the mission follows
    // (Cieza brings him down the coast from Túmbez; Sarmiento has Cápac Yupanqui strike first at Cajamarca).
    routes: [
      {
        side: 'player',
        points: [
          [-10.67, -77.83],
          [-9.9, -78.2],
          [-8.98, -78.55],
          [-8.5, -78.85],
          [-8.16, -79.03],
        ],
      },
    ],
  },
  m6b_guerra_civil: {
    site: { label: 'Huanacu-pampa', lat: -13.7, lon: -72.28, side: 'player' },
    places: [
      { label: 'Quito', lat: -0.22, lon: -78.51, side: 'player' },
      { label: 'Cajamarca', lat: -7.16, lon: -78.51, side: 'player' },
      { label: 'Cusco', ...CUSCO, side: 'enemy' },
      // Sarmiento (ch. LXIV): the generals left the main road at Curahuasi to avoid the Apurímac bridge and came
      // down the Cotabamba road; the battle was at Huanacu-pampa and the ambush in a ravine beside it.
      { label: 'Curahuasi', lat: -13.54, lon: -72.69, side: 'neutral', labelLeft: true },
    ],
    // Atahualpa's generals march south from Quito by Cajamarca and Jauja to Curahuasi, then by Cotabamba.
    routes: [
      {
        side: 'player',
        points: [
          [-0.22, -78.51],
          [-2.9, -79.0],
          [-7.16, -78.51],
          [-9.5, -77.2],
          [-11.77, -75.5],
          [-13.0, -73.6],
          [-13.54, -72.69],
          [-13.7, -72.28],
        ],
      },
    ],
  },
  m7_tupac_amaru: {
    site: { label: 'Tungasuca', lat: -14.17, lon: -71.48, side: 'player' },
    places: [
      { label: 'Pilpinto', lat: -13.95, lon: -71.77, side: 'player' },
      { label: 'Langui', lat: -14.43, lon: -71.27, side: 'neutral' },
      { label: 'Sangarará', lat: -13.95, lon: -71.6, side: 'player' },
      { label: 'Cusco', ...CUSCO, side: 'enemy' },
    ],
    // November 1780: Sangarará; January 1781: the march on the Cusco.
    routes: [
      {
        side: 'player',
        points: [
          [-14.14, -71.41],
          [-13.97, -71.58],
        ],
      },
      {
        side: 'player',
        points: [
          [-14.1, -71.45],
          [-13.85, -71.75],
          [-13.57, -71.95],
        ],
      },
      // April 1781: Del Valle's army comes up the Vilcanota on Combapata.
      {
        side: 'enemy',
        points: [
          [-13.52, -71.95],
          [-13.75, -71.6],
          [-14.08, -71.44],
        ],
      },
    ],
  },
  m8_independencia: {
    site: { label: 'Ayacucho', lat: -13.05, lon: -74.14, side: 'player' },
    places: [
      { label: 'Junín', lat: -11.08, lon: -76.07, side: 'player' },
      { label: 'Cusco', ...CUSCO, side: 'enemy' },
    ],
    // Bolívar's army from Junín (6 August 1824) south to Ayacucho; La Serna's from the Cusco.
    routes: [
      {
        side: 'player',
        points: [
          [-11.08, -76.07],
          [-11.8, -75.45],
          [-12.5, -74.95],
          [-13.0, -74.25],
        ],
      },
      {
        side: 'enemy',
        points: [
          [-13.52, -71.98],
          [-13.63, -72.9],
          [-13.4, -73.6],
          [-13.1, -74.05],
        ],
      },
    ],
  },
  m9_guerra_pacifico: {
    site: { label: 'Arica', lat: -18.48, lon: -70.32, side: 'player' },
    places: [{ label: 'Tacna', lat: -18.01, lon: -70.25, side: 'enemy' }],
    // After the Alto de la Alianza (26 May 1880) the Chilean army moves from Tacna on Arica.
    routes: [
      {
        side: 'enemy',
        points: [
          [-18.01, -70.25],
          [-18.25, -70.22],
          [-18.45, -70.29],
        ],
      },
    ],
  },
  m_brena: {
    site: { label: 'Concepción', lat: -11.92, lon: -75.31, side: 'player' },
    places: [
      { label: 'Huancayo', lat: -12.07, lon: -75.21, side: 'enemy' },
      { label: 'La Oroya', lat: -11.52, lon: -75.9, side: 'enemy' },
      { label: 'Lima', lat: -12.05, lon: -77.03, side: 'enemy' },
    ],
    // The Chilean evacuation of the Mantaro valley after the July 1882 offensive: Huancayo, Concepción,
    // Jauja, Tarma and out by La Oroya toward Lima.
    routes: [
      {
        side: 'enemy',
        points: [
          [-12.07, -75.21],
          [-11.92, -75.31],
          [-11.78, -75.5],
          [-11.42, -75.69],
          [-11.52, -75.9],
        ],
      },
    ],
  },
  m_cusco_1536: {
    site: { label: 'Cusco', ...CUSCO, side: 'enemy' },
    minSpan: 2.5,
    places: [
      { label: 'Calca', lat: -13.32, lon: -71.95, side: 'player' },
      { label: 'Ollantaytambo', lat: -13.26, lon: -72.26, side: 'player' },
    ],
    // Manco gathers his army at Calca and closes on the Cusco (May 1536); Hernando Pizarro marches on Ollantaytambo (January 1537).
    routes: [
      {
        side: 'enemy',
        points: [
          [-13.52, -71.99],
          [-13.35, -72.05],
          [-13.27, -72.22],
        ],
      },
      {
        side: 'player',
        points: [
          [-13.32, -71.95],
          [-13.42, -71.94],
          [-13.5, -71.97],
        ],
      },
    ],
  },
  m_junta_cusco: {
    site: { label: 'Cusco', ...CUSCO, side: 'player' },
    places: [
      { label: 'Huamanga', lat: -13.16, lon: -74.22, side: 'player' },
      { label: 'La Paz', lat: -16.5, lon: -68.15, side: 'player' },
      { label: 'La Apacheta', lat: -16.3, lon: -71.45, side: 'player' },
      { label: 'Umachiri', lat: -14.85, lon: -70.75, side: 'enemy' },
    ],
    // The Junta's three columns (1814).
    routes: [
      {
        side: 'player',
        points: [
          [-13.52, -71.98],
          [-13.63, -72.9],
          [-13.4, -73.7],
          [-13.2, -74.15],
        ],
      },
      {
        side: 'player',
        points: [
          [-13.52, -71.98],
          [-14.5, -70.9],
          [-15.7, -70.1],
          [-16.45, -68.3],
        ],
      },
      {
        side: 'player',
        points: [
          [-13.52, -71.98],
          [-14.5, -71.6],
          [-15.5, -71.5],
          [-16.25, -71.45],
        ],
      },
    ],
  },
  m_lima: {
    site: { label: 'Lima', lat: -12.05, lon: -77.03, side: 'player' },
    places: [{ label: 'Sierra central', lat: -11.78, lon: -75.5, side: 'neutral' }],
    // Quizu Yupanqui comes down from the sierra on the City of the Kings, by Ate (August 1536).
    routes: [
      {
        side: 'enemy',
        points: [
          [-11.78, -75.5],
          [-11.75, -76.1],
          [-11.95, -76.7],
          [-12.03, -76.98],
        ],
      },
    ],
  },
  m_lima_1821: {
    site: { label: 'Lima', lat: -12.05, lon: -77.03, side: 'player' },
    places: [
      { label: 'Paracas', lat: -13.84, lon: -76.25, side: 'player' },
      { label: 'Huaura', lat: -11.07, lon: -77.6, side: 'player' },
      { label: 'Callao', lat: -12.06, lon: -77.15, side: 'enemy', labelLeft: true },
      { label: 'Jauja', lat: -11.78, lon: -75.5, side: 'enemy' },
    ],
    routes: [
      // The Liberating Expedition sails from Paracas to Huacho–Huaura (October–November 1820)...
      {
        side: 'player',
        sea: true,
        points: [
          [-13.84, -76.3],
          [-13.0, -77.0],
          [-12.1, -77.55],
          [-11.2, -77.75],
        ],
      },
      // ...and enters Lima in July 1821.
      {
        side: 'player',
        points: [
          [-11.07, -77.6],
          [-11.5, -77.3],
          [-12.0, -77.06],
        ],
      },
      // Canterac comes down from the sierra to the Callao and withdraws (September 1821).
      {
        side: 'enemy',
        points: [
          [-11.78, -75.5],
          [-11.8, -76.2],
          [-12.0, -76.8],
          [-12.06, -77.08],
        ],
      },
    ],
  },
  m_miraflores: {
    site: { label: 'Miraflores', lat: -12.12, lon: -77.03, side: 'player' },
    minSpan: 1.5,
    places: [
      { label: 'Lurín', lat: -12.27, lon: -76.87, side: 'enemy' },
      { label: 'Chorrillos', lat: -12.17, lon: -77.02, side: 'neutral', labelLeft: true },
    ],
    // The Chilean army from Lurín by San Juan and Chorrillos (13–15 January 1881).
    routes: [
      {
        side: 'enemy',
        points: [
          [-12.27, -76.87],
          [-12.2, -76.97],
          [-12.17, -77.01],
          [-12.13, -77.03],
        ],
      },
    ],
  },
  m_real_felipe: {
    site: { label: 'Real Felipe', lat: -12.06, lon: -77.15, side: 'enemy', labelLeft: true },
    minSpan: 1.5,
    places: [{ label: 'Lima', lat: -12.05, lon: -77.03, side: 'player' }],
  },
  m_tambotoco: {
    site: { label: 'Tambotoco', lat: -13.76, lon: -71.93, side: 'player' },
    minSpan: 2,
    places: [
      { label: 'Huanacaure', lat: -13.6, lon: -71.98, side: 'neutral', labelLeft: true },
      { label: 'Cusco', ...CUSCO, side: 'enemy' },
    ],
    // The legend's road: from the cave by Huanacaure down to the Cusco valley (Sarmiento, Betanzos).
    routes: [
      {
        side: 'player',
        points: [
          [-13.76, -71.93],
          [-13.68, -71.97],
          [-13.6, -71.98],
          [-13.54, -71.98],
        ],
      },
    ],
  },
  m_tarapaca: {
    site: { label: 'Tarapacá', lat: -19.92, lon: -69.51, side: 'player' },
    places: [
      { label: 'Iquique', lat: -20.21, lon: -70.15, side: 'player' },
      { label: 'Dolores', lat: -19.62, lon: -69.92, side: 'enemy' },
    ],
    routes: [
      // The Peruvian army falls back on Tarapacá after Dolores; Iquique's garrison joins it.
      {
        side: 'player',
        points: [
          [-20.21, -70.15],
          [-20.1, -69.85],
          [-19.95, -69.56],
        ],
      },
      // The Chilean division marches from Dolores on the ravine (27 November 1879).
      {
        side: 'enemy',
        points: [
          [-19.62, -69.92],
          [-19.75, -69.72],
          [-19.89, -69.55],
        ],
      },
    ],
  },
  m_vilcabamba: {
    site: { label: 'Vilcabamba', lat: -12.92, lon: -73.21, side: 'player' },
    places: [
      { label: 'Vitcos', lat: -13.1, lon: -72.95, side: 'player' },
      { label: 'Cusco', ...CUSCO, side: 'enemy' },
    ],
    // Hurtado de Arbieto's expedition from the Cusco by the Chuquichaca bridge (May and June 1572).
    routes: [
      {
        side: 'enemy',
        points: [
          [-13.52, -71.98],
          [-13.27, -72.3],
          [-13.05, -72.6],
          [-13.0, -72.95],
          [-12.95, -73.15],
        ],
      },
    ],
  },
};

export function briefingMapFor(missionId: string): BriefingMap | undefined {
  return BRIEFING_MAPS[missionId];
}
