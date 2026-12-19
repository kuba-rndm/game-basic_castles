// City maps of the crises as data: where the quarters lie and in which order trouble reaches them.
// Names live in citymap.cs.ts under the same ids. Split of the town's totals: src/sim/crisis/districts.ts.
// Drawing: src/view/procgen/citymap.ts. Coordinates are art pixels on a MAP_W x MAP_H board.

export const MAP_W = 256;
export const MAP_H = 144;
/** Town wall: a rectangle with cut corners. */
export const MAP_WALL = { x0: 48, y0: 14, x1: 208, y1: 122, cut: 9 };

export interface District {
  id: string;
  /** Block of houses (art pixels). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Trouble reaches low ranks first (0 = where it starts). */
  rank: number;
  /** Share of the town's houses; by area when missing. */
  weight?: number;
  /** Lies outside the town wall (a castle on its own hill). */
  outside?: boolean;
}

export interface CityMapDef {
  river: 'south' | 'east' | 'none';
  /** Castle or residence keep (top-left corner of its 22 x 18 footprint). */
  castle: { x: number; y: number };
  church: { x: number; y: number };
  gates: { side: 'n' | 's' | 'e' | 'w'; at: number }[];
  districts: District[];
}

export const CITY_MAP = {
  /** How much faster trouble fills each earlier rank (share of the next rank's pull). */
  rankPull: 0.45,
  /** Plague: people per marked house (one sick person marks the whole household). */
  household: 8,
};

export const CITY_MAPS: Record<string, CityMapDef> = {
  // Kostelec: river and bridge in the south, the sickness comes with merchants through the south gate.
  plague: {
    river: 'south',
    castle: { x: 52, y: 18 },
    church: { x: 118, y: 58 },
    gates: [{ side: 's', at: 128 }, { side: 'e', at: 68 }, { side: 'n', at: 150 }],
    districts: [
      { id: 'castle', x: 78, y: 22, w: 26, h: 34, rank: 4 },
      { id: 'market', x: 110, y: 22, w: 42, h: 30, rank: 2 },
      { id: 'craft', x: 158, y: 22, w: 42, h: 36, rank: 2 },
      { id: 'poor', x: 56, y: 66, w: 46, h: 48, rank: 1 },
      { id: 'merchants', x: 110, y: 82, w: 42, h: 32, rank: 0 },
      { id: 'river', x: 158, y: 78, w: 42, h: 36, rank: 1 },
    ],
  },
  // Brod: river with mills along the east wall, the poor by the west wall run out of firewood first.
  frost: {
    river: 'east',
    castle: { x: 180, y: 18 },
    church: { x: 112, y: 56 },
    gates: [{ side: 'w', at: 70 }, { side: 'e', at: 70 }, { side: 's', at: 100 }],
    districts: [
      { id: 'poor', x: 56, y: 22, w: 40, h: 40, rank: 0 },
      { id: 'market', x: 102, y: 22, w: 40, h: 28, rank: 3 },
      { id: 'merchants', x: 148, y: 22, w: 26, h: 36, rank: 4 },
      { id: 'craft', x: 56, y: 78, w: 34, h: 36, rank: 1 },
      { id: 'brewers', x: 110, y: 80, w: 40, h: 34, rank: 2 },
      { id: 'mills', x: 156, y: 78, w: 44, h: 36, rank: 1 },
    ],
  },
  // Tynec: bishop's court in the north-east, monastery quarter, drowned fields all around.
  famine: {
    river: 'none',
    castle: { x: 178, y: 20 },
    church: { x: 122, y: 60 },
    gates: [{ side: 'w', at: 68 }, { side: 's', at: 82 }, { side: 'e', at: 68 }],
    districts: [
      { id: 'monastery', x: 56, y: 22, w: 36, h: 38, rank: 4 },
      { id: 'market', x: 98, y: 22, w: 46, h: 32, rank: 3 },
      { id: 'bishop', x: 150, y: 22, w: 24, h: 36, rank: 5 },
      { id: 'tanners', x: 56, y: 76, w: 24, h: 38, rank: 1 },
      { id: 'poor', x: 100, y: 84, w: 48, h: 30, rank: 0 },
      { id: 'craft', x: 156, y: 76, w: 44, h: 38, rank: 2 },
    ],
  },
  // Mala Strana and Hradcany 1541: the river in the east, the fire climbs from the middle of the town to the Castle.
  fire: {
    river: 'east',
    castle: { x: 110, y: 18 },
    church: { x: 126, y: 70 },
    gates: [{ side: 'e', at: 96 }, { side: 'w', at: 40 }, { side: 's', at: 110 }],
    districts: [
      { id: 'hradcany', x: 56, y: 22, w: 48, h: 26, rank: 2, weight: 0.18 },
      { id: 'hrad', x: 136, y: 22, w: 40, h: 20, rank: 3, weight: 0.12 },
      { id: 'upper', x: 62, y: 54, w: 56, h: 28, rank: 1, weight: 0.22 },
      { id: 'middle', x: 150, y: 50, w: 50, h: 36, rank: 0, weight: 0.2 },
      { id: 'south', x: 56, y: 90, w: 62, h: 24, rank: 3, weight: 0.14 },
      { id: 'riverside', x: 124, y: 94, w: 76, h: 20, rank: 4, weight: 0.14 },
    ],
  },
  // Brno 1645: Spilberk on its hill west of the town, Petrov in the south-west; the guns go for the west first.
  siege: {
    river: 'none',
    castle: { x: 10, y: 52 },
    church: { x: 124, y: 60 },
    gates: [{ side: 'w', at: 62 }, { side: 's', at: 120 }, { side: 'e', at: 66 }, { side: 'n', at: 118 }],
    districts: [
      { id: 'spilberk', x: 8, y: 50, w: 26, h: 22, rank: 0, weight: 0.08, outside: true },
      { id: 'west', x: 56, y: 22, w: 40, h: 38, rank: 1 },
      { id: 'north', x: 102, y: 22, w: 46, h: 30, rank: 3 },
      { id: 'college', x: 154, y: 22, w: 46, h: 36, rank: 4 },
      { id: 'petrov', x: 56, y: 76, w: 44, h: 38, rank: 2 },
      { id: 'jewgate', x: 106, y: 84, w: 44, h: 30, rank: 2 },
      { id: 'east', x: 156, y: 76, w: 44, h: 38, rank: 5 },
    ],
  },
};
