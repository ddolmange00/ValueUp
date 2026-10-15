import { HashRouter, MemoryRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell, WorkspaceSync } from './app/AppShell'
import { ShellProvider } from './app/context'
import AgmCompare from './pages/agm/Compare'
import AgmEngine from './pages/agm/Engine'
import AgmOverview from './pages/agm/Overview'
import AgmBattery from './pages/agm/Battery'
import AgmPlan from './pages/agm/Plan'
import AgmProcess from './pages/agm/Process'
import AgmRisks from './pages/agm/Risks'
import AgmTree from './pages/agm/Tree'
import Audit from './pages/Audit'
import Claims from './pages/Claims'
import Diagnostics from './pages/Diagnostics'
import Documents from './pages/Documents'
import Engagements from './pages/Engagements'
import Financials from './pages/Financials'
import Home from './pages/Home'
import Hypotheses from './pages/Hypotheses'
import Ontology from './pages/Ontology'
import Pipeline from './pages/Pipeline'
import Report from './pages/Report'
import RunDetail from './pages/RunDetail'
import Scenarios from './pages/Scenarios'
import Settings from './pages/Settings'
import Sources from './pages/Sources'
import Evals from './pages/ai/Evals'
import Models from './pages/ai/Models'
import Policies from './pages/ai/Policies'
import Runtime from './pages/ai/Runtime'
import Traces from './pages/ai/Traces'
import Training from './pages/ai/Training'
import Infra from './pages/system/Infra'

// Hash routing keeps the single-file preview working from disk. When that preview is embedded
// as an about:srcdoc or blob: frame (showcase/blueprint.html), react-router cannot build URLs
// from window.location, so routes are kept in memory there instead.
const Router = /^(about|blob):$/.test(window.location.protocol) ? MemoryRouter : HashRouter

export default function App() {
  return (
    <ShellProvider>
      <Router>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<Engagements />} />
            <Route path="w/:wid" element={<WorkspaceSync />}>
              <Route index element={<Home />} />
              <Route path="sources" element={<Sources />} />
              <Route path="financials" element={<Financials />} />
              <Route path="documents" element={<Documents />} />
              <Route path="pipeline" element={<Pipeline />} />
              <Route path="claims" element={<Claims />} />
              <Route path="ontology" element={<Ontology />} />
              <Route path="diagnostics" element={<Diagnostics />} />
              <Route path="hypotheses" element={<Hypotheses />} />
              <Route path="scenarios" element={<Scenarios />} />
              <Route path="runs/:runId" element={<RunDetail />} />
              <Route path="agm" element={<AgmOverview />} />
              <Route path="agm/tree" element={<AgmTree />} />
              <Route path="agm/engine" element={<AgmEngine />} />
              <Route path="agm/compare" element={<AgmCompare />} />
              <Route path="agm/risks" element={<AgmRisks />} />
              <Route path="agm/battery" element={<AgmBattery />} />
              <Route path="agm/process" element={<AgmProcess />} />
              <Route path="agm/plan" element={<AgmPlan />} />
              <Route path="agm/pledges" element={<Navigate to="../agm/plan" replace />} />
              <Route path="report" element={<Report />} />
              <Route path="audit" element={<Audit />} />
              <Route path="settings" element={<Settings />} />
            </Route>
            <Route path="ai/runtime" element={<Runtime />} />
            <Route path="ai/traces" element={<Traces />} />
            <Route path="ai/models" element={<Models />} />
            <Route path="ai/evals" element={<Evals />} />
            <Route path="ai/training" element={<Training />} />
            <Route path="ai/policies" element={<Policies />} />
            <Route path="system/infra" element={<Infra />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Router>
    </ShellProvider>
  )
}
