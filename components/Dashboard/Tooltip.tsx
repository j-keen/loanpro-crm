import React from 'react';

interface TooltipProps {
  content: string;
  children: React.ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
}

const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  position = 'top'
}) => {
  const positionClasses = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  };

  const arrowClasses = {
    top: 'top-full left-1/2 -translate-x-1/2 border-t-slate-800 border-l-transparent border-r-transparent border-b-transparent',
    bottom: 'bottom-full left-1/2 -translate-x-1/2 border-b-slate-800 border-l-transparent border-r-transparent border-t-transparent',
    left: 'left-full top-1/2 -translate-y-1/2 border-l-slate-800 border-t-transparent border-b-transparent border-r-transparent',
    right: 'right-full top-1/2 -translate-y-1/2 border-r-slate-800 border-t-transparent border-b-transparent border-l-transparent',
  };

  return (
    <div className="relative inline-block group/tooltip">
      {children}
      <div
        className={`absolute ${positionClasses[position]} px-3 py-2
                    bg-slate-800 text-white text-xs rounded-lg
                    opacity-0 invisible group-hover/tooltip:opacity-100 group-hover/tooltip:visible
                    transition-all duration-200 z-50 pointer-events-none
                    whitespace-nowrap max-w-xs`}
      >
        <span className="whitespace-normal">{content}</span>
        <div
          className={`absolute border-4 ${arrowClasses[position]}`}
        />
      </div>
    </div>
  );
};

export default Tooltip;
