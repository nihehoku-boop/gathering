/** The site's own address for sitemaps and robots.txt, without a trailing slash */
export const siteUrl = () => {
  const url = process.env.NEXTAUTH_URL || 'https://colletro.com'
  return (url.startsWith('http') ? url : `https://${url}`).replace(/\/$/, '')
}
