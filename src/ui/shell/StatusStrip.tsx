import { OfflineIndicator } from '../../components/common/OfflineIndicator';

/** Always-present connection status, shown once on every section. */
export function StatusStrip() {
  return (
    <div className="no-print flex justify-end px-4 pt-2 md:px-6">
      <OfflineIndicator />
    </div>
  );
}
