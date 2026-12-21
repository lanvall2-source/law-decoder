import { NextRequest, NextResponse } from "next/server";
import {
  buildContactEmailHtml,
  buildContactEmailText,
  createInquiryId,
  validateContactPayload,
  type ContactInquiry,
} from "@/lib/contact";

const SERVICE_NAME = "계약서·생활법률 해독기";
const DEFAULT_ADMIN_EMAIL = "lanvall2@gmail.com";
const INQUIRIES_TABLE_ID = "Trinity_CRM_Inquiries";
const INQUIRIES_TABLE_COLUMNS = [
  { id: "inquiryId", type: "Text", label: "문의 ID" },
  { id: "service", type: "Text", label: "서비스명" },
  { id: "category", type: "Text", label: "문의 유형" },
  { id: "name", type: "Text", label: "성함" },
  { id: "company", type: "Text", label: "회사·소속" },
  { id: "email", type: "Text", label: "회신 이메일" },
  { id: "phone", type: "Text", label: "연락처" },
  { id: "message", type: "Text", label: "문의 내용" },
  { id: "pageUrl", type: "Text", label: "유입 페이지" },
  { id: "emailSent", type: "Text", label: "이메일 발송 여부" },
  { id: "status", type: "Text", label: "처리상태" },
  { id: "createdAt", type: "Text", label: "접수일시" },
];

function escapeHtml(value: string): string {
  return String(value).replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return ch;
    }
  });
}

