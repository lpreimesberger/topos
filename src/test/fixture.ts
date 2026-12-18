import { readFileSync } from 'node:fs'
import { parseGraph } from '../lib/graph/load'

export function fixtureText(): string {
  return readFileSync('public/samples/bhttpd.graph.json', 'utf8')
}
export function fixtureDoc() {
  return parseGraph(fixtureText())
}
