export const farPlane = 4800;
export const nearPlane = (height: number) => Math.max(0.4, height / 30);
export const overviewScale = (aspect: number) => aspect < 1 ? Math.min(2.7, 1.24 / aspect) : 1;
