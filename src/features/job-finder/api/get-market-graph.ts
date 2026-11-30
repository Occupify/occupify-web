import type { MarketGraphData } from '../types/graph'

let cachedGraph: MarketGraphData | null = null

export async function fetchMarketGraphData(): Promise<MarketGraphData> {
  if (cachedGraph) return cachedGraph
  const module = await import('../data/vn_market_graph.json')
  const data = (module.default ?? module) as unknown as MarketGraphData
  cachedGraph = data
  return data
}
