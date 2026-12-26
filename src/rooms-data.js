export const FLOOR_Y = 3.05;
export const TERRACE_Y = 3.10;
export const EYE_HEIGHT = 1.62;

// 12 Interactive Spaces with exact bounds, m², specs, and flattering eye-level camera presets
export const ROOMS = [
  {
    id: 'sala',
    name: 'Sala Principal',
    shortName: 'Sala',
    dims: '3.10 × 6.11 m',
    area: '18.9 m²',
    notes: 'Techo nuevo con cajillo LED cálido, muro de TV en nogal acanalado y ventanal corredizo completo hacia la terraza.',
    bounds: { x0: 15.75, x1: 18.85, z0: -6.26, z1: -0.15 },
    labelPos: [17.30, 4.35, -3.20],
    camPos: [16.55, FLOOR_Y + EYE_HEIGHT, -2.15],
    camLook: [19.80, FLOOR_Y + 1.42, -3.40],
    mapColor: '#fde68a',
  },
  {
    id: 'terraza',
    name: 'Terraza Frontal y Parrillera',
    shortName: 'Terraza BBQ',
    dims: '3.59 × 6.11 m',
    area: '~19.5 m²',
    notes: 'Espacio al aire libre con pérgola parcial de roble, estación de parrillera en acero/concreto y jardineras perimetrales.',
    bounds: { x0: 18.85, x1: 22.44, z0: -6.26, z1: -0.15 },
    labelPos: [20.45, 4.40, -2.35],
    camPos: [21.55, TERRACE_Y + EYE_HEIGHT, -1.55],
    camLook: [18.90, TERRACE_Y + 1.40, -4.60],
    mapColor: '#86efac',
  },
  {
    id: 'comedor',
    name: 'Comedor',
    shortName: 'Comedor',
    dims: '2.10 × 3.31 m',
    area: '7.0 m²',
    notes: 'Comedor en madera de roble para 6 personas, conectado directamente entre la cocina abierta y la sala.',
    bounds: { x0: 13.65, x1: 15.75, z0: -3.46, z1: -0.15 },
    labelPos: [14.70, 4.30, -1.75],
    camPos: [15.40, FLOOR_Y + EYE_HEIGHT, -0.75],
    camLook: [12.30, FLOOR_Y + 1.35, -2.20],
    mapColor: '#fef08a',
  },
  {
    id: 'cocina',
    name: 'Cocina Abierta con Isla',
    shortName: 'Cocina',
    dims: '3.60 × 3.36 m',
    area: '12.1 m²',
    notes: 'Isla tipo cascada en cuarzo crema con 3 taburetes, carpintería cálida y baranda de vidrio hacia la escalera.',
    bounds: { x0: 10.05, x1: 13.65, z0: -3.51, z1: -0.15 },
    labelPos: [12.15, 4.35, -1.85],
    camPos: [13.35, FLOOR_Y + EYE_HEIGHT, -2.95],
    camLook: [10.80, FLOOR_Y + 1.25, -1.35],
    mapColor: '#fed7aa',
  },
  {
    id: 'recibidor',
    name: 'Recibidor y Escalera',
    shortName: 'Recibidor',
    dims: '1.20 × 2.64 m',
    area: '3.2 m²',
    notes: 'Llegada de la escalera recta desde planta baja con baranda de vidrio templado y conexión directa al pasillo amplio de 1.10 m libres.',
    bounds: { x0: 8.85, x1: 10.05, z0: -6.26, z1: -3.62 },
    labelPos: [9.45, 4.30, -4.75],
    camPos: [9.45, FLOOR_Y + EYE_HEIGHT, -4.85],
    camLook: [13.80, FLOOR_Y + 1.35, -2.60],
    mapColor: '#e7e5e4',
  },
  {
    id: 'planta_baja',
    name: 'Recibidor Planta Baja (Acceso P1)',
    shortName: '🪜 Planta Baja',
    dims: '3.60 × 2.75 m',
    area: 'Acceso P1',
    notes: 'Vista desde el recibidor de Planta Baja al pie de la escalera con la propuesta de puerta privada hacia el 2do piso.',
    bounds: { x0: 10.05, x1: 13.65, z0: -6.26, z1: -3.51 },
    labelPos: [11.85, 1.85, -4.55],
    camPos: [11.35, 0.08 + EYE_HEIGHT, -3.95],
    camLook: [12.95, 0.08 + 1.25, -5.65],
    mapColor: '#d6d3d1',
  },
  {
    id: 'galeria',
    name: 'Galería, Pasillo (1.10 m) y Tragaluz',
    shortName: 'Tragaluz',
    dims: 'Pasillo 1.10 m libres',
    area: 'Galería + Luz',
    notes: 'Corredor continuo de 1.10 m libres de pared a pared (puertas de 90 cm abatiendo hacia adentro) junto al pozo de luz doble altura.',
    bounds: { x0: 3.85, x1: 10.05, z0: -3.62, z1: -2.22 },
    labelPos: [4.55, 4.40, -4.40],
    camPos: [5.75, FLOOR_Y + EYE_HEIGHT, -2.85],
    camLook: [3.65, FLOOR_Y + 1.45, -4.60],
    mapColor: '#bae6fd',
  },
  {
    id: 'estudio',
    name: 'Estudio / Home Office',
    shortName: 'Estudio',
    dims: '2.15 × 2.07 m',
    area: '4.5 m²',
    notes: 'Espacio de trabajo silencioso con cerramiento corredizo de vidrio alineado al pasillo de 1.10 m libres y luz directa del Tragaluz.',
    bounds: { x0: 3.85, x1: 6.00, z0: -2.22, z1: -0.15 },
    labelPos: [4.92, 4.25, -1.15],
    camPos: [5.55, FLOOR_Y + EYE_HEIGHT, -1.85],
    camLook: [4.35, FLOOR_Y + 1.15, -0.55],
    mapColor: '#e9d5ff',
  },
  {
    id: 'master',
    name: 'Habitación Principal (Master)',
    shortName: 'Hab. Principal',
    dims: '3.70 × 3.21 m',
    area: '11.9 m²',
    notes: 'Piso de roble en espiga 45°, cama King, clóset de muro a muro, ventana directa al Tragaluz y baño privado en suite.',
    bounds: { x0: 0.15, x1: 3.85, z0: -3.36, z1: -0.15 },
    labelPos: [2.05, 4.35, -1.75],
    camPos: [3.42, FLOOR_Y + EYE_HEIGHT, -2.65],
    camLook: [0.65, FLOOR_Y + 1.25, -1.55],
    mapColor: '#fcd34d',
  },
  {
    id: 'bano1',
    name: 'Baño Principal En-Suite',
    shortName: 'Baño Principal',
    dims: '2.34 × 2.90 m',
    area: '6.8 m²',
    notes: 'Unifica el baño actual con el balcón cubierto: tocador doble flotante en nogal, ducha walk-in y ventana alta al Tragaluz.',
    bounds: { x0: 0.15, x1: 2.49, z0: -6.26, z1: -3.36 },
    labelPos: [1.30, 4.30, -4.85],
    camPos: [1.58, FLOOR_Y + EYE_HEIGHT, -3.62],
    camLook: [1.10, FLOOR_Y + 1.30, -5.65],
    mapColor: '#7dd3fc',
  },
  {
    id: 'hab2',
    name: 'Habitación 2',
    shortName: 'Habitación 2',
    dims: '3.27 × 2.64 m (2.58 libres)',
    area: '8.6 m²',
    notes: 'Ventanal directo al Tragaluz, puerta de 90 cm abatiendo hacia adentro, piso en espiga de roble, cama matrimonial y clóset.',
    bounds: { x0: 5.58, x1: 8.85, z0: -6.26, z1: -3.62 },
    labelPos: [7.05, 4.30, -4.95],
    camPos: [8.05, FLOOR_Y + EYE_HEIGHT, -3.95],
    camLook: [6.20, FLOOR_Y + 1.25, -5.35],
    mapColor: '#fde047',
  },
  {
    id: 'hab3',
    name: 'Habitación 3',
    shortName: 'Habitación 3',
    dims: '4.05 × 2.25 m (2.19 libres)',
    area: '9.1 m²',
    notes: 'Con domo solar cenital en techo, banderola alta, puerta de 90 cm abatiendo hacia adentro, clóset, cama y escritorio.',
    bounds: { x0: 6.00, x1: 10.05, z0: -2.40, z1: -0.15 },
    labelPos: [8.00, 4.30, -1.22],
    camPos: [9.48, FLOOR_Y + EYE_HEIGHT, -1.82],
    camLook: [6.85, FLOOR_Y + 1.20, -1.02],
    mapColor: '#fbbf24',
  },
  {
    id: 'bano2',
    name: 'Baño 2 y Cuarto de Lavado',
    shortName: 'Baño 2 / Lavado',
    dims: '2.10 × 2.80 m (bloque)',
    area: '3.4 + 2.5 m²',
    notes: 'Cubo arquitectónico en listones 3D de nogal con puertas corredizas tipo granero sobre riel expuesto negro mate para no invadir Sala ni Comedor.',
    bounds: { x0: 13.65, x1: 15.75, z0: -6.26, z1: -3.46 },
    labelPos: [14.70, 4.30, -4.60],
    camPos: [15.15, FLOOR_Y + EYE_HEIGHT, -2.55],
    camLook: [14.55, FLOOR_Y + 1.25, -4.25],
    mapColor: '#93c5fd',
  },
];

