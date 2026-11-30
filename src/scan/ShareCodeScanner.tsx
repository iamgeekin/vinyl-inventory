import { checkShareCode } from '../friends/code';
import CameraScanner from './CameraScanner';
import { detectQr } from './detector';

/** Reports the first wishlist code the camera sees as a QR code. A link to a wishlist counts. */
export default function ShareCodeScanner({ onFound }: { onFound: (code: string) => void }) {
  return (
    <CameraScanner
      detect={detectQr}
      onFound={(text) => {
        const check = checkShareCode(text);
        if (check.kind !== 'wishlist') return false;
        onFound(check.code);
        return true;
      }}
      hint="Point at the QR code on your friend’s screen"
      fallback="Type or paste the code or link instead."
    />
  );
}
