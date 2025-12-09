// ============================================
// VEHICLES / SHIPS
// ============================================

export interface WikiVehicle {
  uuid: string;
  name: string;
  slug: string;
  manufacturer: {
    name: string;
    code: string;
  };
  focus?: string; // "Combat", "Exploration", "Mining"
  type?: string; // "Ship", "Ground"
  size?: {
    length: number; // meters
    beam: number;
    height: number;
  };
  crew?: {
    min: number;
    max: number;
  };
  cargo_capacity?: number; // SCU
  speed?: {
    scm: number; // m/s
    max: number;
  };
  description?: string;
  production_status?: string; // "flight-ready", "in-concept"
  price?: number; // USD or UEC
}

export interface WikiComponent {
  name: string;
  type: string; // "PowerPlant", "Shield", "Weapon"
  size: number;
  manufacturer?: string;
}

// ============================================
// MANUFACTURERS
// ============================================

export interface WikiManufacturer {
  uuid: string;
  name: string;
  code: string; // "RSI", "AEGS", "DRAK"
  description?: string;
  known_for?: string;
  headquarters?: string;
}

// ============================================
// GALACTAPEDIA (LORE GOLDMINE)
// ============================================

export interface GalactapediaArticle {
  id: string;
  title: string;
  slug: string;
  content?: string; // Full markdown
  excerpt?: string;
  categories?: string[]; // "People", "Locations", "Factions", "Technology"
  related_articles?: string[];
  url?: string;
}

export interface GalactapediaCategory {
  id: string;
  name: string;
  slug: string;
  article_count?: number;
}

// ============================================
// STARMAP
// ============================================

export interface StarSystem {
  id: string;
  code: string; // "STANTON", "PYRO"
  name: string;
  type: string; // "Single Star", "Binary"
  status?: string; // "Available", "In Development"
  affiliation?: string[]; // ["UEE"]
  description?: string;
  star_type?: string;
  size?: string; // AU
}

export interface CelestialObject {
  id: string;
  code: string; // "STANTON.CRUSADER"
  name: string;
  type: string; // "planet", "moon", "station"
  designation?: string; // "Stanton II"
  parent_id?: string;
  parent_name?: string;
  affiliation?: string; // "UEE", "Independent"
  description?: string;
  habitable?: boolean;
  population?: string;
  economy?: string;
  danger_level?: number;
}

// ============================================
// ITEMS
// ============================================

export interface WikiItem {
  uuid: string;
  name: string;
  type: string; // "Weapon", "Armor", "Component"
  sub_type?: string;
  manufacturer?: string;
  size?: number;
  grade?: string; // "A", "B", "C", "D"
  description?: string;
}

// ============================================
// COMM-LINKS
// ============================================

export interface CommLink {
  id: number;
  title: string;
  channel: string; // "Transmission", "Spectrum Dispatch"
  category: string; // "Lore", "Development", "News"
  published_at: string;
  url: string;
  excerpt?: string;
}

// ============================================
// API RESPONSE WRAPPER
// ============================================

export interface ApiResponse<T> {
  data: T;
  meta?: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

// ============================================
// UNIFIED SEARCH
// ============================================

export interface UnifiedSearchResult {
  type: 'vehicle' | 'location' | 'lore' | 'item' | 'manufacturer';
  id: string;
  name: string;
  description?: string;
  data: unknown;
}

