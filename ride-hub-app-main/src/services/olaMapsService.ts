/**
 * Unified Ola Maps Service - RideHub App Main (React Native)
 * Centralizes all Geocoding, Reverse Geocoding, Places Autocomplete, and Routing.
 * Reads API key from apiConfig / env with fallback and in-memory caching.
 */

import axios from 'axios';
import { OLA_MAPS_API_KEY } from '../config/apiConfig';

const OLA_MAPS_BASE_URL = 'https://api.olamaps.io';
const API_KEY = OLA_MAPS_API_KEY || 'test_ola_maps_key';

const cache = new Map<string, any>();

/**
 * Autocomplete address suggestions for input query
 */
export async function searchPlaces(query: string): Promise<any[]> {
  if (!query || query.trim().length < 2) return [];
  const q = query.trim().toLowerCase();
  const cacheKey = `auto_${q}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  try {
    const res = await axios.get(`${OLA_MAPS_BASE_URL}/places/v1/autocomplete`, {
      params: { input: query.trim(), api_key: API_KEY },
      timeout: 3500,
    });
    const predictions = res.data?.predictions || [];
    cache.set(cacheKey, predictions);
    return predictions;
  } catch (_) {
    return [];
  }
}

/**
 * Reverse Geocode: Convert GPS lat/lon to human-readable address
 */
export async function reverseGeocode(lat: number, lon: number): Promise<string> {
  const latitude = Number(lat);
  const longitude = Number(lon);
  if (!latitude || !longitude) return 'Selected Location';

  const cacheKey = `rev_${latitude.toFixed(4)}_${longitude.toFixed(4)}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  try {
    const res = await axios.get(`${OLA_MAPS_BASE_URL}/places/v1/reverse-geocode`, {
      params: { latlng: `${latitude},${longitude}`, api_key: API_KEY },
      timeout: 3500,
    });
    const addr = res.data?.results?.[0]?.formatted_address || res.data?.formatted_address;
    if (addr) {
      cache.set(cacheKey, addr);
      return addr;
    }
  } catch (_) {}

  return `Location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
}

/**
 * Get route directions and distance between two points
 */
export async function getDirections(
  originLat: number,
  originLon: number,
  destLat: number,
  destLon: number
): Promise<{ distanceKm: number; durationMins: number; geometry?: any } | null> {
  const oLat = Number(originLat);
  const oLon = Number(originLon);
  const dLat = Number(destLat);
  const dLon = Number(destLon);

  if (!oLat || !oLon || !dLat || !dLon) return null;

  const cacheKey = `route_${oLat.toFixed(4)},${oLon.toFixed(4)}_${dLat.toFixed(4)},${dLon.toFixed(4)}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  try {
    const res = await axios.get(`${OLA_MAPS_BASE_URL}/routing/v1/directions`, {
      params: {
        origin: `${oLat},${oLon}`,
        destination: `${dLat},${dLon}`,
        api_key: API_KEY,
      },
      timeout: 3500,
    });

    const route = res.data?.routes?.[0];
    if (route) {
      const result = {
        distanceKm: parseFloat(((route.legs?.[0]?.distance || route.distance || 0) / 1000).toFixed(2)),
        durationMins: Math.round((route.legs?.[0]?.duration || route.duration || 0) / 60),
        geometry: route.overview_polyline || route.geometry,
      };
      cache.set(cacheKey, result);
      return result;
    }
  } catch (_) {}

  return null;
}

/**
 * HTML Tile Layer for React Native WebViews
 */
export function getOlaMapsTileUrl(): string {
  return `${OLA_MAPS_BASE_URL}/tiles/v1/styles/default-light-standard/{z}/{x}/{y}.png?api_key=${API_KEY}`;
}

export const olaReverseGeocode = reverseGeocode;
export const olaSearchPlaces = searchPlaces;
export const getOlaDirections = getDirections;

