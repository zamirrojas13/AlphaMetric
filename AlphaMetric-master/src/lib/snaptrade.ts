import { Snaptrade } from 'snaptrade-typescript-sdk'

let _client: Snaptrade | null = null

export function getSnaptradeClient(): Snaptrade {
  if (!_client) {
    _client = new Snaptrade({
      clientId:    process.env.SNAPTRADE_CLIENT_ID    ?? '',
      consumerKey: process.env.SNAPTRADE_CONSUMER_KEY ?? '',
    })
  }
  return _client
}