const SERVICE_NAME = "계약서·생활법률 해독기";
const INQUIRY_PREFIX = "LAW-INQ";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ContactInquiryInput {
  category: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  pageUrl: string;
}

export interface ContactInquiry extends ContactInquiryInput {
  inquiryId: string;
  service: string;
  createdAt: string;
}

export function createInquiryId(): string {
  return `${INQUIRY_PREFIX}-${Date.now().toString(36).toUpperCase()}`;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function validateContactPayload(
  body: unknown
):
  | { ok: false; error: string }
  | { ok: true; isSpam: true }
  | { ok: true; isSpam: false; data: ContactInquiryInput } {
  const payload = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const website = String(payload.website ?? "").trim();
  if (website.length > 0) {
    return { ok: true, isSpam: true };
  }

  const name = String(payload.name ?? "").trim();
  const email = String(payload.email ?? "").trim();
  const phone = String(payload.phone ?? "").trim().slice(0, 40);
  const category = (String(payload.category ?? "").trim() || "일반 문의").slice(0, 50);
  const message = String(payload.message ?? "").trim();
  const pageUrl = String(payload.pageUrl ?? "").trim().slice(0, 300);

  if (!name || name.length > 80) {
    return { ok: false, error: "성함(또는 닉네임)을 1자 이상 80자 이내로 입력해주세요." };
  }
  if (!email || !EMAIL_REGEX.test(email) || email.length > 160) {
    return { ok: false, error: "올바른 회신 이메일 주소를 입력해주세요." };
  }
  if (message.length < 5 || message.length > 3000) {
    return { ok: false, error: "문의 내용을 5자 이상 3000자 이내로 입력해주세요." };
  }

  return {
    ok: true,
    isSpam: false,
    data: {
      category,
      name,
      email,
      phone,
      message,
      pageUrl,
    },
  };
}

export function buildContactEmailHtml(inquiry: ContactInquiry): string {
  const safeService = escapeHtml(inquiry.service || SERVICE_NAME);
  const safeId = escapeHtml(inquiry.inquiryId);
  const safeCategory = escapeHtml(inquiry.category);
  const safeName = escapeHtml(inquiry.name);
  const safeEmail = escapeHtml(inquiry.email);
  const safePhone = escapeHtml(inquiry.phone || "-");
  const safePageUrl = escapeHtml(inquiry.pageUrl || "-");
  const safeCreatedAt = escapeHtml(inquiry.createdAt);
  const safeMessageHtml = escapeHtml(inquiry.message).replace(/\r?\n/g, "<br/>");

  return `<!DOCTYPE html>
<html lang="ko">
<head><meta charset="UTF-8" /></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Malgun Gothic', sans-serif; background:#f8fafc; margin:0; padding:24px; color:#0f172a;">
  <div style="max-width:600px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:16px; overflow:hidden;">
    <div style="background:#0F172A; color:#ffffff; padding:22px 26px;">
      <div style="font-size:12px; font-weight:700; color:#fcd34d; letter-spacing:0.5px;">${safeService} 고객 문의 접수</div>
      <h2 style="margin:6px 0 0; font-size:20px; font-weight:800;">[${safeCategory}] ${safeName}</h2>
    </div>
    <div style="padding:24px 26px; font-size:14px; line-height:1.65;">
      <table style="width:100%; border-collapse:collapse; font-size:13px; margin-bottom:18px;">
        <tr><th style="text-align:left; padding:8px; background:#f8fafc; border:1px solid #e2e8f0; width:120px; color:#475569;">접수 번호</th><td style="padding:8px; border:1px solid #e2e8f0; font-family:monospace;">${safeId}</td></tr>
        <tr><th style="text-align:left; padding:8px; background:#f8fafc; border:1px solid #e2e8f0; color:#475569;">문의 유형</th><td style="padding:8px; border:1px solid #e2e8f0; font-weight:700;">${safeCategory}</td></tr>
        <tr><th style="text-align:left; padding:8px; background:#f8fafc; border:1px solid #e2e8f0; color:#475569;">성함</th><td style="padding:8px; border:1px solid #e2e8f0;">${safeName}</td></tr>
        <tr><th style="text-align:left; padding:8px; background:#f8fafc; border:1px solid #e2e8f0; color:#475569;">회신 이메일</th><td style="padding:8px; border:1px solid #e2e8f0;"><a href="mailto:${safeEmail}" style="color:#2563eb;">${safeEmail}</a></td></tr>
        <tr><th style="text-align:left; padding:8px; background:#f8fafc; border:1px solid #e2e8f0; color:#475569;">연락처</th><td style="padding:8px; border:1px solid #e2e8f0;">${safePhone}</td></tr>
        <tr><th style="text-align:left; padding:8px; background:#f8fafc; border:1px solid #e2e8f0; color:#475569;">유입 URL</th><td style="padding:8px; border:1px solid #e2e8f0; word-break:break-all;">${safePageUrl}</td></tr>
        <tr><th style="text-align:left; padding:8px; background:#f8fafc; border:1px solid #e2e8f0; color:#475569;">접수 시각</th><td style="padding:8px; border:1px solid #e2e8f0;">${safeCreatedAt}</td></tr>
      </table>
      <div style="font-size:12px; font-weight:700; color:#475569; margin-bottom:6px;">문의 내용</div>
      <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:16px; color:#0f172a;">${safeMessageHtml}</div>
      <p style="margin-top:16px; font-size:12px; color:#64748b;">※ 이 메일에 바로 답장하시면 고객 이메일(<strong>${safeEmail}</strong>)로 회신됩니다.</p>
    </div>
  </div>
</body>
</html>`;
}

export function buildContactEmailText(inquiry: ContactInquiry): string {
  return [
    `[${inquiry.service || SERVICE_NAME} 문의 접수] ${inquiry.inquiryId}`,
    `문의 유형: ${inquiry.category}`,
    `성함: ${inquiry.name}`,
    `회신 이메일: ${inquiry.email}`,
    `연락처: ${inquiry.phone || "-"}`,
    `유입 URL: ${inquiry.pageUrl || "-"}`,
    `접수 시각: ${inquiry.createdAt}`,
    "",
    "--- 문의 내용 ---",
    inquiry.message,
  ].join("\n");
}
