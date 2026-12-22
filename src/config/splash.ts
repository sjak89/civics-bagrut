/**
 * The screens of the iPhones that run a current iOS: width and height in points, and pixels per
 * point. iOS shows a launch image only when its size fits the screen exactly.
 * After a change run `npm run icons`, which draws the images into `public/splash`.
 */
export const splashScreens = [
  { width: 375, height: 667, scale: 2 }, // SE 2 and 3
  { width: 375, height: 812, scale: 3 }, // 11 Pro, 12 mini, 13 mini
  { width: 390, height: 844, scale: 3 }, // 12, 13, 14, 16e
  { width: 393, height: 852, scale: 3 }, // 14 Pro, 15, 16
  { width: 402, height: 874, scale: 3 }, // 16 Pro, 17, 18 Pro
  { width: 414, height: 896, scale: 2 }, // XR, 11
  { width: 414, height: 896, scale: 3 }, // XS Max, 11 Pro Max
  { width: 420, height: 912, scale: 3 }, // Air
  { width: 428, height: 926, scale: 3 }, // 12 Pro Max, 13 Pro Max, 14 Plus
  { width: 430, height: 932, scale: 3 }, // 14 Pro Max, 15 Plus, 16 Plus
  { width: 440, height: 956, scale: 3 }, // 16 Pro Max, 17 Pro Max, 18 Pro Max
];

export const splashFile = ({ width, height, scale }: (typeof splashScreens)[number]) =>
  `/splash/${width * scale}x${height * scale}.png`;
