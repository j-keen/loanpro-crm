import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle, X, Megaphone, Pin, Clock, CheckCircle } from 'lucide-react';

export const UsageHelp: React.FC = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [position, setPosition] = useState({ top: 0, left: 0 });
    const buttonRef = useRef<HTMLButtonElement>(null);

    const toggleOpen = () => {
        if (!isOpen && buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect();
            // Calculate position to show below the button, aligned to the right if possible
            // Default width of popup is w-80 (20rem = 320px)
            const popupWidth = 320;
            let left = rect.left + window.scrollX;

            // If it goes off-screen to the right, align it to the right logic or shift it left
            if (rect.left + popupWidth > window.innerWidth) {
                left = (rect.right + window.scrollX) - popupWidth;
            }

            // If it's too close to the left edge? (optional check)
            if (left < 10) left = 10;

            setPosition({
                top: rect.bottom + window.scrollY + 8, // 8px gap
                left: left
            });
        }
        setIsOpen(!isOpen);
    };

    // Close on scroll to prevent detached UI
    useEffect(() => {
        if (isOpen) {
            const handleScroll = () => setIsOpen(false);
            window.addEventListener('scroll', handleScroll, { capture: true });
            return () => window.removeEventListener('scroll', handleScroll, { capture: true });
        }
    }, [isOpen]);

    const HelpContent = (
        <div className="fixed inset-0 z-[100] flex items-start justify-start">
            {/* Backdrop to close on click outside */}
            <div className="fixed inset-0 bg-transparent" onClick={() => setIsOpen(false)} />

            <div
                className="absolute w-80 bg-white rounded-xl shadow-xl border border-slate-100 z-[101] animate-in fade-in zoom-in-95 duration-200 overflow-hidden"
                style={{
                    top: position.top,
                    left: position.left
                }}
            >
                <div className="flex items-center justify-between p-4 border-b border-slate-50">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2 text-sm">
                        <Megaphone size={16} className="text-blue-500" />
                        공지사항 이용 가이드
                    </h3>
                    <button
                        onClick={() => setIsOpen(false)}
                        className="text-slate-400 hover:text-slate-600"
                    >
                        <X size={16} />
                    </button>
                </div>

                <div className="p-4 space-y-4 max-h-[60vh] overflow-y-auto custom-scrollbar">
                    {/* Section 1 */}
                    <div className="space-y-2">
                        <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                            공지 작성 및 대상
                        </h4>
                        <p className="text-xs text-slate-500 leading-relaxed pl-3">
                            전체 공지뿐만 아니라 특정 <strong>팀</strong>이나 <strong>직급</strong>(팀장, 팀원 등)을 대상으로 지정하여 발송할 수 있습니다.
                        </p>
                    </div>

                    {/* Section 2 */}
                    <div className="space-y-2">
                        <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                            <Pin size={12} className="text-slate-900" />
                            중요도 및 고정
                        </h4>
                        <p className="text-xs text-slate-500 leading-relaxed pl-3">
                            <strong>긴급</strong> 공지는 팝업으로 강제 노출되며 확인해야만 사라집니다. 중요한 소식은 <strong>상단 고정</strong>을 체크하세요.
                        </p>
                    </div>

                    {/* Section 3 */}
                    <div className="space-y-2">
                        <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                            <Clock size={12} className="text-slate-900" />
                            게시 기간 설정
                        </h4>
                        <p className="text-xs text-slate-500 leading-relaxed pl-3">
                            <strong>예약 게시</strong>(시작일)와 <strong>자동 만료</strong>(종료일)를 설정할 수 있습니다. 기간이 지나면 '지난 공지' 탭으로 이동됩니다.
                        </p>
                    </div>

                    {/* Section 4 */}
                    <div className="space-y-2">
                        <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                            <CheckCircle size={12} className="text-slate-900" />
                            읽음 확인
                        </h4>
                        <p className="text-xs text-slate-500 leading-relaxed pl-3">
                            관리자와 팀장은 팀원들이 공지를 언제 읽었는지 <strong>실시간</strong>으로 확인할 수 있습니다.
                        </p>
                    </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-b-xl border-t border-slate-50 text-[10px] text-slate-400 text-center">
                    문의사항은 관리자에게 연락바랍니다.
                </div>
            </div>
        </div>
    );

    return (
        <>
            <button
                ref={buttonRef}
                onClick={toggleOpen}
                className={`p-1.5 rounded-full transition-colors ${isOpen ? 'text-blue-600 bg-blue-50' : 'text-slate-400 hover:text-blue-600 hover:bg-blue-50'}`}
                title="공지사항 이용 가이드"
            >
                <HelpCircle size={18} />
            </button>
            {isOpen && createPortal(HelpContent, document.body)}
        </>
    );
};
