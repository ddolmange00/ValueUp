// Shared lever state for the AGM pages: the engine, comparison, risk and pledge screens read one scenario.
import { useSyncExternalStore } from 'react'
import { agmPack } from '../data/agm'
import { dataOf, defaults, type AgmState } from '../engine/rim'

const KEY = 'valueup.agm.v1'
export const agmData = dataOf(agmPack)
export const agmDefaults = defaults(agmPack)

interface Store {
  state: AgmState
  preset: string | null
  plans: Record<'co' | 'mbk', AgmState>
}

function initial(): Store {
  const fresh: Store = {
    state: { ...agmDefaults },
    preset: 'base',
    plans: { co: { ...agmPack.plans.co.set }, mbk: { ...agmPack.plans.mbk.set } },
  }
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return fresh
    const saved = JSON.parse(raw) as Partial<Store>
    return {
      state: { ...fresh.state, ...saved.state },
      preset: saved.preset ?? null,
      plans: { co: { ...fresh.plans.co, ...saved.plans?.co }, mbk: { ...fresh.plans.mbk, ...saved.plans?.mbk } },
    }
  } catch {
    return fresh
  }
}

let store = initial()
const subs = new Set<() => void>()

function set(next: Store) {
  store = next
  try {
    localStorage.setItem(KEY, JSON.stringify(store))
  } catch {
    /* storage unavailable: keep in memory */
  }
  subs.forEach((f) => f())
}

export const agmActions = {
  setLever(id: string, v: number) {
    set({ ...store, state: { ...store.state, [id]: v }, preset: null })
  },
  replace(state: AgmState, preset: string | null = null) {
    set({ ...store, state: { ...state }, preset })
  },
  applyPreset(id: string) {
    const p = agmPack.presets.find((x) => x.id === id)
    if (p) set({ ...store, state: { ...agmDefaults, ...p.set }, preset: id })
  },
  setPlan(plan: 'co' | 'mbk', k: string, v: number) {
    set({ ...store, plans: { ...store.plans, [plan]: { ...store.plans[plan], [k]: v } } })
  },
  resetPlans() {
    set({ ...store, plans: { co: { ...agmPack.plans.co.set }, mbk: { ...agmPack.plans.mbk.set } } })
  },
}

export function useAgm(): Store {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => store,
  )
}
