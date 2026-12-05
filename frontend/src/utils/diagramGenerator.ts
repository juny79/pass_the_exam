import { KeyTopic } from '../types/exam';

/**
 * Mermaid 노드 라벨 내부에서 파서 오류를 일으킬 수 있는 특수문자를 안전하게 치환하고 줄바꿈 처리
 */
function sanitizeLabel(raw: string, maxChars = 64, wrapAt = 26): string {
  if (!raw) return '';
  let clean = raw
    .replace(/"/g, "'")
    .replace(/\[/g, '(')
    .replace(/\]/g, ')')
    .replace(/\{/g, '(')
    .replace(/\}/g, ')')
    .replace(/</g, '‹')
    .replace(/>/g, '›')
    .replace(/#/g, 'No.')
    .replace(/&/g, '·')
    .replace(/\|/g, '/')
    .replace(/`/g, "'")
    .replace(/\$/g, '＄')
    .replace(/\s+/g, ' ')
    .trim();

  if (clean.length > maxChars) {
    clean = clean.slice(0, maxChars - 1).trim() + '…';
  }

  if (clean.length <= wrapAt) {
    return clean;
  }

  // 자연스러운 공백/구분자 위치에서 2~3줄 줄바꿈
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= wrapAt) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3).join('<br>');
}

/**
 * 괄호(...) 밖의 최상위 구분자로만 의미 절(Clause) 분리
 */
function splitOutsideParens(text: string, delimiters: string[] = [',', ';']): string[] {
  const result: string[] = [];
  let buf = '';
  let depth = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '(') {
      depth++;
      buf += ch;
    } else if (ch === ')') {
      depth = Math.max(0, depth - 1);
      buf += ch;
    } else if (depth === 0 && delimiters.includes(ch)) {
      // 소수점(예: 1.5, 3.0)이나 파일 확장자(.conf, .php)는 문장 마침표로 분리하지 않음
      if (
        ch === '.' &&
        ((i > 0 && /\d/.test(text[i - 1]) && i + 1 < text.length && /\d/.test(text[i + 1])) ||
          (i + 1 < text.length && /[a-zA-Z]/.test(text[i + 1])))
      ) {
        buf += ch;
        continue;
      }
      const trimmed = buf.trim();
      if (trimmed.length >= 3) result.push(trimmed);
      buf = '';
    } else {
      buf += ch;
    }
  }
  const tail = buf.trim();
  if (tail.length >= 3) result.push(tail);
  return result;
}

/**
 * 토픽 고유의 core_concepts와 practical_point를 의미 단위로 구조화하여
 * 무의미한 단어 쪼개기 없이 100% 맥락에 부합하는 개념도/절차도를 생성
 */
function buildSemanticTopicDiagram(topic: KeyTopic): string {
  const titleLabel = sanitizeLabel(topic.title, 44, 22);
  const core = (topic.core_concepts || '').trim();
  const pracLabel = sanitizeLabel(topic.practical_point || '핵심 기준 및 서술 포인트 숙지', 58, 28);

  // Case A: 화살표(-> 또는 ➔)로 연결된 단계별 프로세스형 개념인 경우
  if (core.includes('->') || core.includes('➔')) {
    const rawSteps = core
      .split(/->|➔/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    if (rawSteps.length >= 3) {
      const steps = rawSteps.slice(0, 5);
      const nodesDef = steps
        .map((s, idx) => `      S${idx + 1}["${idx + 1}단계<br>${sanitizeLabel(s, 42, 20)}"]`)
        .join('\n');
      const chain = steps.map((_, idx) => `S${idx + 1}`).join(' --> ');
      const nodeIds = steps.map((_, idx) => `S${idx + 1}`).join(',');
      return `flowchart TD
      Root["🎯 ${titleLabel}"]
${nodesDef}
      Prac["🏆 실기 급소<br>${pracLabel}"]
      Root --> S1
      ${chain}
      S${steps.length} --> Prac
      classDef root fill:#1e1b4b,stroke:#818cf8,stroke-width:2px,color:#e0e7ff;
      classDef step fill:#0f172a,stroke:#3b82f6,stroke-width:1.5px,color:#f8fafc;
      classDef prac fill:#064e3b,stroke:#10b981,stroke-width:2px,color:#d1fae5;
      class Root root;
      class ${nodeIds} step;
      class Prac prac;`;
    }
  }

  // Case B: vs 대조형 또는 쉼표/세미콜론/마침표로 구분된 다중 핵심 요점(2~4개) 구조화
  let clauses = splitOutsideParens(core, [';', '.']);
  if (clauses.length < 2) {
    clauses = splitOutsideParens(core, [',', ';']);
  }
  if (clauses.length < 2 && /\svs\s/i.test(core)) {
    clauses = core.split(/\svs\s/i).map((s) => s.trim()).filter(Boolean);
  }

  if (clauses.length >= 2) {
    const items = clauses.slice(0, 4);
    const itemDefs = items
      .map((item, idx) => {
        // "명칭(설명)" 또는 "명칭: 설명" 형태면 가독성 좋게 헤더 강조
        const colonIdx = item.indexOf(':');
        const parenIdx = item.indexOf('(');
        let formatted = '';
        if (colonIdx > 0 && colonIdx < 18 && (parenIdx === -1 || colonIdx < parenIdx)) {
          const head = sanitizeLabel(item.slice(0, colonIdx), 22, 22);
          const body = sanitizeLabel(item.slice(colonIdx + 1), 46, 22);
          formatted = `📌 ${head}<br>${body}`;
        } else if (parenIdx > 0 && parenIdx < 18 && item.endsWith(')')) {
          const head = sanitizeLabel(item.slice(0, parenIdx), 22, 22);
          const body = sanitizeLabel(item.slice(parenIdx + 1, -1), 46, 22);
          formatted = `📌 ${head}<br>${body}`;
        } else {
          formatted = `📌 ${sanitizeLabel(item, 52, 24)}`;
        }
        return `      C${idx + 1}["${formatted}"]`;
      })
      .join('\n');

    const rootLinks = items.map((_, idx) => `      Root --> C${idx + 1}`).join('\n');
    const pracLinks = items.map((_, idx) => `      C${idx + 1} --> Prac`).join('\n');
    const cIds = items.map((_, idx) => `C${idx + 1}`).join(',');

    return `flowchart TD
      Root["🎯 ${titleLabel}"]
${itemDefs}
      Prac["🏆 실기 급소: ${pracLabel}"]
${rootLinks}
${pracLinks}
      classDef root fill:#1e1b4b,stroke:#818cf8,stroke-width:2px,color:#e0e7ff;
      classDef clause fill:#0f172a,stroke:#38bdf8,stroke-width:1.5px,color:#f1f5f9;
      classDef prac fill:#064e3b,stroke:#10b981,stroke-width:2px,color:#d1fae5;
      class Root root;
      class ${cIds} clause;
      class Prac prac;`;
  }

  // Case C: 단일 통합 문장인 경우에도 완전한 핵심 이론과 실기 포인트를 연결
  const coreLabel = sanitizeLabel(core, 64, 28);
  return `flowchart TD
    Root["🎯 ${titleLabel}"] --> Core["📘 핵심 원리<br>${coreLabel}"]
    Core --> Prac["🏆 실기 급소<br>${pracLabel}"]
    classDef root fill:#1e1b4b,stroke:#818cf8,stroke-width:2px,color:#e0e7ff;
    classDef coreNode fill:#0f172a,stroke:#38bdf8,stroke-width:1.5px,color:#f1f5f9;
    classDef prac fill:#064e3b,stroke:#10b981,stroke-width:2px,color:#d1fae5;
    class Root root;
    class Core coreNode;
    class Prac prac;`;
}

/**
 * 토픽의 도메인(정보보안기사 / 산업안전기사 / CPPG)을 엄격히 구분하고,
 * 대표 아키텍처 다이어그램 또는 의미 구절 분해 다이어그램(Mermaid)을 생성
 */
export function generateTopicDiagram(topic: KeyTopic): string {
  const topicId = (topic.id || '').toUpperCase();
  const isIT = /^(SYS|NET|APP|GEN|LAW)_/.test(topicId);
  const isIND = /^IND_/.test(topicId);
  const isCPP = /^CPP_/.test(topicId);

  const title = topic.title.toLowerCase();
  const core = (topic.core_concepts || '').toLowerCase();
  const point = (topic.practical_point || '').toLowerCase();
  const allText = `${title} ${core} ${point}`;

  // =========================================================================
  // [A] 산업안전기사 (IND_*) 전용 아키텍처 다이어그램 (타 도메인 오탐 원천 차단)
  // =========================================================================
  if (isIND) {
    // A-1. 안전보건관리 조직 형태 (라인형 vs 스태프형 vs 라인·스태프형)
    if (title.includes('조직의 형태') || (allText.includes('직계식') && allText.includes('참모식'))) {
      return `flowchart TD
        Root["🏢 사업장 안전보건관리 조직 3대 형태"]
        L["1️⃣ 라인형 (직계식)<br>• 100인 이하 소규모 사업장<br>• 명령·지시 신속, 안전 전문성 부족"]
        S["2️⃣ 스태프형 (참모식)<br>• 100~500인 중규모 사업장<br>• 안전지식 우수, 생산라인과 마찰 우려"]
        LS["3️⃣ 라인·스태프형 (직계참모식)<br>• 500인 이상 대규모 사업장<br>• 전문성+집행력 조화 (월권행위 주의)"]
        Prac["🏆 실기 핵심: 사업장 규모별 적합 조직 선정 및 장단점 비교 서술"]
        Root --> L
        Root --> S
        Root --> LS
        L --> Prac
        S --> Prac
        LS --> Prac
        classDef root fill:#1e1b4b,stroke:#818cf8,stroke-width:2px,color:#e0e7ff;
        classDef org fill:#0f172a,stroke:#38bdf8,stroke-width:1.5px,color:#f8fafc;
        classDef best fill:#064e3b,stroke:#10b981,stroke-width:2px,color:#d1fae5;
        class Root root;
        class L,S org;
        class LS,Prac best;`;
    }

    // A-2. 재해통계 지표 계산 공식 (도수율 / 강도율 / 연천인율 / 종합재해지수)
    if (title.includes('도수율') || title.includes('강도율') || title.includes('연천인율') || title.includes('종합재해지수')) {
      return `flowchart LR
        FR["📊 도수율 (빈도율, FR)<br>(재해건수 ÷ 연근로총시간) × 10⁶"]
        SR["⚖️ 강도율 (SR)<br>(근로손실일수 ÷ 연근로총시간) × 10³"]
        FSI["🎯 종합재해지수 (FSI)<br>√(도수율 × 강도율)"]
        TR["👥 연천인율<br>도수율 × 2.4 (연간 2,400시간 기준)"]
        FR --> FSI
        SR --> FSI
        FR -.-> TR
        classDef metric fill:#1e1b4b,stroke:#6366f1,stroke-width:2px,color:#e0e7ff;
        classDef target fill:#064e3b,stroke:#10b981,stroke-width:2px,color:#d1fae5;
        class FR,SR,TR metric;
        class FSI target;`;
    }

    // A-3. 하인리히 / 버드 재해 발생 도미노 이론
    if (title.includes('하인리히') || title.includes('도미노') || title.includes('버드')) {
      return `flowchart LR
        Step1["1단계<br>사회적 환경 및<br>유전적 요소"] --> Step2["2단계<br>개인적 결함"]
        Step2 --> Step3["3단계 🎯<br>불안전한 행동 및<br>불안전한 상태"]
        Step3 --> Step4["4단계<br>사고 (Accident)"]
        Step4 --> Step5["5단계<br>재해·상해 (Injury)"]
        Step3 -.->|"핵심: 3단계 제거 시 사고·재해 원천 차단!"| Block["🛑 안전보건 관리대책"]
        classDef critical fill:#7f1d1d,stroke:#ef4444,stroke-width:2px,color:#fee2e2;
        classDef normal fill:#1e293b,stroke:#64748b,color:#f8fafc;
        classDef safe fill:#064e3b,stroke:#10b981,stroke-width:2px,color:#d1fae5;
        class Step3 critical;
        class Step1,Step2,Step4,Step5 normal;
        class Block safe;`;
    }

    // A-4. 위험성평가 5단계 절차
    if (title.includes('위험성평가') || (title.includes('위험성') && title.includes('평가'))) {
      return `flowchart TD
        S1["1️⃣ 사전 준비 (평가 대상 공정 확정 및 안전보건정보 수집)"]
        S2["2️⃣ 유해·위험요인 파악 (작업장 순회점검 · 체크리스트)"]
        S3["3️⃣ 위험성 추정 (발생 가능성(빈도) × 중대성(강도) 산출)"]
        S4["4️⃣ 위험성 결정 (허용 가능 위험 수준 여부 판정)"]
        S5["5️⃣ 위험성 감소대책 수립·실행 (본질적 ➔ 공학적 ➔ 관리적 ➔ 보호구)"]
        S1 --> S2 --> S3 --> S4 --> S5
        S5 -.->|"개선 후 잔여 위험성 재검토"| S3
        classDef step fill:#1e1b4b,stroke:#6366f1,stroke-width:2px,color:#e0e7ff;
        class S1,S2,S3,S4,S5 step;`;
    }

    // A-5. 기계설비 6대 위험점 (협착점 / 끼임점 / 절단점 / 물림점 / 접선물림점 / 회전말림점)
    if (
      title.includes('협착점') ||
      title.includes('끼임점') ||
      title.includes('절단점') ||
      title.includes('물림점') ||
      title.includes('회전말림점')
    ) {
      return `flowchart TD
        Root["⚙️ 기계의 운동 형태별 6대 위험점"]
        P1["협착점 (왕복+고정)<br>프레스 · 전단기"]
        P2["끼임점 (회전+고정)<br>연삭숫돌과 받침대(1~3mm)"]
        P3["물림점 (맞물림 회전)<br>기어 · 롤러기"]
        P4["절단점 (운동부 자체)<br>둥근톱 · 띠톱 · 밀링"]
        P5["접선물림점 (회전+접선)<br>벨트와 풀리 · 체인과 스프로킷"]
        P6["회전말림점 (돌출 회전체)<br>드릴 · 커플링 볼트"]
        Root --> P1
        Root --> P2
        Root --> P3
        Root --> P4
        Root --> P5
        Root --> P6
        classDef root fill:#1e1b4b,stroke:#818cf8,stroke-width:2px,color:#e0e7ff;
        classDef pt fill:#0f172a,stroke:#f59e0b,stroke-width:1.5px,color:#fef3c7;
        class Root root;
        class P1,P2,P3,P4,P5,P6 pt;`;
    }

    // A-6. 화학설비 폭발 메커니즘 (BLEVE / UVCE / 분진폭발)
    if (title.includes('bleve') || title.includes('uvce') || title.includes('분진폭발')) {
      return buildSemanticTopicDiagram(topic);
    }

    // 나머지 모든 산업안전기사 토픽: 해당 토픽의 core_concepts & practical_point 기반 정밀 의미 구조도
    return buildSemanticTopicDiagram(topic);
  }

  // =========================================================================
  // [B] 개인정보관리사 (CPP_*) 전용 아키텍처 다이어그램
  // =========================================================================
  if (isCPP) {
    if (title.includes('생명주기')) {
      return `flowchart LR
        C1["1️⃣ 수집·이용<br>(합법근거/최소수집)"] --> C2["2️⃣ 저장·관리<br>(암호화/접근통제/접속기록)"]
        C2 --> C3["3️⃣ 제공·위탁<br>(제17조 별도동의 / 제26조 계약·감독)"]
        C3 --> C4["4️⃣ 파기 (제21조)<br>(목적달성 후 5일 이내 복원불가 삭제)"]
        C4 -.->|"타 법령 보존 의무 시"| C5["🗄️ 물리적·논리적 분리보관"]
        classDef stage fill:#1e1b4b,stroke:#6366f1,stroke-width:2px,color:#e0e7ff;
        classDef sep fill:#064e3b,stroke:#10b981,stroke-width:1.5px,color:#a7f3d0;
        class C1,C2,C3,C4 stage;
        class C5 sep;`;
    }

    if (title.includes('가명정보') && title.includes('익명정보')) {
      return `flowchart TD
        Raw["👤 개인정보 (특정 개인 식별 가능 · 법 전면 적용)"]
        Pseudo["🪪 가명정보 (Pseudonymized)<br>• 추가정보 결합 없이는 특정 개인 식별 불가<br>• 통계작성·과학적연구·공익기록보존 동의 면제<br>• 추가정보 분리보관 및 재식별 엄격 금지"]
        Anon["🔒 익명정보 (Anonymized)<br>• 시간·비용·기술상 더 이상 개인 식별 불가<br>• 개인정보보호법 적용 제외 (자유 활용)"]
        Raw -->|"가명처리 (제28조의2)"| Pseudo
        Raw -->|"완전 비식별화"| Anon
        classDef raw fill:#1e1b4b,stroke:#818cf8,stroke-width:2px,color:#c7d2fe;
        classDef pseudo fill:#064e3b,stroke:#34d399,stroke-width:2px,color:#a7f3d0;
        classDef anon fill:#0f172a,stroke:#64748b,stroke-width:1.5px,color:#94a3b8;
        class Raw raw;
        class Pseudo pseudo;
        class Anon anon;`;
    }

    if (title.includes('위탁') && (title.includes('제공') || title.includes('제3자'))) {
      return `flowchart TD
        Controller["🏢 개인정보처리자 (본사 / 위탁자)"]
        Third["🏬 제3자 제공 (법 제17조)<br>• 제3자의 자체 업무·이익 목적<br>• 정보주체의 별도 사전 동의 필수<br>• 제공 이후 제3자가 독자 책임"]
        Processor["🤝 개인정보 처리위탁 (법 제26조)<br>• 위탁자 본연의 업무 대행 목적<br>• 정보주체 동의 면제 (처리방침 공개)<br>• 위탁계약서(6대 항목) 및 관리·감독·연대책임"]
        Controller -->|"독립 목적 이전"| Third
        Controller -->|"업무 대행 위임"| Processor
        classDef prov fill:#1e1b4b,stroke:#6366f1,stroke-width:2px,color:#e0e7ff;
        classDef c1 fill:#831843,stroke:#f43f5e,stroke-width:1.5px,color:#fff1f2;
        classDef c2 fill:#064e3b,stroke:#10b981,stroke-width:1.5px,color:#ecfdf5;
        class Controller prov;
        class Third c1;
        class Processor c2;`;
    }

    if (title.includes('유출') && (allText.includes('통지') || allText.includes('신고') || allText.includes('72시간'))) {
      return `flowchart TD
        Leak["🚨 개인정보 유출 발생 인지"] --> Step1["📢 정보주체 유출 통지 (72시간 이내)<br>유출항목 · 시점/경위 · 피해최소화조치 · 대응/구제절차 · 담당부서"]
        Leak --> Cond{"유출 규모/유형 확인"}
        Cond -->|"1천명 이상 / 민감·고유식별 / 해킹 유출"| Step2["🏛️ 보호위원회·KISA 72시간 내 신고<br>+ 홈페이지 7일 이상 공고 병행"]
        Step1 --> Action["🛡️ 2차 피해 차단 및 원인 분석·재발방지"]
        Step2 --> Action
        classDef alert fill:#7f1d1d,stroke:#ef4444,stroke-width:2px,color:#fee2e2;
        classDef action fill:#1e1b4b,stroke:#6366f1,color:#e0e7ff;
        class Leak,Cond alert;
        class Step1,Step2,Action action;`;
    }

    if (title.includes('k-익명성') || title.includes('l-다양성') || title.includes('t-근접성')) {
      return `flowchart TD
        K["1️⃣ k-익명성 (k-Anonymity)<br>동일 준식별자 레코드 최소 k개 이상 보장"] -->|"한계: 동질성 공격 · 배경지식 공격"| L["2️⃣ l-다양성 (l-Diversity)<br>동질 집합 내 민감 속성값 최소 l종류 이상 다양화"]
        L -->|"한계: 쏠림 공격(Skewness) · 유사성 공격"| T["3️⃣ t-근접성 (t-Closeness)<br>동질 집합의 민감정보 분포와 전체 분포 차이 t 이하 유지"]
        classDef model fill:#1e1b4b,stroke:#818cf8,stroke-width:2px,color:#c7d2fe;
        class K,L,T model;`;
    }

    return buildSemanticTopicDiagram(topic);
  }

  // =========================================================================
  // [C] 정보보안기사 (SYS_*, NET_*, APP_*, GEN_*, LAW_*) 전용 아키텍처 다이어그램
  // =========================================================================
  if (isIT) {
    if (title.includes('스택') || title.includes('메모리 세그먼트') || title.includes('버퍼 오버플로우')) {
      return `graph TD
        subgraph Memory["🖥️ 프로세스 가상 메모리 구조 (Virtual Memory)"]
          High["🔼 높은 주소 (0xFFFFFFFF)"]
          Stack["📦 Stack (지역변수 / SFP / 복귀주소 RET) ⬇️ 아래로 확장"]
          Heap["🗄️ Heap (동적 할당 malloc/free) ⬆️ 위로 확장"]
          BSS["📄 BSS (초기화되지 않은 전역·정적변수)"]
          Data["📑 Data (초기화된 전역·정적변수)"]
          Text["⚙️ Text/Code (기계어 실행 코드 - Read Only)"]
          Low["🔽 낮은 주소 (0x00000000)"]
        end
        High --- Stack --- Heap --- BSS --- Data --- Text --- Low
        classDef stack fill:#1e1b4b,stroke:#818cf8,stroke-width:2px,color:#c7d2fe;
        classDef heap fill:#064e3b,stroke:#34d399,stroke-width:2px,color:#a7f3d0;
        classDef seg fill:#0f172a,stroke:#334155,color:#94a3b8;
        class Stack stack;
        class Heap heap;
        class BSS,Data,Text seg;`;
    }

    if (/\b(osi|tcp\/ip)\b/i.test(title) || title.includes('캡슐화') || title.includes('7계층')) {
      return `flowchart TD
        L7["7~5계층 응용·표현·세션 (HTTP, TLS, DNS) ➔ Data"]
        L4["4계층 전송 계층 (TCP, UDP / Port 번호) ➔ Segment"]
        L3["3계층 네트워크 계층 (IP, ICMP, ARP / 논리 IP 주소) ➔ Packet"]
        L2["2계층 데이터링크 계층 (Ethernet, Switch / 물리 MAC 주소) ➔ Frame"]
        L1["1계층 물리 계층 (케이블, 허브, 리피터) ➔ Bit Stream"]
        L7 -->|"계층별 헤더 캡슐화"| L4 --> L3 --> L2 --> L1
        classDef pdu fill:#1e1b4b,stroke:#6366f1,stroke-width:2px,color:#e0e7ff;
        class L7,L4,L3,L2,L1 pdu;`;
    }

    if (title.includes('대칭키') || title.includes('공개키') || title.includes('비대칭키') || /\b(rsa|aes|des|ecc)\b/i.test(title)) {
      return buildSemanticTopicDiagram(topic);
    }

    if (/\b(oauth|jwt|kerberos|saml)\b/i.test(title)) {
      return `sequenceDiagram
        autonumber
        actor User as 👤 사용자
        participant Client as 💻 클라이언트
        participant Auth as 🛡️ 인증서버 (IdP/AS)
        participant Resource as 🗄️ 자원서버 (SP/API)
        User->>Client: 서비스 접근 및 인증 요청
        Client->>Auth: 신원 자격증명 제출
        Auth-->>Client: 서명된 인증 토큰(Ticket/JWT/Assertion) 발급
        Client->>Resource: 토큰 제시 및 리소스 요청
        Resource-->>Client: 서명·권한 검증 완료 후 응답`;
    }

    return buildSemanticTopicDiagram(topic);
  }

  return buildSemanticTopicDiagram(topic);
}