async function gristRequest(
  baseUrl: string,
  apiKey: string,
  endpoint: string,
  method = "GET",
  body?: unknown
) {
  const res = await fetch(`${baseUrl}/api${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    parsed = { raw: text };
  }
  if (!res.ok) throw new Error(`Grist API ${res.status}: ${JSON.stringify(parsed)}`);
  return parsed;
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "잘못된 요청 형식입니다." },
      { status: 400 }
    );
  }

  const validation = validateContactPayload(body);
  if (!validation.ok) {
    return NextResponse.json(
      { success: false, error: validation.error },
      { status: 400 }
    );
  }

  if (validation.isSpam) {
    return NextResponse.json(
      {
        success: true,
        inquiryId: "IGNORED",
        emailSent: true,
        savedToCrm: false,
      },
      { status: 200 }
    );
  }

  const inquiryId = createInquiryId();
  const createdAt = new Date().toISOString();
  const inquiry: ContactInquiry = {
    inquiryId,
    service: SERVICE_NAME,
    ...validation.data,
    createdAt,
  };

  const adminEmail = (process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim();
  const resendApiKey = (process.env.RESEND_API_KEY || "").trim();
  const fromEmail = (
    process.env.RESEND_FROM_EMAIL || `${SERVICE_NAME} 문의 <onboarding@resend.dev>`
  ).trim();

  // Step A: Resend REST API 이메일 발송
  let emailSent = false;
  let autoReplySent = false;
  let emailId: string | undefined;
  let emailError: string | undefined;

  if (resendApiKey) {
    try {
      const subject = `[${SERVICE_NAME} 문의] [${inquiry.category}] ${inquiry.name}`;
      const resendRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [adminEmail],
          reply_to: inquiry.email,
          subject,
          html: buildContactEmailHtml(inquiry),
          text: buildContactEmailText(inquiry),
        }),
      });
      const resendData = (await resendRes.json().catch(() => ({}))) as Record<string, unknown>;
      if (resendRes.ok) {
        emailSent = true;
        emailId = typeof resendData.id === "string" ? resendData.id : undefined;
      } else {
        emailError =
          typeof resendData.message === "string"
            ? resendData.message
            : `Resend HTTP ${resendRes.status}`;
      }
    } catch (err) {
      emailError = err instanceof Error ? err.message : "Resend request failed";
    }

    // 자체 도메인 발신 주소(RESEND_FROM_EMAIL)가 설정된 경우에만 고객 접수 확인 자동 회신 발송
    if (
      emailSent &&
      fromEmail &&
      !fromEmail.toLowerCase().includes("onboarding@resend.dev") &&
      inquiry.email.toLowerCase() !== adminEmail.toLowerCase()
    ) {
      try {
        const autoRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [inquiry.email],
            reply_to: adminEmail,
            subject: `[${SERVICE_NAME}] 문의가 정상 접수되었습니다 (${inquiry.inquiryId})`,
            html: `<div style="font-family:Pretendard,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;color:#0f172a;">
              <h2 style="margin:0 0 12px;font-size:18px;">문의가 정상적으로 접수되었습니다</h2>
              <p style="margin:0 0 16px;font-size:14px;line-height:1.6;">안녕하세요, <strong>${escapeHtml(inquiry.name)}</strong>님.<br/>${escapeHtml(SERVICE_NAME)}에 남겨주신 문의를 잘 받았습니다. 확인 후 영업일 기준 빠르게 회신드리겠습니다.</p>
              <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 14px;font-size:13px;line-height:1.6;">
                <div><strong>접수번호:</strong> ${escapeHtml(inquiry.inquiryId)}</div>
                <div><strong>문의 유형:</strong> ${escapeHtml(inquiry.category)}</div>
              </div>
              <p style="margin:16px 0 0;font-size:12px;color:#64748b;">추가 문의가 있으시면 이 메일에 바로 회신해 주세요. (${escapeHtml(adminEmail)})</p>
            </div>`,
            text: `안녕하세요, ${inquiry.name}님.\n${SERVICE_NAME}에 남겨주신 문의가 정상 접수되었습니다.\n\n- 접수번호: ${inquiry.inquiryId}\n- 문의 유형: ${inquiry.category}\n\n확인 후 빠르게 회신드리겠습니다.\n회신 문의: ${adminEmail}`,
          }),
        });
        autoReplySent = autoRes.ok;
      } catch {
        autoReplySent = false;
      }
    }
  } else {
    emailError = "RESEND_API_KEY_NOT_CONFIGURED";
  }

  // Step B: Grist CRM 백업 (환경변수 설정 시)
  let savedToCrm = false;
  const gristApiKey = (process.env.GRIST_API_KEY || "").trim();
  const gristDocId = (process.env.GRIST_CRM_DOC_ID || process.env.GRIST_DOC_ID || "").trim();
  const gristBaseUrl = (process.env.GRIST_BASE_URL || "https://docs.getgrist.com")
    .trim()
    .replace(/\/+$/, "");

  if (gristApiKey && gristDocId) {
    try {
      const existing = await gristRequest(
        gristBaseUrl,
        gristApiKey,
        `/docs/${encodeURIComponent(gristDocId)}/tables`,
        "GET"
      );
      const tables = Array.isArray(existing.tables)
        ? (existing.tables as Array<{ id?: string }>)
        : [];
      if (!tables.some((t) => t.id === INQUIRIES_TABLE_ID)) {
        await gristRequest(
          gristBaseUrl,
          gristApiKey,
          `/docs/${encodeURIComponent(gristDocId)}/apply`,
          "POST",
          [["AddTable", INQUIRIES_TABLE_ID, INQUIRIES_TABLE_COLUMNS]]
        );
      }
      await gristRequest(
        gristBaseUrl,
        gristApiKey,
        `/docs/${encodeURIComponent(gristDocId)}/tables/${INQUIRIES_TABLE_ID}/records`,
        "POST",
        {
          records: [
            {
              fields: {
                inquiryId: inquiry.inquiryId,
                service: inquiry.service,
                category: inquiry.category,
                name: inquiry.name,
                company: "",
                email: inquiry.email,
                phone: inquiry.phone,
                message: inquiry.message,
                pageUrl: inquiry.pageUrl,
                emailSent: emailSent ? "Y" : "N",
                status: "신규문의",
                createdAt: inquiry.createdAt,
              },
            },
          ],
        }
      );
      savedToCrm = true;
    } catch (err) {
      console.error("Grist CRM inquiry backup failed:", err);
    }
  }

  if (emailSent) {
    return NextResponse.json(
      {
        success: true,
        inquiryId,
        emailSent: true,
        autoReplySent,
        emailId,
        savedToCrm,
        recipient: adminEmail,
        message: `문의가 정상적으로 접수되어 담당자 이메일(${adminEmail})로 전송되었습니다.`,
      },
      { status: 200 }
    );
  }

  if (savedToCrm) {
    return NextResponse.json(
      {
        success: true,
        inquiryId,
        emailSent: false,
        savedToCrm: true,
        reason: resendApiKey ? "EMAIL_SEND_FAILED" : "RESEND_API_KEY_NOT_CONFIGURED",
        emailError,
        recipient: adminEmail,
        message:
          "문의 내용이 시스템에 안전하게 접수되었습니다. 바로 이메일로도 전달하시려면 아래 '이메일 앱으로 바로 보내기'를 눌러주세요.",
      },
      { status: 200 }
    );
  }

  if (!resendApiKey) {
    return NextResponse.json(
      {
        success: true,
        inquiryId,
        emailSent: false,
        savedToCrm: false,
        reason: "EMAIL_PROVIDER_NOT_CONFIGURED",
        recipient: adminEmail,
        message: `자동 메일 연동 전 상태입니다. 아래 '이메일 앱으로 바로 보내기' 버튼을 누르시면 작성하신 내용이 그대로 ${adminEmail}으로 열립니다.`,
      },
      { status: 200 }
    );
  }

  return NextResponse.json(
    {
      success: false,
      inquiryId,
      emailSent: false,
      savedToCrm: false,
      emailError,
      recipient: adminEmail,
      error: `문의 전송 중 일시적인 오류가 발생했습니다. ${adminEmail}으로 직접 메일을 보내주세요.`,
    },
    { status: 502 }
  );
}