// Build 2D AABB collision rectangles [x0, x1, z0, z1] for AFTER remodel
// Every doorway is left cleanly open so the player (radius 0.21m) glides smoothly between all rooms
export const COLLIDERS_AFTER = [
  // Outer perimeter walls
  [-0.50, 0.16, -6.80, 0.40],
  [-0.50, 22.90, -6.80, -6.25],
  [-0.50, 22.90, -0.16, 0.40],
  [22.42, 23.00, -6.80, 0.40],
  // Terrace front-right notch barrier (X=21.30..22.60, Z=-6.30..-3.48)
  [21.28, 22.70, -6.40, -3.48],

  // VOID 1: Tragaluz safety block (cannot fall into X=2.45..5.62, Z=-6.28..-3.33)
  [2.44, 5.63, -6.28, -3.32],

  // VOID 2: Stairwell railing safety block (keeps Z=-5.40..-3.48 blocked, leaves stair flight Z=-6.26..-5.42 walkable!)
  [10.03, 13.68, -5.40, -3.48],
  [13.40, 13.68, -6.28, -5.38],

  // Rear dividing wall Z=-3.36 (doorway open at X=1.18..2.08)
  [0.15, 1.18, -3.43, -3.29],
  [2.08, 2.50, -3.43, -3.29],

  // Master Bedroom right wall X=3.85 (90 cm doorway open at Z=-3.26..-2.36)
  [3.78, 3.92, -2.36, -0.15],

  // Estudio glazed top wall Z=-2.22 (open sliding doorway at X=4.96..5.95) & right wall X=6.00
  [3.85, 4.96, -2.28, -2.16],
  [5.94, 6.06, -2.40, -0.15],

  // Habitación 2 walls: right wall X=8.85, bottom wall Z=-3.62 (90 cm doorway open at X=7.28..8.18)
  [8.79, 8.91, -6.26, -3.62],
  [5.58, 7.28, -3.68, -3.56],
  [8.18, 8.85, -3.68, -3.56],

  // Habitación 3 walls: top wall Z=-2.40 (90 cm doorway open at X=9.02..9.92), right wall X=10.05
  [6.00, 9.02, -2.46, -2.34],
  [9.99, 10.11, -2.40, -0.15],

  // Fluted Cube (Lavado + Baño 2) with Sliding Barn Doors:
  // Divider Z=-5.06
  [13.65, 15.75, -5.12, -5.00],
  // Right wall X=15.75 (Lavado sliding barn doorway open at Z=-5.94..-5.14)
  [15.69, 15.88, -6.26, -5.94],
  [15.69, 15.88, -5.14, -3.46],
  // Bottom wall Z=-3.46 (Baño 2 sliding barn doorway open at X=14.78..15.58)
  [13.65, 14.78, -3.53, -3.32],
  [15.58, 15.84, -3.53, -3.32],

  // Terrace sliding glass wall X=18.85 (side fixed panels blocked, center Z=-4.58..-1.82 wide open!)
  [18.79, 18.91, -6.26, -4.58],
  [18.79, 18.91, -1.82, -0.15],

  // Key large furniture colliders (beds, kitchen island, dining table, BBQ) so walking feels physical
  [0.18, 2.28, -2.66, -0.90],   // Master bed
  [11.30, 13.40, -2.50, -1.56], // Kitchen island
  [10.12, 13.62, -0.82, -0.15], // Kitchen back counter
  [14.16, 15.24, -2.66, -0.84], // Dining table
  [18.95, 21.25, -6.26, -5.54], // Terrace BBQ
  [18.95, 22.36, -0.80, -0.15], // Terrace planter
];

