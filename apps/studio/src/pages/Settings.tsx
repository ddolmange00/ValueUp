import { Lock, ShieldCheck } from 'lucide-react'
import { useShell } from '../app/context'
import { Avatar, Button, Callout, Chip, KV, PageHeader, Panel, Toggle } from '../components/ui'

const PERMS = ['조회', '편집', '실행', '리포트 승인', '내보내기', '고객 자료 접근']
const ROLE_PERMS: Record<string, boolean[]> = {
  '총괄 파트너': [true, true, true, true, true, true],
  매니저: [true, true, true, false, true, true],
  '애널리스트 · 재무': [true, true, true, false, false, true],
  '애널리스트 · 데이터': [true, true, true, false, false, true],
  '품질 검토': [true, false, false, true, false, false],
}

export default function Settings() {
  const { workspace } = useShell()
  const isKz = workspace.id === 'kz'
  return (
    <div className="page">
      <PageHeader eyebrow={<span className="mono">{workspace.code}</span>} title="워크스페이스 설정" desc="의뢰자 고지, 독립성, 데이터 격리, 권한, 모델 사용 범위를 워크스페이스 단위로 고정합니다." />
      <div className="grid g2">
        <Panel title="엔게이지먼트">
          <div className="stack">
            <div className="field">
              <label>이름</label>
              <input className="input" defaultValue={workspace.name} disabled />
            </div>
            <div className="field">
              <label>분석 대상</label>
              <input className="input" defaultValue={workspace.target} disabled />
            </div>
            <div className="field">
              <label>목적</label>
              <textarea className="input" rows={3} defaultValue={workspace.purpose} disabled />
            </div>
            <div className="tiny muted">변경은 총괄 파트너 권한이 필요하며 감사 추적에 남습니다.</div>
          </div>
        </Panel>
        <Panel title="의뢰자·목적 고지" actions={<Chip tone="pos">서명 완료 · JK · 2026.10.12</Chip>}>
          <div className="stack">
            <KV
              items={[
                ['의뢰자', workspace.client],
                ['관계', workspace.clientRelation],
                ['표기 위치', '리포트 표지, 각 장 첫머리, 대시보드 상단, 내보내기 파일 머리글'],
              ]}
            />
            <Callout tone={isKz ? 'warn' : 'info'}>
              의뢰자에게 불리한 결과도 같은 방법론과 형식으로 보고한다. 결과물은 경영 개선 분석이며 증권 매매를 권하지 않는다.
            </Callout>
          </div>
        </Panel>
      </div>
      <div className="grid g2">
        <Panel title="데이터 격리·보존" sub="계약 이후 고객 비공개 자료에 적용">
          <div className="stack">
            {[
              ['고객 자료를 모델 학습에 사용', false, true, '잠금 · 계약서 조항과 연동'],
              ['워크스페이스 전용 저장소·인덱스', true, true, `tenant/${workspace.code.toLowerCase()}`],
              ['저장 시 암호화(AES-256)', true, true, '키는 워크스페이스별 분리'],
              ['외부 API로 고객 자료 전송', false, true, '로컬 모델만 사용'],
              ['계약 종료 시 파기(인덱스·캐시·어댑터 포함)', true, false, '종료 후 30일 이내 · 파기 확인서 발행'],
            ].map(([label, on, locked, note]) => (
              <div key={label as string} className="row between" style={{ alignItems: 'flex-start' }}>
                <div>
                  <div className="row small strong" style={{ gap: 6 }}>
                    {label as string}
                    {locked && <Lock size={11} className="muted" />}
                  </div>
                  <div className="tiny muted">{note as string}</div>
                </div>
                <Toggle label={label as string} on={on as boolean} disabled />
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="모델 사용 범위" sub="이 워크스페이스에서 허용된 모델과 버전">
          <KV
            items={[
              ['메인 어시스턴트', <span>후보 평가 중 <Chip tone="warn">라이선스 검토</Chip></span>],
              ['어댑터', 'adp-tools v0 · adp-composer-ko v0 (학습 전)'],
              ['프롬프트', 'system v0.3 (고정)'],
              ['검증기', 'verifier-0.2.0 · 차단 시 재작성 2회'],
              ['임베딩·리랭커', '평가 세트 결과로 확정'],
              ['외부 LLM', <span className="neg">비허용</span>],
            ]}
          />
        </Panel>
      </div>
      <Panel flush title="팀과 권한" sub={`${workspace.members.length}명`} actions={<Button size="sm" disabled>초대</Button>}>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>구성원</th>
                <th>범위</th>
                {PERMS.map((p) => (
                  <th key={p} style={{ textAlign: 'center' }}>
                    {p}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {workspace.members.map((m) => (
                <tr key={m.initials}>
                  <td>
                    <div className="row">
                      <Avatar initials={m.initials} />
                      <span className="strong">{m.role}</span>
                    </div>
                  </td>
                  <td className="small ink2">{m.scope}</td>
                  {ROLE_PERMS[m.role].map((ok, i) => (
                    <td key={i} style={{ textAlign: 'center' }} className={ok ? 'pos' : 'faint'}>
                      {ok ? '●' : '–'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="보관·삭제">
        <div className="row between wrap">
          <div className="small ink2">
            <ShieldCheck size={13} /> 보관 처리하면 편집이 막히고 감사 추적은 유지됩니다. 삭제는 파트너 2인 승인이 필요합니다.
          </div>
          <div className="row">
            <Button disabled>보관</Button>
            <Button disabled>삭제 요청</Button>
          </div>
        </div>
      </Panel>
    </div>
  )
}
