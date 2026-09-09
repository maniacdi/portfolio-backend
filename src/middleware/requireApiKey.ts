import { createHash, timingSafeEqual } from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { config } from '../config/env';

/**
 * Protege las rutas de escritura (POST/PUT/DELETE).
 *
 * CORS no sirve para esto: solo lo respetan los navegadores, y cualquier
 * cliente HTTP (curl, Postman, un script) lo ignora. Sin esta comprobación,
 * quien conozca la URL de la API puede crear, editar o borrar contenido.
 *
 * Falla cerrado: si `ADMIN_API_KEY` no está configurada, se rechaza la
 * escritura en lugar de dejarla pasar.
 */

/** Hash de longitud fija: permite comparar en tiempo constante sin filtrar la longitud de la clave. */
function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

function extractKey(req: Request): string | null {
  const header = req.header('x-api-key');
  if (header) return header.trim();

  const auth = req.header('authorization');
  if (auth?.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }

  return null;
}

export function requireApiKey(req: Request, res: Response, next: NextFunction) {
  const expected = config.adminApiKey;

  if (!expected) {
    console.error('ADMIN_API_KEY no configurada: escritura rechazada');
    return res.status(503).json({
      success: false,
      error: 'Escritura no disponible: falta configurar ADMIN_API_KEY en el servidor',
    });
  }

  const provided = extractKey(req);

  if (!provided || !timingSafeEqual(digest(provided), digest(expected))) {
    return res.status(401).json({ success: false, error: 'No autorizado' });
  }

  return next();
}
