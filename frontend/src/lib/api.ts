import type { CompareResponse, Complex, PriceObservation, RecommendationResponse, Stats } from '../types/api'

const API_ROOT = '/api'

/** Единая функция запросов: добавляет понятную ошибку, если backend недоступен. */
async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_ROOT}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options?.headers },
  })

  if (!response.ok) {
    let message = `Ошибка API: ${response.status}`
    try {
      const body = await response.json()
      message = typeof body.detail === 'string' ? body.detail : message
    } catch {
      // Если сервер вернул не JSON, используем общий статус ответа.
    }
    throw new Error(message)
  }

  return response.json() as Promise<T>
}

export interface ComplexFilters {
  city?: string
  class_name?: string
  property_format?: string
  search?: string
  sort_by?: string
}

export function getStats() {
  return request<Stats>('/stats')
}

export function getComplexes(filters: ComplexFilters = {}) {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.set(key, value)
  })
  return request<Complex[]>(`/complexes?${params.toString()}`)
}

export function getComplex(id: number) {
  return request<Complex>(`/complexes/${id}`)
}

export function getPriceHistory(id: number) {
  return request<PriceObservation[]>(`/complexes/${id}/prices`)
}

export interface RecommendationQuery {
  city: string
  budget_rub: number
  area_sqm: number
  class_name?: string
  property_format?: string
  limit?: number
}

export function getRecommendations(query: RecommendationQuery) {
  const params = new URLSearchParams()
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value))
  })
  return request<RecommendationResponse>(`/recommendations?${params.toString()}`)
}


export function compareComplexes(query: { ids: number[]; budget_rub: number; area_sqm: number }) {
  return request<CompareResponse>('/compare', {
    method: 'POST',
    body: JSON.stringify(query),
  })
}
