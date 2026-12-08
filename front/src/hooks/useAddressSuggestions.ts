import { useEffect, useState } from 'react';

// Photon (OpenStreetMap) geocoder: free, CORS-enabled and built for search-as-you-type.
const PHOTON_URL = 'https://photon.komoot.io/api/';
// Bounding box of Peru: west,south,east,north.
const PERU_BBOX = '-81.4,-18.4,-68.6,-0.03';
const MIN_CHARS = 3;
const DEBOUNCE_MS = 350;

interface PhotonFeature {
  properties: {
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    city?: string;
    state?: string;
    countrycode?: string;
  };
}

function formatSuggestion(p: PhotonFeature['properties']): string {
  const street = p.street ? `${p.street}${p.housenumber ? ` ${p.housenumber}` : ''}` : '';
  const parts = [p.name, street, p.district, p.city, p.state].filter(
    (part, i, all): part is string => !!part && all.indexOf(part) === i,
  );
  return parts.join(', ');
}

/**
 * Address suggestions for a free-text field. Returns an empty list while the text is short,
 * while the request is pending, or if the service fails (the user can always type by hand).
 */
export function useAddressSuggestions(query: string): string[] {
  const [suggestions, setSuggestions] = useState<string[]>([]);

  useEffect(() => {
    const text = query.trim();
    if (text.length < MIN_CHARS) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const url = `${PHOTON_URL}?q=${encodeURIComponent(text)}&limit=6&bbox=${PERU_BBOX}`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { features?: PhotonFeature[] };
        const list = (data.features ?? [])
          .filter((f) => !f.properties.countrycode || f.properties.countrycode === 'PE')
          .map((f) => formatSuggestion(f.properties))
          .filter(Boolean);
        setSuggestions(Array.from(new Set(list)));
      } catch {
        if (!controller.signal.aborted) setSuggestions([]);
      }
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return suggestions;
}
