const API_KEY = process.env.GOOGLE_PLACES_API_KEY;
const GEOCODE_URL = "https://maps.googleapis.com/maps/api/geocode/json";
const NEARBY_SEARCH_URL = "https://maps.googleapis.com/maps/api/place/nearbysearch/json";

// Human-readable labels for Google Place types
const TYPE_LABELS: Record<string, string> = {
  restaurant: "Restaurant", food: "Food", bar: "Bar", cafe: "Café",
  lodging: "Hotel", store: "Retail Store", clothing_store: "Clothing",
  grocery_or_supermarket: "Supermarket", supermarket: "Supermarket",
  beauty_salon: "Beauty Salon", hair_care: "Hair Care", spa: "Spa",
  gym: "Gym", health: "Health", hospital: "Hospital", pharmacy: "Pharmacy",
  doctor: "Doctor", dentist: "Dentist", lawyer: "Lawyer",
  accounting: "Accounting", bank: "Bank", finance: "Finance",
  car_repair: "Auto Repair", car_dealer: "Car Dealer", gas_station: "Gas Station",
  plumber: "Plumber", electrician: "Electrician", painter: "Painter",
  general_contractor: "Contractor", locksmith: "Locksmith",
  real_estate_agency: "Real Estate", travel_agency: "Travel Agency",
  school: "School", university: "University",
  bakery: "Bakery", meal_takeaway: "Takeaway", night_club: "Night Club",
  shopping_mall: "Shopping Mall", electronics_store: "Electronics",
  furniture_store: "Furniture", hardware_store: "Hardware",
  florist: "Florist", pet_store: "Pet Store", shoe_store: "Shoe Store",
  book_store: "Bookstore", jewelry_store: "Jewelry",
};

