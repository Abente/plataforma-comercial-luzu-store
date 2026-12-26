/** La demo no tiene base ni servidor: esto no debería ejecutarse nunca, porque hasDatabase es false. */
const unavailable = () => Promise.reject(new Error("La demo no tiene servidor"));
export const asPublic = unavailable;
export const asAccess = unavailable;
export const asStaff = unavailable;
export const clientHash = unavailable;
export const dbErrorCode = () => undefined;
