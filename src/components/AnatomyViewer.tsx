import { useCallback, useEffect, useId, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import { RotateCw } from 'lucide-react';
import { MUSCLE_LABELS } from '../data/muscles';
import { INDICATOR_SPRING, SILK_EASE } from '../lib/motion';
import type { MuscleGroup, WorkoutSet } from '../types';

export interface AnatomyViewerProps {
  muscleVolume: Partial<Record<MuscleGroup, number>>;
  muscleRawSets?: Partial<Record<MuscleGroup, number>>;
  musclePrimaryFlags?: Partial<Record<MuscleGroup, boolean>>;
  /** Compact mode for the Today → Workout card (larger sculpted Front preview, tap pill or double-click to flip) */
  compact?: boolean;
  /** True before sets are logged today — gently pulses scheduled muscles */
  previewMode?: boolean;
  /** True on rest days when no sets are scheduled or logged */
  isRestDay?: boolean;
  /** Display window label inside cursor tooltip (e.g. 'Today', '7d', '30d') */
  windowLabel?: string;
  selectedMuscle?: MuscleGroup | null;
  onSelectMuscle?: (muscle: MuscleGroup | null) => void;
  getTopLiftForMuscle?: (muscle: MuscleGroup) => WorkoutSet | null;
  getLastTrainedDateForMuscle?: (muscle: MuscleGroup) => string | null;
}

interface MuscleShapeDef {
  muscle: MuscleGroup;
  /** Drawn only for the right half (x >= 105); mirrored automatically via scale(-1,1) */
  d: string;
  /** Optional inner crown specular highlight path */
  highlight?: string;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

/** Smooth continuous outer silhouette — Front (axis x = 105, viewBox 0 0 210 436) */
const FRONT_SILHOUETTE =
  'M 105 12 ' +
  'C 116 12, 121 21, 121 34 ' +
  'C 121 44, 118 52, 114 56 ' +
  'C 113 62, 114 68, 121 71 ' +
  'C 132 75, 146 77, 155 86 ' +
  'C 162 93, 165 103, 164 114 ' +
  'C 164 126, 168 139, 172 152 ' +
  'C 175 162, 175 170, 178 178 ' +
  'C 182 190, 187 204, 190 218 ' +
  'C 194 222, 199 227, 202 232 C 204 235, 201 237, 198 234 ' +
  'C 201 241, 204 249, 202 252 C 200 254, 197 248, 194 242 ' +
  'C 195 249, 196 256, 194 257 C 192 258, 189 250, 187 243 ' +
  'C 187 250, 186 255, 184 255 C 182 255, 181 247, 181 240 ' +
  'C 179 244, 177 245, 176 242 C 176 235, 177 228, 178 221 ' +
  'C 173 206, 167 192, 163 180 ' +
  'C 159 170, 154 156, 149 144 ' +
  'C 146 136, 144 129, 142 124 ' +
  'C 138 134, 136 146, 135 160 ' +
  'C 134 172, 133 183, 135 194 ' +
  'C 138 206, 143 218, 144 234 ' +
  'C 146 252, 145 272, 141 290 ' +
  'C 137 306, 133 318, 132 329 ' +
  'C 134 342, 136 355, 134 370 ' +
  'C 131 384, 127 396, 126 406 ' +
  'C 129 412, 133 418, 133 423 ' +
  'C 133 427, 124 429, 118 426 ' +
  'C 114 424, 113 418, 114 410 ' +
  'C 113 398, 111 385, 110 370 ' +
  'C 109 354, 110 340, 112 328 ' +
  'C 112 316, 110 301, 108 286 ' +
  'C 107 270, 106 252, 105 234 ' +
  'C 104 252, 103 270, 102 286 ' +
  'C 100 301, 98 316, 98 328 ' +
  'C 100 340, 101 354, 100 370 ' +
  'C 99 385, 97 398, 96 410 ' +
  'C 97 418, 96 424, 92 426 ' +
  'C 86 429, 77 427, 77 423 ' +
  'C 77 418, 81 412, 84 406 ' +
  'C 83 396, 79 384, 76 370 ' +
  'C 74 355, 76 342, 78 329 ' +
  'C 77 318, 73 306, 69 290 ' +
  'C 65 272, 64 252, 66 234 ' +
  'C 67 218, 72 206, 75 194 ' +
  'C 77 183, 76 172, 75 160 ' +
  'C 74 146, 72 134, 68 124 ' +
  'C 66 129, 64 136, 61 144 ' +
  'C 56 156, 51 170, 47 180 ' +
  'C 43 192, 37 206, 32 221 ' +
  'C 33 228, 34 235, 34 242 ' +
  'C 33 245, 31 244, 29 240 ' +
  'C 29 247, 28 255, 26 255 C 24 255, 23 250, 23 243 ' +
  'C 21 250, 18 258, 16 257 C 14 256, 15 249, 16 242 ' +
  'C 13 248, 10 254, 8 252 C 6 249, 9 241, 12 234 ' +
  'C 9 237, 6 235, 8 232 C 11 227, 16 222, 20 218 ' +
  'C 23 204, 28 190, 32 178 ' +
  'C 35 170, 35 162, 38 152 ' +
  'C 42 139, 46 126, 46 114 ' +
  'C 45 103, 48 93, 55 86 ' +
  'C 64 77, 78 75, 89 71 ' +
  'C 96 68, 97 62, 96 56 ' +
  'C 92 52, 89 44, 89 34 ' +
  'C 89 21, 94 12, 105 12 Z';

/** Smooth continuous outer silhouette — Back (axis x = 105, viewBox 0 0 210 436) */
const BACK_SILHOUETTE =
  'M 105 14 ' +
  'C 116 14, 121 22, 121 34 ' +
  'C 121 44, 118 52, 114 57 ' +
  'C 115 62, 118 68, 125 71 ' +
  'C 135 74, 148 77, 157 86 ' +
  'C 163 93, 166 103, 165 114 ' +
  'C 165 126, 169 139, 173 152 ' +
  'C 175 162, 176 170, 179 178 ' +
  'C 183 190, 187 204, 190 218 ' +
  'C 194 222, 199 227, 202 232 C 204 235, 201 237, 198 234 ' +
  'C 201 241, 204 249, 202 252 C 200 254, 197 248, 194 242 ' +
  'C 195 249, 196 256, 194 257 C 192 258, 189 250, 187 243 ' +
  'C 187 250, 186 255, 184 255 C 182 255, 181 247, 181 240 ' +
  'C 179 244, 177 245, 176 242 C 176 235, 177 228, 178 221 ' +
  'C 173 206, 167 192, 163 180 ' +
  'C 159 170, 154 156, 149 144 ' +
  'C 146 136, 144 129, 142 124 ' +
  'C 138 134, 136 146, 135 160 ' +
  'C 134 172, 134 183, 136 194 ' +
  'C 140 207, 144 219, 145 235 ' +
  'C 146 253, 144 273, 140 291 ' +
  'C 136 307, 133 319, 132 329 ' +
  'C 135 342, 137 356, 134 371 ' +
  'C 131 385, 127 397, 126 407 ' +
  'C 129 412, 132 418, 132 423 ' +
  'C 132 427, 124 429, 118 426 ' +
  'C 114 424, 113 418, 114 410 ' +
  'C 113 398, 111 385, 110 370 ' +
  'C 109 354, 110 340, 112 328 ' +
  'C 112 316, 110 301, 108 286 ' +
  'C 107 270, 106 252, 105 235 ' +
  'C 104 252, 103 270, 102 286 ' +
  'C 100 301, 98 316, 98 328 ' +
  'C 100 340, 101 354, 100 370 ' +
  'C 99 385, 97 398, 96 410 ' +
  'C 97 418, 96 424, 92 426 ' +
  'C 86 429, 78 427, 78 423 ' +
  'C 78 418, 81 412, 84 407 ' +
  'C 83 397, 79 385, 76 371 ' +
  'C 73 356, 75 342, 78 329 ' +
  'C 77 319, 74 307, 70 291 ' +
  'C 66 273, 64 253, 65 235 ' +
  'C 66 219, 70 207, 74 194 ' +
  'C 76 183, 76 172, 75 160 ' +
  'C 74 146, 72 134, 68 124 ' +
  'C 66 129, 64 136, 61 144 ' +
  'C 56 156, 51 170, 47 180 ' +
  'C 43 192, 37 206, 32 221 ' +
  'C 33 228, 34 235, 34 242 ' +
  'C 33 245, 31 244, 29 240 ' +
  'C 29 247, 28 255, 26 255 C 24 255, 23 250, 23 243 ' +
  'C 21 250, 18 258, 16 257 C 14 256, 15 249, 16 242 ' +
  'C 13 248, 10 254, 8 252 C 6 249, 9 241, 12 234 ' +
  'C 9 237, 6 235, 8 232 C 11 227, 16 222, 20 218 ' +
  'C 23 204, 27 190, 31 178 ' +
  'C 34 170, 35 162, 37 152 ' +
  'C 41 139, 45 126, 45 114 ' +
  'C 44 103, 47 93, 53 86 ' +
  'C 62 77, 75 74, 85 71 ' +
  'C 92 68, 95 62, 96 57 ' +
  'C 92 52, 89 44, 89 34 ' +
  'C 89 22, 94 14, 105 14 Z';

/** Sculpted Front muscle regions (right side, mirrored cleanly around x = 105) */
const FRONT_MUSCLES: MuscleShapeDef[] = [
  {
    muscle: 'upper_traps',
    d: 'M 113 65 C 120 71, 130 76, 141 80 C 133 83, 121 83, 111 79 C 111 73, 112 69, 113 65 Z',
    highlight: 'M 116 70 C 122 75, 129 77, 134 79',
    cx: 123, cy: 76, rx: 15, ry: 7,
  },
  {
    muscle: 'upper_chest',
    d: 'M 106.8 85 C 116 82, 131 83, 141 89 C 139 97, 133 102, 119 102.5 C 111 102.5, 107.2 100, 106.8 94 Z',
    highlight: 'M 112 89 C 120 87.5, 129 88.5, 134 92',
    cx: 123, cy: 92, rx: 17, ry: 9,
  },
  {
    muscle: 'chest',
    d: 'M 106.8 97.5 C 111 101.5, 119 102.5, 132 101.2 C 138 100.5, 141 97, 141.5 95 C 142.5 105, 140 117, 134 123 C 126 128, 113 126, 107 120.5 C 106.5 113, 106.5 104, 106.8 97.5 Z',
    highlight: 'M 113 108 C 121 107, 130 107.5, 136 112',
    cx: 125, cy: 111, rx: 18, ry: 13,
  },
  {
    muscle: 'front_delts',
    d: 'M 141 82 C 150 83, 157 91, 158 102 C 158 111, 154 117, 147.5 120 C 143 114, 141 104, 141 92 Z',
    highlight: 'M 145 91 C 150 96, 153 102, 152 109',
    cx: 149, cy: 100, rx: 9.5, ry: 16,
  },
  {
    muscle: 'side_delts',
    d: 'M 152.5 86 C 161 92, 164.5 102, 164 113 C 163 120, 158.5 124, 152.5 125 C 154 118, 156.5 109, 156.5 100 C 156.5 94, 154.5 90, 152.5 86 Z',
    highlight: 'M 158 96 C 160 103, 160 111, 158 117',
    cx: 159, cy: 106, rx: 6.5, ry: 16,
  },
  {
    muscle: 'biceps',
    d: 'M 144.5 123 C 150 123.5, 156 126, 159 132 C 162 144, 163 157, 159.5 167 C 154 164, 148 154, 145 141 C 143 133, 143 127, 144.5 123 Z',
    highlight: 'M 149 134 C 152 142, 154 150, 154 158',
    cx: 152, cy: 144, rx: 8.5, ry: 19,
  },
  {
    muscle: 'brachialis',
    d: 'M 158 124 C 162.5 123.5, 165.5 127, 167.5 137 C 169.5 149, 171 159, 168 168 C 164 168.5, 160.5 164, 159.5 157 C 160.5 147, 159.5 136, 158 124 Z',
    highlight: 'M 163 136 C 165 145, 166 153, 165 161',
    cx: 164, cy: 147, rx: 5.5, ry: 17,
  },
  {
    muscle: 'forearms',
    d: 'M 160 171 C 165 168.5, 172 170, 176.5 176 C 181.5 190, 186.5 204, 188 217 C 185 219, 181.5 219, 179.5 217 C 174 203, 167.5 189, 161.5 178 Z',
    highlight: 'M 170 180 C 175 190, 179 200, 182 210',
    cx: 175, cy: 194, rx: 9.5, ry: 21,
  },
  {
    muscle: 'abs',
    d: 'M 123 128 C 131 126.5, 138 126.5, 140 132 C 137 147, 135 163, 135.5 179 C 136.5 190, 139 200, 137 208 C 130 207, 123.5 200, 121.5 188 C 120.5 173, 120.5 153, 121.5 135 Z',
    highlight: 'M 129 144 C 128.5 158, 129 174, 131 189',
    cx: 129, cy: 168, rx: 9, ry: 28,
  },
  {
    muscle: 'abs',
    d: 'M 106.8 129 C 112 128, 118 129, 120.5 132.5 C 120.5 139, 119.5 144.5, 118.5 148.5 C 113.5 149.5, 108.8 148.5, 106.8 145.5 Z',
    highlight: 'M 110 135.5 C 113 134.5, 116 135.5, 117.5 137.5',
    cx: 113.5, cy: 139, rx: 7, ry: 8,
  },
  {
    muscle: 'abs',
    d: 'M 106.8 151 C 111 151, 115.5 151.5, 118.5 153.5 C 118.5 160, 117.5 165, 117 168.5 C 112.5 169.5, 108.8 168.5, 106.8 166.5 Z',
    highlight: 'M 110 158 C 112.5 157, 115 157.5, 116.5 159.5',
    cx: 112.5, cy: 160, rx: 6.5, ry: 8,
  },
  {
    muscle: 'abs',
    d: 'M 106.8 172 C 111 171.5, 115 172, 117.2 174 C 117.2 180.5, 116.8 185.5, 116 189 C 111.5 190, 108.8 189, 106.8 187 Z',
    highlight: 'M 109.5 178.5 C 112 178, 114.2 178.5, 115.2 180.5',
    cx: 112, cy: 180.5, rx: 6, ry: 8,
  },
  {
    muscle: 'abs',
    d: 'M 106.8 192.5 C 111 192, 115 193, 118.5 196 C 122.5 202, 123.5 210, 118.5 216 C 113 222, 108 221, 106.8 217 Z',
    highlight: 'M 110 202.5 C 113 202.5, 115.5 205.5, 115.5 210.5',
    cx: 113, cy: 206.5, rx: 7, ry: 12,
  },
  {
    muscle: 'quads',
    d: 'M 131 217 C 139.5 224, 144.5 241, 144 261 C 143 279, 138 296, 131.5 310 C 127.5 307, 127.5 294, 129.5 278 C 132 257, 128 236, 131 217 Z',
    highlight: 'M 136 244 C 138 261, 136.5 279, 132 295',
    cx: 136.5, cy: 264, rx: 9, ry: 34,
  },
  {
    muscle: 'quads',
    d: 'M 118 220 C 124.5 220, 130.5 224, 132 235 C 133 255, 129 278, 124.5 302 C 121.5 308, 118 306, 117 297 C 115 275, 114.5 245, 118 220 Z',
    highlight: 'M 123 240 C 125 258, 123.5 276, 120.5 292',
    cx: 123.5, cy: 262, rx: 9, ry: 33,
  },
  {
    muscle: 'quads',
    d: 'M 107.2 234 C 110.5 229, 115.5 227, 117 234 C 116 254, 116 271, 117.5 286 C 119 296, 120 306, 115.5 312 C 112 311, 109.5 302, 108.5 289 C 107.5 272, 106.5 253, 107.2 234 Z',
    highlight: 'M 111.5 268 C 112 282, 114 294, 115 303',
    cx: 112.5, cy: 274, rx: 6.5, ry: 27,
  },
  {
    muscle: 'calves',
    d: 'M 113.5 333 C 121 332, 129 334, 132.5 340 C 135 352, 134 367, 129 384 C 126.5 393, 124.5 400, 121.5 403 C 118.5 403, 116.5 396, 115.5 385 C 111.5 369, 110.5 350, 113.5 333 Z',
    highlight: 'M 123 345 C 125.5 358, 124 372, 121 385',
    cx: 123, cy: 365, rx: 10.5, ry: 27,
  },
];

/** Sculpted Back muscle regions (right side, mirrored cleanly around x = 105) */
const BACK_MUSCLES: MuscleShapeDef[] = [
  {
    muscle: 'upper_traps',
    d: 'M 106.5 62 C 115.5 67, 129 73, 140 81 C 131.5 87, 119 94, 108.5 98 C 107 86, 106.5 74, 106.5 62 Z',
    highlight: 'M 112 72 C 119 77, 126 81, 131 83.5',
    cx: 120, cy: 81, rx: 15, ry: 13,
  },
  {
    muscle: 'upper_back',
    d: 'M 107.2 98 C 116.5 94, 129.5 88, 140 89 C 143 99, 142 113, 135 123 C 124 128, 113.5 130, 107.2 126 C 106.8 116, 106.8 106, 107.2 98 Z',
    highlight: 'M 115 106 C 123 104, 131 105, 135 111',
    cx: 124.5, cy: 109, rx: 16.5, ry: 15.5,
  },
  {
    muscle: 'rear_delts',
    d: 'M 140.5 83 C 150 84, 156 92, 157 102 C 157 111, 152 118, 144.5 121 C 141.5 112, 140.5 102, 140.5 83 Z',
    highlight: 'M 145 93 C 149 97.5, 151 103.5, 150 110',
    cx: 148.5, cy: 101.5, rx: 8.5, ry: 15,
  },
  {
    muscle: 'side_delts',
    d: 'M 152.5 86 C 161 92, 164.5 102, 164 113 C 163 120, 158.5 124, 151.5 125 C 153.5 118, 156.5 109, 156.5 100 C 156.5 94, 154.5 90, 152.5 86 Z',
    highlight: 'M 158 96 C 160 103, 160 111, 158 117',
    cx: 159, cy: 106, rx: 6.5, ry: 16,
  },
  {
    muscle: 'lats',
    d: 'M 111.5 128 C 122 128.5, 134 124, 141.5 120 C 143 133, 137.5 151, 134 168 C 133 176, 132 183, 129 187 C 122 178, 115.5 162, 111 146 C 109.5 138, 110 132, 111.5 128 Z',
    highlight: 'M 123 135 C 128.5 144, 130.5 155, 129 167',
    cx: 127, cy: 150, rx: 14.5, ry: 25,
  },
  {
    muscle: 'lower_back',
    d: 'M 106.8 140 C 111 146, 117 160, 122 175 C 125 184, 125.5 191, 121.5 195.5 C 115 196, 109.5 195, 106.8 192.5 Z',
    highlight: 'M 111.5 162 C 115.5 171, 118 180, 117.5 188',
    cx: 115, cy: 172, rx: 9.5, ry: 21,
  },
  {
    muscle: 'triceps',
    d: 'M 145 122 C 151.5 123, 159 124.5, 163 129.5 C 167.5 141.5, 169 154, 166.5 165 C 163.5 170, 158 170, 154 166 C 150 156, 146 144, 144 132 Z',
    highlight: 'M 153 133 C 158 142, 161 152, 160 161',
    cx: 156.5, cy: 146, rx: 10.5, ry: 20,
  },
  {
    muscle: 'forearms',
    d: 'M 160 171 C 165 168.5, 172 170, 176.5 176 C 181.5 190, 186.5 204, 188 217 C 185 219, 181.5 219, 179.5 217 C 174 203, 167.5 189, 161.5 178 Z',
    highlight: 'M 170 180 C 175 190, 179 200, 182 210',
    cx: 175, cy: 194, rx: 9.5, ry: 21,
  },
  {
    muscle: 'glutes',
    d: 'M 106.8 197.5 C 115 196, 125.5 194, 134 197.5 C 141 205, 143 220, 139.5 231 C 134 240, 122 243, 112.5 238 C 107.8 234, 106.8 220, 106.8 197.5 Z',
    highlight: 'M 117 206 C 125.5 209, 132 217, 131 226',
    cx: 124.5, cy: 218, rx: 15.5, ry: 19,
  },
  {
    muscle: 'hamstrings',
    d: 'M 111 241 C 120.5 244, 133 241.5, 141 236 C 144.5 253, 142.5 275, 137 295 C 133 309, 128 318, 122 319 C 115.5 319, 111.5 310, 109.5 296 C 106.8 278, 107 259, 111 241 Z',
    highlight: 'M 123 253 C 127 269, 126 286, 122.5 302',
    cx: 125, cy: 278, rx: 14, ry: 32,
  },
  {
    muscle: 'calves',
    d: 'M 123 333 C 129 334, 133.5 341, 135 352 C 136 364, 132 377, 126.5 391 C 124.5 396, 123 401, 121.5 403 C 121 391, 122 378, 122.5 362 C 122.8 350, 122.8 340, 123 333 Z',
    highlight: 'M 128 347 C 130.5 357, 129.5 368, 126.5 379',
    cx: 128, cy: 363, rx: 6.5, ry: 22,
  },
  {
    muscle: 'calves',
    d: 'M 113 335 C 116.5 332, 121 332, 122.8 335 C 123 351, 122.2 368, 121 384 C 120.5 392, 119.5 399, 118 402 C 116 398, 114.5 390, 113.5 381 C 110.5 366, 110 350, 113 335 Z',
    highlight: 'M 116.5 346 C 118.5 356, 118.5 367, 117 377',
    cx: 117, cy: 362, rx: 6, ry: 21,
  },
];

const TILT_SPRING = { stiffness: 180, damping: 20, mass: 0.6 };

interface VisualFigureProps {
  side: 'front' | 'back';
  uid: string;
  muscleVolume: Partial<Record<MuscleGroup, number>>;
  musclePrimaryFlags: Partial<Record<MuscleGroup, boolean>>;
  maxVol: number;
  previewMode: boolean;
  isRestDay: boolean;
  focusedMuscle: MuscleGroup | null;
}

/** Purely visual sculpted anatomy SVG — strictly pointer-events: none so glows/blurs never interfere */
function AnatomyFigureVisual({
  side,
  uid,
  muscleVolume,
  musclePrimaryFlags,
  maxVol,
  previewMode,
  isRestDay,
  focusedMuscle,
}: VisualFigureProps) {
  const silhouette = side === 'front' ? FRONT_SILHOUETTE : BACK_SILHOUETTE;
  const shapes = side === 'front' ? FRONT_MUSCLES : BACK_MUSCLES;
  const clipId = `${uid}-clip-${side}`;
  const activeFilterId = `${uid}-bloom`;
  const softShadowId = `${uid}-soft`;
  const baseGradId = `${uid}-base-${side}`;
  const headGradId = `${uid}-head-${side}`;
  const kneeGradId = `${uid}-knee-${side}`;
  const muscleGradBaseId = `${uid}-mbase-${side}`;
  const muscleGradEmHiId = `${uid}-memhi`;
  const muscleGradEmLoId = `${uid}-memlo`;

  const hasActiveGlow = useMemo(
    () => !isRestDay && shapes.some((s) => (muscleVolume[s.muscle] ?? 0) > 0),
    [isRestDay, shapes, muscleVolume]
  );

  const getGlowStrength = (muscle: MuscleGroup): { level: number; isPrimary: boolean; isFocused: boolean } => {
    const vol = isRestDay ? 0 : (muscleVolume[muscle] ?? 0);
    const isPrimary = Boolean(musclePrimaryFlags[muscle]);
    const isFocused = focusedMuscle === muscle;
    if (isFocused) {
      return { level: 1.0, isPrimary: true, isFocused: true };
    }
    if (vol <= 0) {
      return { level: 0, isPrimary: false, isFocused: false };
    }
    if (previewMode) {
      return { level: isPrimary ? 0.78 : 0.42, isPrimary, isFocused: false };
    }
    const ratio = Math.max(0.55, Math.min(1, vol / maxVol));
    return {
      level: isPrimary ? Math.max(0.84, ratio) : Math.min(0.46, ratio * 0.56),
      isPrimary,
      isFocused: false,
    };
  };

  return (
    <div className="pointer-events-none relative flex flex-col items-center justify-center w-full h-full min-h-0 select-none">
      {/* Subtle studio ambient emerald mist behind figure */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[12%] top-[14%] bottom-[14%] rounded-full transition-opacity duration-500"
        style={{
          background:
            hasActiveGlow || (focusedMuscle && shapes.some((s) => s.muscle === focusedMuscle))
              ? 'radial-gradient(ellipse at center, rgba(52, 211, 153, 0.24) 0%, rgba(16, 185, 129, 0.08) 46%, rgba(0,0,0,0) 74%)'
              : 'radial-gradient(ellipse at center, rgba(52, 211, 153, 0.09) 0%, rgba(16, 185, 129, 0.03) 48%, rgba(0,0,0,0) 74%)',
        }}
      />

      <svg
        viewBox="0 0 210 436"
        pointerEvents="none"
        className="pointer-events-none relative z-10 h-full max-h-full w-auto max-w-full overflow-visible"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={side === 'front' ? 'Front anatomical muscle map' : 'Back anatomical muscle map'}
      >
        <defs>
          <clipPath id={clipId}>
            <path d={silhouette} />
          </clipPath>

          <filter id={softShadowId} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.1" />
          </filter>

          <filter id={activeFilterId} x="-55%" y="-55%" width="210%" height="210%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="6.5" result="blurWide" />
            <feGaussianBlur in="SourceGraphic" stdDeviation="2.6" result="blurTight" />
            <feMerge>
              <feMergeNode in="blurWide" />
              <feMergeNode in="blurTight" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <linearGradient id={baseGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1f2326" />
            <stop offset="22%" stopColor="#383c41" />
            <stop offset="50%" stopColor="#484d52" />
            <stop offset="78%" stopColor="#363a3f" />
            <stop offset="100%" stopColor="#1d2023" />
          </linearGradient>

          <radialGradient id={headGradId} cx="42%" cy="30%" r="66%">
            <stop offset="0%" stopColor="#9aa0a6" />
            <stop offset="44%" stopColor="#61666c" />
            <stop offset="82%" stopColor="#2e3236" />
            <stop offset="100%" stopColor="#1a1d20" />
          </radialGradient>

          <radialGradient id={muscleGradBaseId} cx="42%" cy="28%" r="74%">
            <stop offset="0%" stopColor="#8b9196" />
            <stop offset="38%" stopColor="#5d6268" />
            <stop offset="74%" stopColor="#32363b" />
            <stop offset="100%" stopColor="#1b1e21" />
          </radialGradient>

          <radialGradient id={kneeGradId} cx="44%" cy="32%" r="66%">
            <stop offset="0%" stopColor="#7c8287" />
            <stop offset="52%" stopColor="#464b50" />
            <stop offset="100%" stopColor="#202326" />
          </radialGradient>

          <radialGradient id={muscleGradEmHiId} cx="44%" cy="34%" r="70%">
            <stop offset="0%" stopColor="#c7fae4" />
            <stop offset="30%" stopColor="#6ee7b7" />
            <stop offset="68%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#0e7b59" />
          </radialGradient>

          <radialGradient id={muscleGradEmLoId} cx="44%" cy="34%" r="72%">
            <stop offset="0%" stopColor="#6ee7b7" />
            <stop offset="45%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#115e46" />
          </radialGradient>
        </defs>

        <path
          d={silhouette}
          fill={`url(#${baseGradId})`}
          stroke="rgba(162, 174, 170, 0.14)"
          strokeWidth="0.7"
        />

        <g clipPath={`url(#${clipId})`}>
          <ellipse cx="105" cy="116" rx="34" ry="44" fill="#141719" opacity="0.28" filter={`url(#${softShadowId})`} />
          <path
            d="M 105 64 L 105 224"
            stroke="#141719"
            strokeWidth="2.8"
            strokeLinecap="round"
            opacity="0.72"
            filter={`url(#${softShadowId})`}
          />

          <ellipse cx="105" cy="34" rx="16.5" ry="22.5" fill={`url(#${headGradId})`} />
          <path
            d="M 96 54 C 96 63, 94 69, 88 73 L 122 73 C 116 69, 114 63, 114 54 Z"
            fill="#565b61"
            opacity="0.9"
          />
          {side === 'front' && (
            <path
              d="M 98 57 L 103.5 74 M 112 57 L 106.5 74"
              stroke="#222529"
              strokeWidth="1.6"
              strokeLinecap="round"
              opacity="0.7"
              filter={`url(#${softShadowId})`}
            />
          )}
          <ellipse cx="105" cy="59" rx="10" ry="6" fill="#1b1e21" opacity="0.4" filter={`url(#${softShadowId})`} />

          {side === 'front' ? (
            <>
              <ellipse cx="86" cy="322" rx="9" ry="10.5" fill={`url(#${kneeGradId})`} />
              <ellipse cx="124" cy="322" rx="9" ry="10.5" fill={`url(#${kneeGradId})`} />
            </>
          ) : (
            <>
              <ellipse cx="87" cy="324" rx="8.5" ry="8" fill="#191c1f" opacity="0.65" filter={`url(#${softShadowId})`} />
              <ellipse cx="123" cy="324" rx="8.5" ry="8" fill="#191c1f" opacity="0.65" filter={`url(#${softShadowId})`} />
            </>
          )}

          <ellipse cx="22" cy="238" rx="10" ry="14" fill={`url(#${kneeGradId})`} opacity="0.62" />
          <ellipse cx="188" cy="238" rx="10" ry="14" fill={`url(#${kneeGradId})`} opacity="0.62" />
          <ellipse cx="86" cy="416" rx="10" ry="9" fill={`url(#${kneeGradId})`} opacity="0.72" />
          <ellipse cx="124" cy="416" rx="10" ry="9" fill={`url(#${kneeGradId})`} opacity="0.72" />

          {[1, -1].map((dir) => (
            <g key={dir} transform={dir === -1 ? 'translate(210 0) scale(-1 1)' : undefined}>
              {shapes.map((s, idx) => (
                <g key={`base-${side}-${dir}-${idx}`}>
                  <path
                    d={s.d}
                    fill="none"
                    stroke="#111417"
                    strokeWidth="3.2"
                    strokeLinejoin="round"
                    opacity="0.88"
                    filter={`url(#${softShadowId})`}
                  />
                  <path
                    d={s.d}
                    fill={`url(#${muscleGradBaseId})`}
                    stroke="#191c1f"
                    strokeWidth="1.05"
                    strokeLinejoin="round"
                    opacity={focusedMuscle && focusedMuscle !== s.muscle ? 0.56 : 0.96}
                    style={{ transition: 'opacity 180ms ease' }}
                  />
                  {s.highlight && (
                    <path
                      d={s.highlight}
                      fill="none"
                      stroke="rgba(220, 226, 230, 0.2)"
                      strokeWidth="3"
                      strokeLinecap="round"
                      filter={`url(#${softShadowId})`}
                    />
                  )}
                </g>
              ))}
            </g>
          ))}
        </g>

        {/* Active luminous emerald glow layer (unclipped so bloom bleeds smoothly) */}
        {[1, -1].map((dir) => (
          <g
            key={`glow-${dir}`}
            transform={dir === -1 ? 'translate(210 0) scale(-1 1)' : undefined}
            pointerEvents="none"
          >
            {shapes.map((s, idx) => {
              const { level, isPrimary, isFocused } = getGlowStrength(s.muscle);
              if (level <= 0.01) return null;
              const shouldPulse = previewMode && !isFocused && !isRestDay;
              const dimmed = Boolean(focusedMuscle && focusedMuscle !== s.muscle);

              return (
                <g
                  key={`active-${side}-${dir}-${idx}`}
                  className={shouldPulse ? 'anatomy-breathe' : undefined}
                  style={{
                    opacity: dimmed ? level * 0.42 : level,
                    transition: 'opacity 200ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  <path
                    d={s.d}
                    fill={isPrimary ? '#34d399' : '#10b981'}
                    opacity={isFocused ? 0.9 : isPrimary ? 0.68 : 0.36}
                    filter={`url(#${activeFilterId})`}
                  />
                  <path
                    d={s.d}
                    fill={`url(#${isPrimary ? muscleGradEmHiId : muscleGradEmLoId})`}
                    stroke={isPrimary ? 'rgba(199, 250, 228, 0.48)' : 'rgba(52, 211, 153, 0.28)'}
                    strokeWidth="0.7"
                    strokeLinejoin="round"
                    opacity={isFocused ? 0.98 : isPrimary ? 0.88 : 0.56}
                  />
                  {s.highlight && (
                    <path
                      d={s.highlight}
                      fill="none"
                      stroke={isPrimary ? 'rgba(232, 255, 245, 0.68)' : 'rgba(110, 231, 183, 0.4)'}
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      filter={`url(#${softShadowId})`}
                    />
                  )}
                </g>
              );
            })}
          </g>
        ))}

      </svg>
    </div>
  );
}

interface HitLayerProps {
  side: 'front' | 'back';
  selectedMuscle: MuscleGroup | null;
  onEnterMuscle: (m: MuscleGroup) => void;
  onLeaveMuscle: (m: MuscleGroup) => void;
  onSelectMuscle: (m: MuscleGroup | null) => void;
}

/**
 * Dedicated non-rotated top-most invisible hit-target SVG layer.
 * Never transforms in 3D, so hovering Biceps/Abs/Chest/Shoulders stays rock-steady.
 */
function AnatomyHitLayer({
  side,
  selectedMuscle,
  onEnterMuscle,
  onLeaveMuscle,
  onSelectMuscle,
}: HitLayerProps) {
  const shapes = side === 'front' ? FRONT_MUSCLES : BACK_MUSCLES;

  return (
    <div className="pointer-events-none relative flex items-center justify-center w-full h-full min-h-0 select-none">
      <svg
        viewBox="0 0 210 436"
        pointerEvents="none"
        className="pointer-events-none h-full max-h-full w-auto max-w-full overflow-visible"
        preserveAspectRatio="xMidYMid meet"
      >
        {[1, -1].map((dir) => (
          <g key={`hit-${dir}`} transform={dir === -1 ? 'translate(210 0) scale(-1 1)' : undefined}>
            {shapes.map((s, idx) => (
              <path
                key={`hit-${side}-${dir}-${idx}`}
                d={s.d}
                data-muscle={s.muscle}
                fill="transparent"
                stroke="transparent"
                strokeWidth="6"
                strokeLinejoin="round"
                pointerEvents="all"
                className="cursor-pointer"
                onMouseEnter={() => onEnterMuscle(s.muscle)}
                onMouseLeave={() => onLeaveMuscle(s.muscle)}
                onPointerEnter={() => onEnterMuscle(s.muscle)}
                onPointerLeave={() => onLeaveMuscle(s.muscle)}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectMuscle(selectedMuscle === s.muscle ? null : s.muscle);
                }}
                aria-label={MUSCLE_LABELS[s.muscle]}
              />
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
}

export function AnatomyViewer({
  muscleVolume,
  muscleRawSets = {},
  musclePrimaryFlags = {},
  compact = false,
  previewMode = false,
  isRestDay = false,
  windowLabel = 'Today',
  selectedMuscle = null,
  onSelectMuscle,
  getTopLiftForMuscle,
  getLastTrainedDateForMuscle,
}: AnatomyViewerProps) {
  const uid = useId().replace(/:/g, '');
  const reduceMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);

  const [hoveredMuscle, setHoveredMuscle] = useState<MuscleGroup | null>(null);
  const [compactSide, setCompactSide] = useState<'front' | 'back'>('front');
  const [mobileSide, setMobileSide] = useState<'front' | 'back'>('front');
  const [localSelected, setLocalSelected] = useState<MuscleGroup | null>(null);
  const [pointerActive, setPointerActive] = useState(false);

  const leaveTimerRef = useRef<number | null>(null);

  const clearLeaveTimer = useCallback(() => {
    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearLeaveTimer, [clearLeaveTimer]);

  const handleMuscleEnter = useCallback(
    (muscle: MuscleGroup) => {
      clearLeaveTimer();
      setHoveredMuscle((prev) => (prev === muscle ? prev : muscle));
    },
    [clearLeaveTimer]
  );

  const handleMuscleLeave = useCallback(
    (muscleId: MuscleGroup) => {
      clearLeaveTimer();
      leaveTimerRef.current = window.setTimeout(() => {
        setHoveredMuscle((prev) => (prev === muscleId ? null : prev));
        leaveTimerRef.current = null;
      }, 100);
    },
    [clearLeaveTimer]
  );

  const effectiveSelected = onSelectMuscle ? selectedMuscle : localSelected;
  const handleSelectMuscle = (m: MuscleGroup | null) => {
    if (onSelectMuscle) onSelectMuscle(m);
    else setLocalSelected(m);
  };

  // GPU-only cursor parallax tracked on the OUTER non-rotated container
  const normX = useMotionValue(0.5);
  const normY = useMotionValue(0.5);

  const smoothX = useSpring(normX, TILT_SPRING);
  const smoothY = useSpring(normY, TILT_SPRING);

  const rotateY = useTransform(smoothX, [0, 1], [-16, 16]);
  const rotateX = useTransform(smoothY, [0, 1], [12, -12]);

  const spotX = useTransform(smoothX, [0, 1], [0, 100]);
  const spotY = useTransform(smoothY, [0, 1], [0, 100]);
  const specularBackground = useMotionTemplate`radial-gradient(260px circle at ${spotX}% ${spotY}%, rgba(243, 241, 236, 0.16) 0%, rgba(110, 231, 183, 0.05) 36%, rgba(0, 0, 0, 0) 70%)`;

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(rect.width, 1)));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(rect.height, 1)));
    normX.set(px);
    normY.set(py);
    if (!pointerActive) setPointerActive(true);
  };

  const onPointerLeave = () => {
    normX.set(0.5);
    normY.set(0.5);
    setPointerActive(false);
    clearLeaveTimer();
    leaveTimerRef.current = window.setTimeout(() => {
      setHoveredMuscle(null);
      leaveTimerRef.current = null;
    }, 100);
  };

  const maxVol = useMemo(
    () => Math.max(1, ...Object.values(muscleVolume).map((v) => v ?? 0)),
    [muscleVolume]
  );

  const focusedMuscle = hoveredMuscle ?? effectiveSelected;
  const focusedSets = focusedMuscle
    ? muscleRawSets[focusedMuscle] ?? muscleVolume[focusedMuscle] ?? 0
    : 0;
  const focusedPr = focusedMuscle && getTopLiftForMuscle ? getTopLiftForMuscle(focusedMuscle) : null;
  const focusedLastDate =
    focusedMuscle && getLastTrainedDateForMuscle ? getLastTrainedDateForMuscle(focusedMuscle) : null;

  const formatSetsText = (n: number) =>
    `${n.toFixed(1).replace(/\.0$/, '')} ${previewMode && !isRestDay && n > 0 ? 'planned' : n === 1 ? 'set' : 'sets'}`;

  // Stably anchored corner frosted tooltip (pointer-events-none, crisp 0.15s fade)
  const renderCornerTooltip = () => (
    <AnimatePresence>
      {hoveredMuscle && (
        <motion.div
          key="corner-hud"
          initial={{ opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 2 }}
          transition={{ duration: 0.15, ease: SILK_EASE }}
          className="pointer-events-none absolute left-2 top-2 z-30 max-w-[210px] rounded-xl border border-[#34d399]/35 bg-[#0a0b0a]/[0.92] px-2.5 py-1.5 shadow-lg text-[11px] leading-snug"
        >
          <div className="flex items-center gap-1.5 font-medium text-[#f3f1ec]">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#34d399]" />
            <span className="truncate">{MUSCLE_LABELS[hoveredMuscle]}</span>
          </div>
          <div className="mt-0.5 text-[10px] text-[#a3a097] tabular-nums">
            {formatSetsText(focusedSets)} ({windowLabel})
            {focusedPr ? ` · PR ${focusedPr.weightKg > 0 ? `${focusedPr.weightKg} kg` : 'BW'} × ${focusedPr.reps}` : ''}
          </div>
          {!compact && focusedLastDate && (
            <div className="mt-0.5 text-[10px] text-[#a3a097]/80 tabular-nums">Last: {focusedLastDate}</div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );

  const stageStyle = {
    perspective: 900,
    transformStyle: 'preserve-3d' as const,
  };

  const tiltStyle = reduceMotion
    ? undefined
    : {
        rotateX,
        rotateY,
        transformStyle: 'preserve-3d' as const,
        willChange: 'transform',
      };

  const specularOverlay = !reduceMotion && (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 rounded-2xl transition-opacity duration-300"
      style={{
        background: specularBackground,
        opacity: pointerActive ? 1 : 0,
        mixBlendMode: 'screen',
      }}
    />
  );

  if (compact) {
    return (
      <div
        ref={stageRef}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        onDoubleClick={() => setCompactSide((s) => (s === 'front' ? 'back' : 'front'))}
        style={stageStyle}
        className="relative flex h-[228px] w-full items-center justify-center rounded-2xl select-none"
      >
        {/* Tilting visual layer — strictly pointer-events-none */}
        <motion.div
          style={tiltStyle}
          className="pointer-events-none relative flex h-full w-full items-center justify-center"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={compactSide}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.18, ease: SILK_EASE }}
              className="pointer-events-none h-full w-full flex items-center justify-center"
            >
              <AnatomyFigureVisual
                side={compactSide}
                uid={`${uid}-compact-${compactSide}`}
                muscleVolume={muscleVolume}
                musclePrimaryFlags={musclePrimaryFlags}
                maxVol={maxVol}
                previewMode={previewMode}
                isRestDay={isRestDay}
                focusedMuscle={focusedMuscle}
              />
            </motion.div>
          </AnimatePresence>
        </motion.div>

        {specularOverlay}

        {/* Non-rotated top-most invisible hit-target SVG layer */}
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <AnatomyHitLayer
            side={compactSide}
            selectedMuscle={effectiveSelected}
            onEnterMuscle={handleMuscleEnter}
            onLeaveMuscle={handleMuscleLeave}
            onSelectMuscle={handleSelectMuscle}
          />
        </div>

        {renderCornerTooltip()}

        {/* Clean toggle pill to flip Front ↔ Back */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setCompactSide((s) => (s === 'front' ? 'back' : 'front'));
          }}
          title="Flip Front / Back"
          className="absolute right-1.5 bottom-1.5 z-30 inline-flex items-center gap-1 rounded-full border border-white/12 bg-[#0a0b0a]/[0.78] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#a3a097] hover:border-white/25 hover:text-[#f3f1ec] transition-colors"
        >
          <RotateCw className="h-2.5 w-2.5" />
          {compactSide}
        </button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-3">
      {/* Mobile Front/Back toggle */}
      <div className="flex justify-center sm:hidden">
        <div className="flex items-center gap-1 rounded-full bg-black/35 border border-white/10 p-1 text-xs">
          {(['front', 'back'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setMobileSide(s)}
              className={`relative rounded-full px-3.5 py-1 capitalize transition-colors ${
                mobileSide === s ? 'text-[#f3f1ec] font-medium' : 'text-[#a3a097]'
              }`}
            >
              {mobileSide === s && (
                <motion.span
                  layoutId={`${uid}-mobile-side`}
                  transition={INDICATOR_SPRING}
                  className="absolute inset-0 rounded-full bg-white/[0.12]"
                />
              )}
              <span className="relative z-10">{s}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Shared 3D perspective stage for cursor-reactive tilt + specular spotlight */}
      <div
        ref={stageRef}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        style={stageStyle}
        className="relative rounded-2xl"
      >
        {/* Desktop & tablet visual layer (tilts in unison, strictly pointer-events-none) */}
        <motion.div
          style={tiltStyle}
          className="pointer-events-none hidden sm:grid sm:grid-cols-2 sm:grid-rows-[minmax(0,1fr)] gap-3 h-[340px] lg:h-[365px] min-h-0 items-center"
        >
          <AnatomyFigureVisual
            side="front"
            uid={`${uid}-d-front`}
            muscleVolume={muscleVolume}
            musclePrimaryFlags={musclePrimaryFlags}
            maxVol={maxVol}
            previewMode={previewMode}
            isRestDay={isRestDay}
            focusedMuscle={focusedMuscle}
          />
          <AnatomyFigureVisual
            side="back"
            uid={`${uid}-d-back`}
            muscleVolume={muscleVolume}
            musclePrimaryFlags={musclePrimaryFlags}
            maxVol={maxVol}
            previewMode={previewMode}
            isRestDay={isRestDay}
            focusedMuscle={focusedMuscle}
          />
        </motion.div>

        {/* Desktop & tablet NON-ROTATED top-most hit-target SVG layer */}
        <div className="pointer-events-none hidden sm:grid sm:grid-cols-2 sm:grid-rows-[minmax(0,1fr)] gap-3 absolute inset-0 z-20 items-center">
          <AnatomyHitLayer
            side="front"
            selectedMuscle={effectiveSelected}
            onEnterMuscle={handleMuscleEnter}
            onLeaveMuscle={handleMuscleLeave}
            onSelectMuscle={handleSelectMuscle}
          />
          <AnatomyHitLayer
            side="back"
            selectedMuscle={effectiveSelected}
            onEnterMuscle={handleMuscleEnter}
            onLeaveMuscle={handleMuscleLeave}
            onSelectMuscle={handleSelectMuscle}
          />
        </div>

        {/* Mobile: Single figure with smooth switch */}
        <div
          className="sm:hidden relative h-[310px] flex items-center justify-center"
          onDoubleClick={() => setMobileSide((s) => (s === 'front' ? 'back' : 'front'))}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={mobileSide}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.18, ease: SILK_EASE }}
              className="pointer-events-none h-full w-full flex items-center justify-center"
            >
              <AnatomyFigureVisual
                side={mobileSide}
                uid={`${uid}-m-${mobileSide}`}
                muscleVolume={muscleVolume}
                musclePrimaryFlags={musclePrimaryFlags}
                maxVol={maxVol}
                previewMode={previewMode}
                isRestDay={isRestDay}
                focusedMuscle={focusedMuscle}
              />
            </motion.div>
          </AnimatePresence>
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
            <AnatomyHitLayer
              side={mobileSide}
              selectedMuscle={effectiveSelected}
              onEnterMuscle={handleMuscleEnter}
              onLeaveMuscle={handleMuscleLeave}
              onSelectMuscle={handleSelectMuscle}
            />
          </div>
        </div>

        {specularOverlay}
        {renderCornerTooltip()}
      </div>

      {/* Subtle Rest & recovery status on rest days */}
      {isRestDay && !focusedMuscle && (
        <p className="text-center text-xs text-[#a3a097]">Rest & recovery</p>
      )}

      {/* Pinned frosted readout when a muscle is clicked/selected (and cursor isn't hovering another) */}
      <AnimatePresence>
        {effectiveSelected && !hoveredMuscle && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.16, ease: SILK_EASE }}
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#34d399]/30 bg-[#0a0b0a]/[0.88] px-3.5 py-2.5 text-xs"
          >
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#34d399]" />
              <span className="font-medium text-[#f3f1ec]">{MUSCLE_LABELS[effectiveSelected]}</span>
              <span className="text-[#a3a097] tabular-nums">
                {formatSetsText(focusedSets)} ({windowLabel})
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px] tabular-nums">
              {focusedLastDate && <span className="text-[#a3a097]">Last: {focusedLastDate}</span>}
              {focusedPr && (
                <span className="text-[#34d399]">
                  PR {focusedPr.weightKg > 0 ? `${focusedPr.weightKg} kg` : 'BW'} × {focusedPr.reps}
                </span>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
