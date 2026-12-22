import type { LawsuitCaseType, LawsuitDraftInput, LawsuitDraftOutput } from "@/types/legal";

export interface CivilCourtFeeResult {
  claimAmountWon: number;
  caseTier: "소액사건" | "단독사건" | "합의사건";
  paperStampFee: number;
  electronicStampFee: number;
  serviceFee: number;
  totalElectronicFee: number;
  partyCount: number;
  rounds: number;
}

const SERVICE_UNIT_FEE = 5200; // 민사 우편 송달료 1회 기준 단가(참고용)

/**
 * 한글/콤마/단위("금 50,000,000원", "5,000만원", "5천만원", "50000000") 금액을 원 단위 정수로 변환합니다.
 */
export function parseClaimAmountWon(input: string): number {
  const cleaned = String(input ?? "")
    .replace(/금|원|,|\s+/g, "")
    .trim();
  if (!cleaned) return 0;

  let total = 0;
  let rest = cleaned;

  const ukMatch = /^(\d+(?:\.\d+)?)억/.exec(rest);
  if (ukMatch) {
    total += Number(ukMatch[1]) * 100_000_000;
    rest = rest.slice(ukMatch[0].length);
  }
  const chunMatch = /^(\d+(?:\.\d+)?)천만/.exec(rest);
  if (chunMatch) {
    total += Number(chunMatch[1]) * 10_000_000;
    rest = rest.slice(chunMatch[0].length);
  }
  const manMatch = /^(\d+(?:\.\d+)?)만/.exec(rest);
  if (manMatch) {
    total += Number(manMatch[1]) * 10_000;
    rest = rest.slice(manMatch[0].length);
  }
  if (rest && /^\d+(?:\.\d+)?$/.test(rest)) {
    total += Number(rest);
  }

  return Number.isFinite(total) && total > 0 ? Math.round(total) : 0;
}

/**
 * 민사소송 등 인지법 제2조 및 전자소송 10% 감면 기준 1심 예상 인지대·송달료(참고용)를 계산합니다.
 */
export function calculateCivilCourtFees(
  claimAmountWon: number,
  partyCount = 2
): CivilCourtFeeResult {
  const amt = Math.max(0, Math.round(claimAmountWon || 0));
  const safeParties = Math.max(2, Math.floor(partyCount || 2));

  let rawPaperStamp = 0;
  if (amt < 10_000_000) {
    rawPaperStamp = amt * 0.005;
  } else if (amt < 100_000_000) {
    rawPaperStamp = amt * 0.0045 + 5_000;
  } else if (amt < 1_000_000_000) {
    rawPaperStamp = amt * 0.004 + 55_000;
  } else {
    rawPaperStamp = amt * 0.0035 + 555_000;
  }

  // 부동소수점 오차 보정 후 100원 미만 절사, 최저 1,000원
  const paperStampFee =
    amt === 0 ? 0 : Math.max(1_000, Math.floor(Math.round(rawPaperStamp) / 100) * 100);
  const electronicStampFee =
    amt === 0 ? 0 : Math.max(900, Math.floor(Math.round(paperStampFee * 0.9) / 100) * 100);

  const isSmallClaim = amt <= 30_000_000;
  const caseTier: CivilCourtFeeResult["caseTier"] = isSmallClaim
    ? "소액사건"
    : amt <= 500_000_000
    ? "단독사건"
    : "합의사건";

  const rounds = isSmallClaim ? 10 : 15;
  const serviceFee = amt === 0 ? 0 : SERVICE_UNIT_FEE * safeParties * rounds;

  return {
    claimAmountWon: amt,
    caseTier,
    paperStampFee,
    electronicStampFee,
    serviceFee,
    totalElectronicFee: electronicStampFee + serviceFee,
    partyCount: safeParties,
    rounds,
  };
}

export function formatTodayKoreanDate(now: Date = new Date()): string {
  return `${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일`;
}

