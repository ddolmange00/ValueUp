import { useState } from 'react'
import { POLICY_RULES, PROMPT_VERSIONS, SYSTEM_PROMPT, TOOL_SCHEMAS } from '../../data/ai'
import { Chip, PageHeader, Panel, Tabs } from '../../components/ui'

export default function Policies() {
  const [tab, setTab] = useState<'prompt' | 'tools' | 'rules'>('prompt')
  return (
    <div className="page">
      <PageHeader
        eyebrow="AI 엔진"
        title="프롬프트·정책"
        desc="모델에게 주는 지시, 호출할 수 있는 함수, 출력에 걸리는 규칙입니다. 모두 버전으로 관리하고 리포트·추적에 어떤 버전을 썼는지 남깁니다."
        meta={
          <>
            <span>system prompt v0.3</span>
            <span>tool schema v0.2</span>
            <span>policy rules {POLICY_RULES.length}</span>
          </>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'prompt', label: '시스템 프롬프트' },
          { id: 'tools', label: '툴 스키마' },
          { id: 'rules', label: '정책 규칙', count: POLICY_RULES.length },
        ]}
      />
      {tab === 'prompt' && (
        <div className="grid g-8-4">
          <Panel title="system v0.3" sub="워크스페이스 설정에서 고정">
            <pre className="code" style={{ whiteSpace: 'pre-wrap' }}>
              {SYSTEM_PROMPT}
            </pre>
          </Panel>
          <Panel flush title="변경 이력">
            <div className="list">
              {PROMPT_VERSIONS.map((v) => (
                <div key={v.v} className="list-item" style={{ gridTemplateColumns: 'auto minmax(0,1fr)' }}>
                  <Chip mono outline>
                    {v.v}
                  </Chip>
                  <div>
                    <div className="t">{v.change}</div>
                    <div className="s">
                      {v.at} · {v.by}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}
      {tab === 'tools' && (
        <Panel title="툴 스키마" sub="플래너가 호출할 수 있는 함수 · 결과에는 항상 run_id 또는 source_id가 붙는다">
          <pre className="code">{TOOL_SCHEMAS}</pre>
        </Panel>
      )}
      {tab === 'rules' && (
        <Panel flush title="정책 규칙">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>규칙</th>
                  <th>적용 단계</th>
                  <th>조치</th>
                </tr>
              </thead>
              <tbody>
                {POLICY_RULES.map((r) => (
                  <tr key={r.id}>
                    <td className="mono small nowrap">{r.id}</td>
                    <td className="strong">{r.rule}</td>
                    <td className="small">{r.stage}</td>
                    <td className="small ink2">{r.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  )
}
