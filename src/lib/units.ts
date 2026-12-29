import type { UnitSystem } from '../types';

const KG_TO_LB = 2.20462;
const ML_TO_OZ = 0.033814;

export function displayWeight(kg: number, unit: UnitSystem, decimals = 1): string {
  if (unit === 'imperial') {
    return `${(kg * KG_TO_LB).toFixed(decimals)} lb`;
  }
  const rounded = Number.isInteger(kg) ? String(kg) : kg.toFixed(decimals).replace(/\.0$/, '');
  return `${rounded} kg`;
}

export function weightValue(kg: number, unit: UnitSystem): number {
  if (unit === 'imperial') {
    return Math.round(kg * KG_TO_LB * 10) / 10;
  }
  return Math.round(kg * 10) / 10;
}

export function weightUnitLabel(unit: UnitSystem): string {
  return unit === 'imperial' ? 'lb' : 'kg';
}

export function displayVolumeKg(volumeKg: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    return `${Math.round(volumeKg * KG_TO_LB).toLocaleString()} lb`;
  }
  return `${Math.round(volumeKg).toLocaleString()} kg`;
}

export function displayWater(ml: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    return `${Math.round(ml * ML_TO_OZ)} oz`;
  }
  return `${ml} ml`;
}

export function displayWaterCompact(ml: number, targetMl: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    return `${Math.round(ml * ML_TO_OZ)} / ${Math.round(targetMl * ML_TO_OZ)} oz`;
  }
  return `${ml} of ${targetMl} ml`;
}

export function displayWaterLiters(ml: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    return `${Math.round(ml * ML_TO_OZ)} oz`;
  }
  return `${(ml / 1000).toFixed(2).replace(/\.00$/, '')} L`;
}
