import React, { useState } from 'react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { Button, Sheet } from '../../ui';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // If already running standalone, hide
  if (isInstalled) {
    return null;
  }

  // Chromium / Android / Desktop flow
  if (isInstallable) {
    return (
      <Button variant="secondary" onClick={install} title="Install POS app to the home screen">
        Install app
      </Button>
    );
  }

  // iOS Safari flow
  if (isIOS) {
    return (
      <>
        <Button variant="secondary" onClick={() => setShowIOSGuide(true)} title="Install POS on iPad or iPhone">
          Install app
        </Button>

        {showIOSGuide && (
          <Sheet open title="Install Stella POS" onClose={() => setShowIOSGuide(false)}>
            <div className="space-y-3 text-[16px] text-ink">
              <p className="rounded-[14px] border border-line bg-surface px-3 py-2">
                <span className="font-bold">Step 1.</span> Tap the Share icon on the Safari toolbar.
              </p>
              <p className="rounded-[14px] border border-line bg-surface px-3 py-2">
                <span className="font-bold">Step 2.</span> Scroll down and tap Add to Home Screen.
              </p>
              <Button full onClick={() => setShowIOSGuide(false)}>
                Got it
              </Button>
            </div>
          </Sheet>
        )}
      </>
    );
  }

  return null;
};
