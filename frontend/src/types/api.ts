/** Типы данных повторяют контракты FastAPI. TypeScript ловит ошибки до запуска. */
export interface Complex {
  id: number
  city: string
  name: string
  developer: string
  district: string
  class_name: 'бизнес' | 'премиум' | string
  handover: string
  property_format: string
  details_url: string
  class_source_url: string
  notes: string
  price_rub_m2: number
  reference_total_rub: number | null
  reference_area_sqm: number | null
  price_basis: string
  price_source_url: string
  source_snapshot: string
  checked_on: string
}

export interface CityStat {
  city: string
  count: number
  median_price_rub_m2: number
  min_price_rub_m2: number
  max_price_rub_m2: number
}

export interface Stats {
  total_complexes: number
  total_cities: number
  last_checked_on: string | null
  cities: CityStat[]
}

export interface Recommendation {
  complex: Complex
  estimated_total_rub: number
  budget_difference_rub: number
  within_budget: boolean
  budget_usage_percent: number
}

export interface RecommendationResponse {
  city: string
  budget_rub: number
  area_sqm: number
  results: Recommendation[]
  affordable_count: number
  message: string
}

export interface PriceObservation {
  id: number
  price_rub_m2: number
  price_basis: string
  reference_total_rub: number | null
  reference_area_sqm: number | null
  source_url: string
  source_snapshot: string
  checked_on: string
  is_current: boolean
}


export interface CompareResponse {
  budget_rub: number
  area_sqm: number
  results: Recommendation[]
  cheapest_id: number
}
