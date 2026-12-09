// Función de Vercel. Usa la API ya compilada con tsc, que conserva los metadatos de decoradores de NestJS.
module.exports = require('../apps/api/dist/serverless').default;
