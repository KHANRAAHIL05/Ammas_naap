export function authReturnUrl(origin:string) {
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin+'/';
  return 'https://ammas-naap.vercel.app/';
}
