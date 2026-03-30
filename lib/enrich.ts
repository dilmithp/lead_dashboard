const API_KEY = process.env.GOOGLE_PLACES_API_KEY;
const PLACE_DETAILS_URL = "https://maps.googleapis.com/maps/api/place/details/json";

export async function enrichBranch(placeId: string) {
  if (!API_KEY) return null;
  if (!placeId) return null;

  // We omit the fields parameter to fetch ALL available data from Google Places Detail API
  const url = `${PLACE_DETAILS_URL}?place_id=${encodeURIComponent(placeId)}&key=${API_KEY}`;

  const res = await fetch(url);
  const data = await res.json();

  if (data.status !== "OK") {
    console.error("Place Details error:", data.status, data.error_message);
    return null;
  }

  const r = data.result;

  const weekdayText: string[] = r.opening_hours?.weekday_text || [];
  const openNow = r.opening_hours?.open_now;
  const hours =
    weekdayText.length > 0
      ? weekdayText.join(" | ")
      : openNow === true
        ? "Open now"
        : openNow === false
          ? "Closed now"
          : "";

  return {
    address: r.formatted_address || "",
    phone: r.formatted_phone_number || "",
    website: r.website || "",
    hours,
    rating: r.rating ? String(r.rating) : "",
    mapsUrl: r.url || "",  // the real Google Maps URL for this specific branch
    rawData: r, // Return the entire google payload
    lat: r.geometry?.location?.lat ? String(r.geometry.location.lat) : undefined,
    lng: r.geometry?.location?.lng ? String(r.geometry.location.lng) : undefined,
  };
}
