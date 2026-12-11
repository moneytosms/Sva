export function isShowcaseEnabled(): boolean {
  return process.env.NEXT_PUBLIC_SVA_SHOWCASE === "1";
}
