const MIN_PIN_LENGTH = 8;
const MAX_PIN_LENGTH = 64;

export function isValidPinFormat(pin: string): boolean {
  return (
    typeof pin === "string" &&
    pin.length >= MIN_PIN_LENGTH &&
    pin.length <= MAX_PIN_LENGTH &&
    /[A-Za-z0-9]/.test(pin) &&
    /[^A-Za-z0-9\s]/.test(pin) &&
    /^[\x21-\x7e]+$/.test(pin)
  );
}
