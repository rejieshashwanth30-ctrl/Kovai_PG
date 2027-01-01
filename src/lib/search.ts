import type {
  CollegeLandmark,
  LocationRecord,
  Property,
  SearchFilters,
} from "@/types/domain";
import { getStartingRent } from "@/lib/property-utils";
import { hasShortStayInfo } from "@/lib/property-features";
import { haversineKm } from "./distance";

export const DEFAULT_FILTERS: SearchFilters = {
  query: "",
  area: "",
  collegeId: "",
  maxDistanceKm: null,
  minRent: null,
  maxRent: null,
  types: [],
  sharing: [],
  gender: "",
  facilities: [],
  languages: [],
  foodFilters: [],
  availabilityFilter: "",
  shortStayOnly: false,
  verifiedOnly: false,
  sortBy: "recommended",
};

export interface SearchSuggestion {
  id: string;
  label: string;
  sublabel: string;
  kind: "college" | "area" | "property" | "near_college";
  area?: string;
  collegeId?: string;
  propertyId?: string;
}

export function buildSearchSuggestions(
  rawQuery: string,
  locations: LocationRecord[],
  colleges: CollegeLandmark[],
  properties: Property[]
): SearchSuggestion[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    const popularColleges: SearchSuggestion[] = colleges.slice(0, 3).map((c) => ({
      id: `col-${c.id}`,
      label: c.name,
      sublabel: `Colleges · ${c.area}`,
      kind: "college",
      collegeId: c.id,
      area: c.area,
    }));
    const popularAreas: SearchSuggestion[] = locations.slice(0, 4).map((l) => ({
      id: `area-${l.id}`,
      label: l.name,
      sublabel: `Locality · ${l.pincode}`,
      kind: "area",
      area: l.name,
    }));
    return [...popularColleges, ...popularAreas];
  }

  const results: SearchSuggestion[] = [];

  for (const col of colleges) {
    const matches =
      col.name.toLowerCase().includes(q) ||
      col.shortName.toLowerCase().includes(q) ||
      col.area.toLowerCase().includes(q) ||
      col.aliases.some((alias) => alias.includes(q));
    if (matches) {
      results.push({
        id: `col-${col.id}`,
        label: col.name,
        sublabel: `College in ${col.area}`,
        kind: "college",
        collegeId: col.id,
        area: col.area,
      });
      results.push({
        id: `near-${col.id}`,
        label: `PGs near ${col.shortName}`,
        sublabel: `Within 3 km of ${col.name}`,
        kind: "near_college",
        collegeId: col.id,
        area: col.area,
      });
    }
  }

  for (const loc of locations) {
    if (!loc.active) continue;
    const matches =
      loc.name.toLowerCase().includes(q) ||
      loc.pincode.includes(q) ||
      loc.landmarks.some((lm) => lm.toLowerCase().includes(q));
    if (matches) {
      results.push({
        id: `area-${loc.id}`,
        label: loc.name,
        sublabel: `Coimbatore · ${loc.pincode}`,
        kind: "area",
        area: loc.name,
      });
    }
  }

  for (const prop of properties) {
    if (
      prop.verificationStatus !== "verified" ||
      prop.listingStatus === "paused" ||
      prop.listingStatus === "draft" ||
      prop.listingStatus === "suspended"
    ) {
      continue;
    }
    if (
      prop.name.toLowerCase().includes(q) ||
      prop.location.area.toLowerCase().includes(q) ||
      prop.location.address.toLowerCase().includes(q)
    ) {
      results.push({
        id: `prop-${prop.id}`,
        label: prop.name,
        sublabel: `${prop.type} · ${prop.location.area}`,
        kind: "property",
        propertyId: prop.id,
      });
    }
  }

  const deduped = new Map<string, SearchSuggestion>();
  for (const r of results) {
    if (!deduped.has(r.id)) deduped.set(r.id, r);
  }
  return Array.from(deduped.values()).slice(0, 8);
}

export interface PropertyWithDistance {
  property: Property;
  startingRent: number;
  distanceKm: number | null;
  referenceLabel: string;
}

