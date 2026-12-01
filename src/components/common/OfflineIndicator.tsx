import React from 'react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  return (
    <div
      className={`inline-flex select-none items-center gap-2 rounded-[14px] border px-3 py-1 text-[15px] font-medium ${
        isOnline ? 'border-line bg-surface text-ink-soft' : 'border-low bg-surface text-low'
      }`}
      title={isOnline ? 'Internet connected' : 'No internet connection'}
    >
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${isOnline ? 'bg-action' : 'bg-low'}`} />
      <span>{isOnline ? 'Online' : 'Offline'}</span>
    </div>
  );
};