// Colliders when exploring BEFORE (SketchUp existing layout) — keeps voids safe while allowing free exploration
export const COLLIDERS_BEFORE = [
  [-0.50, 0.16, -6.80, 0.40],
  [-0.50, 22.90, -6.80, -6.25],
  [-0.50, 22.90, -0.16, 0.40],
  [22.42, 23.00, -6.80, 0.40],
  [21.28, 22.70, -6.40, -3.48],
  [2.44, 5.63, -6.28, -3.32],   // Tragaluz void safety
  [10.03, 13.68, -5.40, -3.48], // Stairwell railing safety (stairs Z=-6.26..-5.42 walkable!)
  [13.40, 13.68, -6.28, -5.38],
];

// Ground-floor Recibidor colliders when walking downstairs (Y < 2.2m)
export const COLLIDERS_GROUND_FLOOR = [
  [9.85, 10.12, -6.40, -3.40],   // Left wall X=10.05
  [10.05, 13.70, -3.58, -3.40],  // Bottom wall Z=-3.51
  [10.05, 13.70, -6.40, -6.22],  // Back party wall Z=-6.26
  [13.56, 13.80, -6.40, -3.40],  // Right wall X=13.65
  // Partition Z=-5.42 leaving doorway open at X=12.50..13.38
  [10.05, 12.50, -5.48, -5.36],
  [13.38, 13.65, -5.48, -5.36],
];
