import { AlertTriangle, RefreshCw } from 'lucide-react';
import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let msg = error?.message || 'حدث خطأ غير متوقع في التطبيق.';
    try {
      const parsed = JSON.parse(msg);
      if (parsed && parsed.error) {
        if (String(parsed.error).includes('Quota exceeded')) {
          msg =
            'تم تجاوز الحصة المجانية اليومية لقاعدة البيانات السحابية. سيتم إعادة التعيين تلقائياً غداً.';
        } else if (String(parsed.error).includes('permission')) {
          msg =
            'ليس لديك صلاحية كافية لتنفيذ هذه العملية في قاعدة البيانات السحابية.';
        } else {
          msg = String(parsed.error);
        }
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: msg };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4 shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 mx-auto flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-bold text-slate-900">
              تنبيه في نظام الحوزة العلمية
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[46px] rounded-xl bg-emerald-800 text-white text-sm font-medium hover:bg-emerald-900 inline-flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>إعادة تحميل التطبيق</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
