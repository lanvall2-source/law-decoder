"use client";

import React, { useState, useEffect } from "react";
import {
  Mail,
  Send,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  ExternalLink,
  ShieldAlert,
} from "lucide-react";
import { trackLawEvent } from "@/components/common/GoogleAnalytics";

const CONTACT_EMAIL = "lanvall2@gmail.com";
const CATEGORIES = [
  "계약서 해독·기능 문의",
  "법률용어·가이드 제보",
  "오류 신고·개선 제안",
  "제휴·협업 문의",
  "기타",
];

interface SubmittedResult {
  inquiryId: string;
  emailSent: boolean;
  savedToCrm: boolean;
  message: string;
  recipient: string;
  mailtoHref: string;
  plainBody: string;
}

export function ContactForm() {
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<SubmittedResult | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedDraft, setCopiedDraft] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const qCat = params.get("category");
    const qMsg = params.get("message");
    if (qCat && CATEGORIES.includes(qCat)) {
      setCategory(qCat);
    }
    if (qMsg && qMsg.trim().length > 0) {
      setMessage((prev) => (prev.trim().length === 0 ? qMsg : prev));
    }
  }, []);

  const buildPlainBody = (opts: {
    category: string;
    name: string;
    email: string;
    phone: string;
    message: string;
    inquiryId?: string;
  }) => {
    return [
      opts.inquiryId ? `접수번호: ${opts.inquiryId}` : null,
      `문의 유형: ${opts.category}`,
      `성함: ${opts.name}`,
      `회신 이메일: ${opts.email}`,
      `연락처: ${opts.phone || "-"}`,
      "",
      "[문의 내용]",
      opts.message,
    ]
      .filter((v): v is string => v !== null)
      .join("\n");
  };

  const buildMailtoHref = (opts: {
    category: string;
    name: string;
    email: string;
    phone: string;
    message: string;
    inquiryId?: string;
  }) => {
    const subject = `[계약서·생활법률 해독기 문의] [${opts.category}] ${opts.name || "고객"}`;
    const body = buildPlainBody(opts);
    return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const copyText = async (text: string, setFlag: (v: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setFlag(true);
    window.setTimeout(() => setFlag(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName) {
      setErrorMsg("성함(또는 닉네임)을 입력해주세요.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg("올바른 회신 이메일 주소를 입력해주세요.");
      return;
    }
    if (trimmedMessage.length < 5) {
      setErrorMsg("문의 내용을 5자 이상 입력해주세요.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          name: trimmedName,
          email: trimmedEmail,
          phone: phone.trim(),
          message: trimmedMessage,
          website,
          pageUrl: typeof window !== "undefined" ? window.location.href : "",
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.success) {
        setErrorMsg(
          data?.error ||
            `문의 접수 중 오류가 발생했습니다. ${CONTACT_EMAIL}으로 직접 메일을 보내주세요.`
        );
        return;
      }

      const draftOpts = {
        category,
        name: trimmedName,
        email: trimmedEmail,
        phone: phone.trim(),
        message: trimmedMessage,
        inquiryId: data.inquiryId,
      };

      setSubmitted({
        inquiryId: String(data.inquiryId || ""),
        emailSent: Boolean(data.emailSent),
        savedToCrm: Boolean(data.savedToCrm),
        message: String(data.message || "문의가 접수되었습니다."),
        recipient: String(data.recipient || CONTACT_EMAIL),
        mailtoHref: buildMailtoHref(draftOpts),
        plainBody: buildPlainBody(draftOpts),
      });

      trackLawEvent("contact_submit", {
        category,
        email_sent: Boolean(data.emailSent),
      });

      setName("");
      setEmail("");
      setPhone("");
      setMessage("");
      setWebsite("");
    } catch {
      setErrorMsg(
        `네트워크 오류로 문의 전송에 실패했습니다. ${CONTACT_EMAIL}으로 직접 메일을 보내주세요.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="bg-[#0F172A] px-6 py-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold">문의 내용 작성</h2>
            <p className="text-xs text-slate-300">
              담당자 이메일({CONTACT_EMAIL})로 문의가 전달됩니다.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => copyText(CONTACT_EMAIL, setCopiedEmail)}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition cursor-pointer"
        >
          {copiedEmail ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span>이메일 복사됨</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-amber-400" />
              <span>{CONTACT_EMAIL}</span>
            </>
          )}
        </button>
      </div>

      {/* 법률 자문 제외 고지 */}
      <div className="bg-amber-50 border-b border-amber-200/80 px-6 py-3 flex items-start gap-2.5 text-xs text-amber-950">
        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          ※ 개별 사건에 대한 법률 자문·변호사 상담은 제공하지 않으며, 서비스 이용·오류 신고·콘텐츠 제보 및 제휴 문의를 받습니다.
        </p>
      </div>

      {submitted ? (
        <div className="p-6 sm:p-8 space-y-4 text-center">
          <div className="mx-auto flex w-12 h-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-slate-900">문의 작성이 완료되었습니다</h3>
            <p className="text-xs text-slate-500 font-mono">접수번호: {submitted.inquiryId}</p>
          </div>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-4 text-left">
            {submitted.message}
          </p>

          {!submitted.emailSent && (
            <div className="flex flex-col sm:flex-row gap-2.5">
              <a
                href={submitted.mailtoHref}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-4 py-3 text-xs sm:text-sm font-bold text-white hover:bg-slate-800 transition shadow-xs"
              >
                <ExternalLink className="w-4 h-4 text-amber-400" />
                <span>이메일 앱으로 바로 보내기 ({CONTACT_EMAIL})</span>
              </a>
              <button
                type="button"
                onClick={() => copyText(submitted.plainBody, setCopiedDraft)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              >
                {copiedDraft ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>내용 복사됨</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>문의 내용 복사</span>
                  </>
                )}
              </button>
            </div>
          )}

          <div className="pt-2">
            <button
              type="button"
              onClick={() => setSubmitted(null)}
              className="rounded-xl border border-slate-300 px-5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              새 문의 작성하기
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4 text-xs sm:text-sm">
          {/* Honeypot */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="law-contact-website">Website</label>
            <input
              id="law-contact-website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1.5 text-xs">
                문의 유형
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 focus:border-slate-900 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1.5 text-xs">
                성함 / 닉네임 <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="예: 홍길동"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs sm:text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1.5 text-xs">
                회신 받으실 이메일 <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs sm:text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1.5 text-xs">
                연락처 (선택)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="예: 010-1234-5678"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs sm:text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1.5 text-xs">
              문의 내용 <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="서비스 이용 문의, 용어 해설 수정 제보, 오류 제보 또는 제휴 문의 내용을 자세히 적어주세요."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs sm:text-sm focus:border-slate-900 focus:outline-none resize-y"
            />
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <div className="text-[11px] text-slate-500">
              직접 메일 발송:{" "}
              <a
                href={buildMailtoHref({ category, name, email, phone, message })}
                className="font-semibold text-slate-700 hover:text-amber-600 underline"
              >
                {CONTACT_EMAIL}
              </a>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-6 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60 transition shadow-xs cursor-pointer"
            >
              <Send className="w-4 h-4 text-amber-400" />
              <span>{submitting ? "전송 중..." : "문의 보내기"}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
