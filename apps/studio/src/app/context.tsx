import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { getWorkspace, type Workspace, type WorkspaceId } from '../data/workspaces'

interface ShellState {
  workspace: Workspace
  setWorkspaceId: (id: WorkspaceId) => void
  copilotOpen: boolean
  setCopilotOpen: (v: boolean) => void
  theme: 'light' | 'dark' | 'system'
  setTheme: (t: 'light' | 'dark' | 'system') => void
}

const Ctx = createContext<ShellState | null>(null)

function load<T extends string>(key: string, fallback: T): T {
  try {
    return (localStorage.getItem(key) as T) || fallback
  } catch {
    return fallback
  }
}

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* storage unavailable: keep in memory only */
  }
}

export function ShellProvider({ children }: { children: ReactNode }) {
  const [wid, setWid] = useState<WorkspaceId>(() => load<WorkspaceId>('vu.workspace', 'kz'))
  const [copilotOpen, setCopilotOpen] = useState(false)
  const [theme, setThemeState] = useState<'light' | 'dark' | 'system'>(() => load('vu.theme', 'system'))

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'system') delete root.dataset.theme
    else root.dataset.theme = theme
  }, [theme])

  const value: ShellState = {
    workspace: getWorkspace(wid),
    setWorkspaceId: (id) => {
      setWid(id)
      save('vu.workspace', id)
    },
    copilotOpen,
    setCopilotOpen,
    theme,
    setTheme: (t) => {
      setThemeState(t)
      save('vu.theme', t)
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useShell(): ShellState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useShell outside ShellProvider')
  return v
}
