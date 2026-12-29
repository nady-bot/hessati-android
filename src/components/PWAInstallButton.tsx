import {Download, Share, Smartphone, WifiOff, X} from 'lucide-react';
import {useState} from 'react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';

interface InstallGuideModalProps {
  isIOS: boolean;
  onClose: () => void;
}

function InstallGuideModal({isIOS, onClose}: InstallGuideModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="animate-modal-rise w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            تثبيت تطبيق «حصتي» على هاتفك
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {isIOS ? (
            <ol className="space-y-2.5">
              <li>
                1. تأكد أنك فاتح الرابط في متصفح <strong>Safari</strong> مباشرة.
              </li>
              <li>
                2. اضغط على زر <strong>مشاركة (Share)</strong> أسفل الشاشة.
              </li>
              <li>
                3. مرر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong> ثم{' '}
                <strong>إضافة</strong>.
              </li>
            </ol>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/60">
                <p className="font-semibold text-slate-900 dark:text-white">على أندرويد (Chrome)</p>
                <ol className="mt-1.5 space-y-1 text-xs">
                  <li>1. افتح رابط التطبيق في متصفح Chrome خارج المعاينة.</li>
                  <li>
                    2. اضغط زر القائمة <strong>⋮</strong> أعلى المتصفح.
                  </li>
                  <li>
                    3. اختر <strong>تثبيت التطبيق</strong> أو <strong>إضافة إلى الشاشة الرئيسية</strong>.
                  </li>
                </ol>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/60">
                <p className="font-semibold text-slate-900 dark:text-white">على آيفون (Safari)</p>
                <ol className="mt-1.5 space-y-1 text-xs">
                  <li>
                    1. اضغط زر <strong>مشاركة (Share)</strong> بالأسفل.
                  </li>
                  <li>
                    2. اختر <strong>إضافة إلى الشاشة الرئيسية</strong>.
                  </li>
                </ol>
              </div>
            </div>
          )}
          <p className="text-xs text-slate-500 dark:text-slate-400">
            بعد التثبيت سيظهر التطبيق بأيقونته على شاشتك الرئيسية ويعمل بدون إنترنت بالكامل.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 min-h-[44px] w-full rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
        >
          حسناً، فهمت
        </button>
      </div>
    </div>
  );
}

export function PWAInstallButton({
  variant = 'full',
}: {
  variant?: 'full' | 'compact' | 'bottomCard';
}) {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  if (variant === 'bottomCard') {
    return (
      <>
        <div className="mx-auto mt-8 flex max-w-6xl flex-col items-stretch justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/70 p-4 sm:flex-row sm:items-center dark:border-teal-800/80 dark:bg-teal-950/30">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                ثبّت «حصتي» مباشرة على هاتفك
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                {isInstallable
                  ? 'اضغط للتثبيت الفوري والعمل أوف لاين بأيقونة مستقلة على شاشتك الرئيسية.'
                  : 'احصل على أيقونة مستقلة على شاشتك الرئيسية لتشغيل الجدول والتنبيهات بدون إنترنت.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleInstallClick()}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 active:scale-[0.98] whitespace-nowrap shrink-0 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            {isIOS ? <Share className="h-4 w-4 shrink-0" /> : <Download className="h-4 w-4 shrink-0" />}
            <span>{isInstallable ? 'تثبيت التطبيق الآن' : isIOS ? 'طريقة التثبيت على آيفون' : 'تثبيت على الهاتف'}</span>
          </button>
        </div>

        {showGuide && <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        className={
          variant === 'compact'
            ? 'inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 whitespace-nowrap shrink-0 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200'
            : 'inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400'
        }
      >
        {isIOS ? <Share className="h-4 w-4 shrink-0" /> : <Download className="h-4 w-4 shrink-0" />}
        <span>{isInstallable ? 'تثبيت التطبيق الآن' : 'تثبيت على الهاتف'}</span>
      </button>

      {showGuide && <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 right-4 z-30 mx-auto flex max-w-md items-center justify-center gap-2 rounded-xl border border-amber-300/70 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 shadow-sm dark:border-amber-700/60 dark:bg-amber-950/90 dark:text-amber-100 md:bottom-6"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>وضع أوف لاين — جميع بياناتك محفوظة وتعمل محلياً على الهاتف</span>
    </div>
  );
}
