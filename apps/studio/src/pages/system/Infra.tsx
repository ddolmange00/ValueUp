import { KeyRound, Laptop, Server, ShieldCheck } from 'lucide-react'
import { INFRA } from '../../data/ai'
import { Sparkline } from '../../components/charts'
import { Callout, Chip, KV, PageHeader, Panel } from '../../components/ui'

export default function Infra() {
  return (
    <div className="page">
      <PageHeader
        eyebrow={
          <>
            시스템 <Chip tone="warn">시안 데이터 · 서버 연결 전</Chip>
          </>
        }
        title="인프라"
        desc="노트북은 VPN으로 접속만 하고, 데이터·API·계산은 24시간 서버가, 모델 서빙과 배치·학습은 A100 두 장이 나눠 맡습니다."
      />
      <div className="grid g2">
        {INFRA.gpus.map((g) => {
          const used = g.mem.reduce((a, m) => a + m.gb, 0)
          return (
            <Panel key={g.id} title={`${g.id} · ${g.name}`} sub={`온도 ${g.temp}°C · 메모리 ${used.toFixed(1)}/80GB`} actions={<Sparkline values={g.util} />}>
              <div className="stack">
                <div style={{ display: 'flex', height: 18, borderRadius: 4, overflow: 'hidden', background: 'var(--surface-3)' }}>
                  {g.mem.map((m) => (
                    <div key={m.label} style={{ width: `${(m.gb / 80) * 100}%`, background: m.tone }} title={`${m.label} ${m.gb}GB`} />
                  ))}
                </div>
                <div className="chart-legend">
                  {g.mem.map((m) => (
                    <span key={m.label}>
                      <i style={{ background: m.tone }} />
                      {m.label} {m.gb}GB
                    </span>
                  ))}
                </div>
                <div className="divider" />
                <div className="stack tight small">
                  {g.procs.map((p) => (
                    <div key={p} className="row">
                      <Server size={12} className="muted" /> {p}
                    </div>
                  ))}
                </div>
              </div>
            </Panel>
          )
        })}
      </div>
      <Panel flush title="서비스">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>서비스</th>
                <th>호스트</th>
                <th>상태</th>
                <th>비고</th>
              </tr>
            </thead>
            <tbody>
              {INFRA.services.map((s) => (
                <tr key={s.name}>
                  <td className="strong">{s.name}</td>
                  <td className="small">{s.host}</td>
                  <td>
                    <Chip tone={s.status === '정상' ? 'pos' : s.status === '대기' ? 'warn' : 'neutral'}>{s.status}</Chip>
                  </td>
                  <td className="small ink2">{s.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="grid g3">
        <Panel title="접속" actions={<Laptop size={15} className="muted" />}>
          <KV
            items={[
              ['경로', '노트북 → WireGuard VPN → 24h 서버 / GPU 서버'],
              ['인증', 'SSH 키 · 비밀번호 로그인 금지'],
              ['개발', 'VS Code Remote · Jupyter(터널)'],
              ['외부 노출', '없음(포트 직접 개방 금지)'],
            ]}
          />
        </Panel>
        <Panel title="보안·보존" actions={<ShieldCheck size={15} className="muted" />}>
          <KV
            items={[
              ['저장 암호화', '워크스페이스별 키'],
              ['백업', '24h 서버에서 일 1회 스냅샷'],
              ['접근 기록', '모든 조회·실행·내보내기'],
              ['파기', '계약 종료 30일 이내 · 확인서'],
            ]}
          />
        </Panel>
        <Panel title="비밀 관리" actions={<KeyRound size={15} className="muted" />}>
          <KV
            items={[
              ['OpenDART 키', '발급 대기'],
              ['보관', '서버 환경 변수 · 저장소에 넣지 않음'],
              ['교체 주기', '90일'],
            ]}
          />
        </Panel>
      </div>
      <Callout tone="info">
        GPU 메모리 배분은 계획값입니다. 실제 모델이 정해지면 서빙 지연과 동시 요청 수를 측정해 KV 캐시와 배치 크기를 다시 정합니다.
      </Callout>
    </div>
  )
}