export function getCaseSample(
  caseType: LawsuitCaseType,
  now: Date = new Date()
): { claimAmount: string; incidentDate: string; facts: string } {
  const todayKo = formatTodayKoreanDate(now);
  const twoYearsAgo = new Date(now.getFullYear() - 2, now.getMonth(), now.getDate());
  const startKo = `${twoYearsAgo.getFullYear()}년 ${twoYearsAgo.getMonth() + 1}월 ${twoYearsAgo.getDate()}일`;

  switch (caseType) {
    case "deposit":
      return {
        claimAmount: "금 50,000,000원",
        incidentDate: todayKo,
        facts: `${startKo} 보증금 5,000만 원에 2년 임대차 계약을 체결하고 전입신고 및 확정일자를 받았습니다. 만기 2개월 전 계약 갱신 거절 의사를 문자로 명확히 통보하였으나, 만기일(${todayKo})이 지나도 임대인이 다음 세입자가 구해지지 않았다며 보증금을 돌려주지 않고 있습니다.`,
      };
    case "wage":
      return {
        claimAmount: "금 6,500,000원",
        incidentDate: todayKo,
        facts: `피고 사업장에서 근무하고 ${todayKo} 퇴직하였으나, 마지막 2개월분 급여 500만 원과 미지급 연차수당 150만 원 합계 650만 원이 퇴직일로부터 14일이 지나도록 지급되지 않았습니다. 고용노동부 진정 및 문자 독촉에도 이행하지 않고 있습니다.`,
      };
    case "loan":
      return {
        claimAmount: "금 15,000,000원",
        incidentDate: todayKo,
        facts: `피고에게 사업자금 명목으로 1,500만 원을 계좌이체하고 차용증을 작성하여 변제기(${todayKo})까지 상환하기로 약정하였습니다. 그러나 변제기가 경과한 현재까지 원금 및 약정이자를 지급하지 않고 연락을 회피하고 있습니다.`,
      };
    case "goods":
      return {
        claimAmount: "금 12,000,000원",
        incidentDate: todayKo,
        facts: `피고와 용역(납품) 계약을 체결하고 ${todayKo}까지 약정된 결과물을 정상 납품(세금계산서 발행 완료)하였습니다. 그러나 피고가 내부 정산 지연을 이유로 잔금 1,200만 원의 지급을 미루고 있습니다.`,
      };
    default:
      return {
        claimAmount: "금 8,000,000원",
        incidentDate: todayKo,
        facts: `${todayKo} 피고의 계약 불이행(또는 불법행위)으로 인해 직접적인 재산상 손해 800만 원이 발생하였습니다. 증빙자료(견적서, 영수증, 문자 내역)를 첨부하여 배상을 요청하였으나 협의가 이루어지지 않아 청구를 진행합니다.`,
      };
  }
}

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * MS Word / 한글(HWP)에서 바로 열어 편집할 수 있는 안전한 .doc(HTML 기반) 문서를 생성합니다.
 */
export function buildLawsuitDocHtml(
  doc: LawsuitDraftOutput,
  form: Pick<LawsuitDraftInput, "plaintiffName" | "defendantName" | "claimAmount" | "incidentDate">
): string {
  const fee = calculateCivilCourtFees(parseClaimAmountWon(form.claimAmount));
  const evidenceHtml = doc.evidenceChecklist
    .map((e, idx) => `<li>${idx + 1}. ${escapeHtml(e)}</li>`)
    .join("\n");

  const feeNote =
    fee.claimAmountWon > 0
      ? `<p style="font-size:10pt;color:#475569;">※ 예상 1심 전자소송 비용(${escapeHtml(fee.caseTier)} 기준 참고): 인지대 ${fee.electronicStampFee.toLocaleString("ko-KR")}원 + 송달료 ${fee.serviceFee.toLocaleString("ko-KR")}원 = 합계 약 ${fee.totalElectronicFee.toLocaleString("ko-KR")}원</p>`
      : "";

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(doc.title)}</title>
<style>
  body { font-family: "Malgun Gothic", "Batang", serif; font-size: 11pt; line-height: 1.75; color: #111; margin: 24px; }
  h1 { text-align: center; font-size: 18pt; letter-spacing: 4px; margin-bottom: 24px; }
  h2 { font-size: 12.5pt; margin-top: 22px; margin-bottom: 8px; border-bottom: 1px solid #333; padding-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 10.5pt; }
  th, td { border: 1px solid #666; padding: 6px 10px; text-align: left; }
  th { width: 120px; background: #f1f5f9; }
  pre { white-space: pre-wrap; font-family: inherit; margin: 0; }
  ul { padding-left: 18px; margin: 6px 0; }
  .notice { margin-top: 28px; padding: 10px; background: #f8fafc; border: 1px solid #cbd5e1; font-size: 9.5pt; color: #475569; }
</style>
</head>
<body>
  <h1>${escapeHtml(doc.title)}</h1>
  <table>
    <tr><th>원 고</th><td>${escapeHtml(form.plaintiffName)} (실제 제출 시 성명·주소 기입)</td></tr>
    <tr><th>피 고</th><td>${escapeHtml(form.defendantName)} (실제 제출 시 성명·주소 기입)</td></tr>
    <tr><th>청구금액(소가)</th><td>${escapeHtml(form.claimAmount)}</td></tr>
    <tr><th>계약·사건일</th><td>${escapeHtml(form.incidentDate)}</td></tr>
  </table>
  <h2>1. 청구취지</h2>
  <pre>${escapeHtml(doc.claimPurpose)}</pre>
  <h2>2. 청구원인</h2>
  <pre>${escapeHtml(doc.claimCause)}</pre>
  <h2>3. 입증방법 체크리스트</h2>
  <ul>${evidenceHtml}</ul>
  ${feeNote}
  <div class="notice">본 문서는 참고용 초안이며 법적 효력이나 변호사 자문을 대신하지 않습니다. 실제 접수 전 대법원 전자소송(ecfs.scourt.go.kr) 또는 법률구조공단(132)에서 최종 확인하세요.</div>
</body>
</html>`;
}
