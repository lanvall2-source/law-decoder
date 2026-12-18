import type { Metadata } from "next";
import { ContactForm } from "@/components/contact/ContactForm";

export const metadata: Metadata = {
  title: "문의하기",
  description:
    "계약서·생활법률 해독기 서비스 이용 문의, 법률용어 제보, 오류 신고 및 협업 제휴 문의를 남겨주세요.",
};

export default function ContactPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-2">
        <span className="inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
          고객지원 &amp; 제휴 문의
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          계약서·생활법률 해독기 문의하기
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          서비스 사용 중 개선 의견, 오류 제보, 추가 희망 기능이나 제휴 문의가 있으시면 아래 양식으로 보내주세요.
          담당자 이메일(<a href="mailto:lanvall2@gmail.com" className="font-semibold text-slate-900 underline">lanvall2@gmail.com</a>)로 접수됩니다.
        </p>
      </div>

      <ContactForm />
    </div>
  );
}
