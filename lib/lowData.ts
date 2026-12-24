/** On if the student chose it, or else if the browser asks to save data. */
export function lowData() {
  try {
    const choice = localStorage.getItem("lowData");
    return choice ? choice === "1" : !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  } catch {
    return false;
  }
}