function formatTypes(types: string[]): string[] {
  const labels = types
    .map((t) => TYPE_LABELS[t])
    .filter(Boolean);

  const uniqueLabels = Array.from(new Set(labels)).slice(0, 3);
  return uniqueLabels.length > 0 ? uniqueLabels : ["Business"];
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function getCityBoundingBox(location: string) {
  const url = `${GEOCODE_URL}?address=${encodeURIComponent(location)}&key=${API_KEY}`;
  const res = await fetch(url);
  const data = await res.json();

  if (data.status === "OK" && data.results.length > 0) {
    const geometry = data.results[0].geometry;
    if (geometry.viewport) {
      return geometry.viewport; // { northeast: { lat, lng }, southwest: { lat, lng } }
    } else if (geometry.bounds) {
      return geometry.bounds;
    }
    // Fallback if no viewport/bounds, just return small box around center
    const loc = geometry.location;
    return {
      northeast: { lat: loc.lat + 0.02, lng: loc.lng + 0.02 },
      southwest: { lat: loc.lat - 0.02, lng: loc.lng - 0.02 },
    };
  }
  throw new Error(`Geocoding failed for ${location}`);
}

function generateGrid(viewport: any, radiusMeters: number) {
  const { northeast, southwest } = viewport;

  // A rough distance step to ensure overlapping coverage (e.g. radius * 1.2)
  const stepMeters = radiusMeters * 1.2;
  const latStep = stepMeters / 111320;

  const latStart = southwest.lat;
  const latEnd = northeast.lat;
  const lngStart = southwest.lng;
  const lngEnd = northeast.lng;

  const points = [];
  const avgLat = (latStart + latEnd) / 2;
  // Convert average latitude to radians
  const lngStep = stepMeters / (111320 * Math.cos((avgLat * Math.PI) / 180));

  for (let lat = latStart; lat <= latEnd; lat += latStep) {
    for (let lng = lngStart; lng <= lngEnd; lng += lngStep) {
      points.push({ lat, lng });
    }
  }
  return points;
}

async function searchGridPoint(lat: number, lng: number, radius: number): Promise<any[]> {
  const results: any[] = [];
  let pageToken: string | undefined = undefined;

  for (let i = 0; i < 3; i++) { // Max 3 pages per location (60 results total)
    let url = `${NEARBY_SEARCH_URL}?location=${lat},${lng}&radius=${radius}&key=${API_KEY}`;
    if (pageToken) {
      url = `${NEARBY_SEARCH_URL}?pagetoken=${pageToken}&key=${API_KEY}`;
      // Google requires a short delay before a next_page_token becomes valid
      await sleep(2000);
    }

    const res = await fetch(url);
    const data = await res.json();

    if (data.status === "OK") {
      results.push(...(data.results || []));
      pageToken = data.next_page_token;
      if (!pageToken) break; // No more pages
    } else if (data.status === "INVALID_REQUEST" && pageToken) {
      // Sometimes page token isn't ready immediately, wait and retry
      await sleep(2000);
      i--;
      continue;
    } else {
      console.warn(`Grid point search failed/completed with status: ${data.status}`);
      break;
    }
  }
  return results;
}

export async function findBusinessLeadsStream(
  _unusedBusinessType: string, 
  location: string, 
  onProgress?: (msg: any) => void
) {
  if (!API_KEY) throw new Error("GOOGLE_PLACES_API_KEY is not set");
  if (!location) throw new Error("Location is required");

  // 1. Geocoding
  console.log(`Geocoding city: ${location}`);
  const viewport = await getCityBoundingBox(location);

  // 2. Grid Generation (e.g. 1000m radius gives a nice grid cell)
  const radius = 1000;
  const gridPoints = generateGrid(viewport, radius);

  // Cap the grid to avoid insane timeouts/costs if the user enters a huge state/country
  const cappedGrid = gridPoints.slice(0, 300);
  console.log(`Generated ${cappedGrid.length} grid points for ${location}`);

  if (onProgress) {
    onProgress({ type: "grid", gridCount: cappedGrid.length, viewport, searchRadius: radius, gridPoints: cappedGrid });
  }

  // 3 & 4. Nearby Search Loop with Pagination and Rate Limiting
  const allResults = [];
  for (let i = 0; i < cappedGrid.length; i++) {
    const point = cappedGrid[i];
    console.log(`Searching grid point ${i + 1}/${cappedGrid.length}...`);

    // Catch everything in the tiny circle (no keyword or type set)
    const pointResults = await searchGridPoint(point.lat, point.lng, radius);
    allResults.push(...pointResults);

    if (onProgress) {
      onProgress({ type: "progress", current: i + 1, total: cappedGrid.length });
    }

    // Rate Limiting: Delay between grid point requests (e.g., 200ms)
    await sleep(200);
  }

  // 5. Deduplication
  const uniquePlacesMap = new Map();
  for (const place of allResults) {
    if (place.place_id && !uniquePlacesMap.has(place.place_id)) {
      uniquePlacesMap.set(place.place_id, place);
    }
  }

  const uniqueResults = Array.from(uniquePlacesMap.values());
  console.log(`Total unique businesses found: ${uniqueResults.length}`);

  // Format the results for the frontend
  const leads = uniqueResults.map((place: any, index: number) => {
    const openNow = place.opening_hours?.open_now;
    const hours =
      openNow === true ? "Open now" : openNow === false ? "Closed now" : "";

    return {
      id: index + 1,
      placeId: place.place_id,
      name: place.name,
      types: formatTypes(place.types || []),
      rawTypes: place.types || [],
      address: place.vicinity || place.formatted_address || "",
      lat: place.geometry?.location?.lat ? String(place.geometry.location.lat) : "",
      lng: place.geometry?.location?.lng ? String(place.geometry.location.lng) : "",
      phone: "",
      rating: place.rating ? String(place.rating) : "",
      reviewCount: place.user_ratings_total || 0,
      hours,
      website: "",
      mapsUrl: `https://www.google.com/maps/place/?q=place_id:${place.place_id}`,
      priceLevel: place.price_level ?? null,
      enriched: false,
    };
  });

  const finalResult = {
    leads,
    gridPoints: cappedGrid,
    viewport,
    searchRadius: radius
  };

  if (onProgress) {
    onProgress({ type: "done", data: finalResult });
  }

  return finalResult;
}

export async function findBusinessLeads(businessType: string, location: string) {
  return findBusinessLeadsStream(businessType, location);
}
