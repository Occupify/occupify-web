import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { fetchMarketGraphData } from '../api/get-market-graph'
import { indexMarketGraph, type IndexedMarketGraph } from '../api/graph-utils'
import type { MarketGraphData } from '../types/graph'

export function useMarketGraph() {
  const query = useQuery<MarketGraphData>({
    queryKey: ['market-graph-data'],
    queryFn: fetchMarketGraphData,
    staleTime: 1000 * 60 * 30, // 30 minutes
    gcTime: 1000 * 60 * 60,
  })

  const indexed: IndexedMarketGraph | null = useMemo(() => {
    if (!query.data) return null
    return indexMarketGraph(query.data)
  }, [query.data])

  return {
    ...query,
    indexed,
  }
}
