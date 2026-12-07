export const INSTITUTIONAL_DOMAIN = 'uncp.edu.pe'

/** RNF-03: acceso con correo institucional (sin captchas visuales, WCAG 3.3.8). */
export const isInstitutionalEmail = (email: string) => email.trim().toLowerCase().endsWith(`@${INSTITUTIONAL_DOMAIN}`)
