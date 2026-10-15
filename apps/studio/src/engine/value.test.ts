import { describe, expect, it } from 'vitest'
import base from '../data/contracts/demo-s1-base.json'
import vectors from '../data/contracts/engine-vectors.json'
import type { BaseCase } from '../domain/types'
import { evaluate, type EvalOptions, type Levers } from './value'

// The Python engine writes these vectors (services/scripts/build_fixtures.py).
// Any drift between the two implementations fails here.
describe('evaluate() matches the Python engine', () => {
  for (const [i, v] of vectors.vectors.entries()) {
    it(`vector ${i}`, () => {
      const snap = evaluate(base as unknown as BaseCase, v.levers as Levers, v.kwargs as EvalOptions)
      for (const [key, expected] of Object.entries(v.expected)) {
        const got = snap[key as keyof typeof snap] as number
        expect(got).toBeCloseTo(expected as number, 6)
      }
    })
  }
})