export function filterAndSortProperties(
  properties: Property[],
  filters: SearchFilters,
  colleges: CollegeLandmark[],
  locations: LocationRecord[],
  userCoords?: { lat: number; lng: number } | null
): PropertyWithDistance[] {
  const selectedCollege = filters.collegeId
    ? colleges.find((c) => c.id === filters.collegeId)
    : undefined;
  const selectedLocation = filters.area
    ? locations.find((l) => l.name.toLowerCase() === filters.area.toLowerCase())
    : undefined;

  const activeProperties = properties.filter(
    (p) => p.listingStatus !== "paused" && p.listingStatus !== "draft" && p.listingStatus !== "suspended"
  );

  const enriched: PropertyWithDistance[] = activeProperties.map((property) => {
    const startingRent = getStartingRent(property);
    let distanceKm: number | null = null;
    let referenceLabel = "";

    if (userCoords && !selectedCollege) {
      distanceKm = haversineKm(property.location.coordinates, userCoords);
      referenceLabel = "your location";
    } else if (selectedCollege) {
      distanceKm = haversineKm(property.location.coordinates, selectedCollege.coordinates);
      referenceLabel = selectedCollege.shortName;
    } else if (property.nearbyColleges[0]) {
      distanceKm = property.nearbyColleges[0].distanceKm;
      referenceLabel = property.nearbyColleges[0].shortName;
    } else if (selectedLocation) {
      distanceKm = haversineKm(property.location.coordinates, selectedLocation.coordinates);
      referenceLabel = selectedLocation.name;
    }

    return { property, startingRent, distanceKm, referenceLabel };
  });

  const q = filters.query.trim().toLowerCase();

  const filtered = enriched.filter(({ property, startingRent, distanceKm }) => {
    if (filters.area && !selectedCollege) {
      const areaMatches = property.location.area.toLowerCase() === filters.area.toLowerCase();
      if (!areaMatches && filters.maxDistanceKm === null) {
        return false;
      }
      if (!areaMatches && selectedLocation) {
        const d = haversineKm(property.location.coordinates, selectedLocation.coordinates);
        if (d > (filters.maxDistanceKm ?? 10)) return false;
      }
    }

    if (q) {
      const matchesCollege = colleges.some(
        (c) =>
          (c.name.toLowerCase().includes(q) ||
            c.shortName.toLowerCase().includes(q) ||
            c.aliases.some((a) => a.includes(q))) &&
          haversineKm(property.location.coordinates, c.coordinates) <= (filters.maxDistanceKm ?? 5)
      );
      const textMatch =
        property.name.toLowerCase().includes(q) ||
        property.location.area.toLowerCase().includes(q) ||
        property.location.address.toLowerCase().includes(q) ||
        property.type.toLowerCase().includes(q) ||
        property.nearbyColleges.some(
          (nc) => nc.collegeName.toLowerCase().includes(q) || nc.shortName.toLowerCase().includes(q)
        );
      if (!textMatch && !matchesCollege) return false;
    }

    if (filters.maxDistanceKm !== null && distanceKm !== null) {
      if (distanceKm > filters.maxDistanceKm) return false;
    }

    if (filters.minRent !== null && startingRent < filters.minRent) return false;
    if (filters.maxRent !== null && startingRent > filters.maxRent) return false;

    if (filters.types.length > 0 && !filters.types.includes(property.type)) {
      return false;
    }

    if (filters.sharing.length > 0) {
      const hasSharing = property.rooms.some((r) => filters.sharing.includes(r.sharing));
      if (!hasSharing) return false;
    }

    if (filters.gender && property.gender !== filters.gender) {
      return false;
    }

    if (filters.facilities.length > 0) {
      const hasAll = filters.facilities.every((f) => property.facilities.includes(f));
      if (!hasAll) return false;
    }

    // Multi-language OR semantics: match if owner/warden speaks ANY selected language
    if (filters.languages.length > 0) {
      const spoken = property.languagesSpoken ?? [];
      if (!filters.languages.some((lang) => spoken.includes(lang))) {
        return false;
      }
    }

    // Food filters: food_available & self_cooking required when selected; dietary & cuisine match-any within group
    if (filters.foodFilters.length > 0) {
      const wantsFood = filters.foodFilters.includes("food_available");
      const wantsSelfCooking = filters.foodFilters.includes("self_cooking");
      const dietarySelected = filters.foodFilters.filter(
        (k) => k === "vegetarian" || k === "non_vegetarian"
      );
      const cuisineSelected = filters.foodFilters.filter(
        (k) => k === "north_indian" || k === "south_indian"
      );

      const isFoodProvided =
        property.foodAvailable === true ||
        (property.foodAvailable == null &&
          (Boolean(property.foodIncluded) || property.facilities.includes("food")));

      if (wantsFood && !isFoodProvided) return false;
      if (wantsSelfCooking && property.selfCookingAllowed !== true) return false;

      if (dietarySelected.length > 0) {
        if (property.foodAvailable === false) return false;
        const propDiet = property.dietaryOptions ?? [];
        const matchDiet = dietarySelected.some((d) =>
          propDiet.includes(d === "vegetarian" ? "VEGETARIAN" : "NON_VEGETARIAN")
        );
        if (!matchDiet) return false;
      }

      if (cuisineSelected.length > 0) {
        if (property.foodAvailable === false) return false;
        const propCuisine = property.foodTypes ?? [];
        const matchCuisine = cuisineSelected.some((c) =>
          propCuisine.includes(c === "north_indian" ? "NORTH_INDIAN" : "SOUTH_INDIAN")
        );
        if (!matchCuisine) return false;
      }
    }

    if (filters.availabilityFilter === "available" && property.availability.status !== "available") {
      return false;
    }
    if (filters.availabilityFilter === "limited" && property.availability.status !== "limited") {
      return false;
    }

    if (filters.shortStayOnly && !hasShortStayInfo(property)) {
      return false;
    }

    if (filters.verifiedOnly && property.verificationStatus !== "verified") {
      return false;
    }

    return true;
  });

  return filtered.sort((a, b) => {
    switch (filters.sortBy) {
      case "distance":
        return (a.distanceKm ?? 999) - (b.distanceKm ?? 999);
      case "rent_asc":
        return a.startingRent - b.startingRent;
      case "rent_desc":
        return b.startingRent - a.startingRent;
      case "updated":
        return (
          new Date(b.property.availability.lastUpdatedAt).getTime() -
          new Date(a.property.availability.lastUpdatedAt).getTime()
        );
      case "rating":
        return (b.property.rating ?? -1) - (a.property.rating ?? -1);
      case "recommended":
      default: {
        // Transparent deterministic ranking: verified first, then available beds, then freshness (no fake scores).
        const av = a.property.verificationStatus === "verified" ? 1 : 0;
        const bv = b.property.verificationStatus === "verified" ? 1 : 0;
        if (av !== bv) return bv - av;
        const aa = a.property.availability.status === "full" ? 0 : 1;
        const ba = b.property.availability.status === "full" ? 0 : 1;
        if (aa !== ba) return ba - aa;
        if (selectedCollege) return (a.distanceKm ?? 999) - (b.distanceKm ?? 999);
        return (
          new Date(b.property.availability.lastUpdatedAt).getTime() -
          new Date(a.property.availability.lastUpdatedAt).getTime()
        );
      }
    }
  });
}

export function countActiveFilters(filters: SearchFilters): number {
  let count = 0;
  if (filters.area) count++;
  if (filters.collegeId) count++;
  if (filters.maxDistanceKm !== null) count++;
  if (filters.minRent !== null || filters.maxRent !== null) count++;
  if (filters.types.length > 0) count += filters.types.length;
  if (filters.sharing.length > 0) count += filters.sharing.length;
  if (filters.gender) count++;
  if (filters.facilities.length > 0) count += filters.facilities.length;
  if (filters.languages.length > 0) count += filters.languages.length;
  if (filters.foodFilters.length > 0) count += filters.foodFilters.length;
  if (filters.availabilityFilter) count++;
  if (filters.shortStayOnly) count++;
  if (filters.verifiedOnly) count++;
  return count;
}
