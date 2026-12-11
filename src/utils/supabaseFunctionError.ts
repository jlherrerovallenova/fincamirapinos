/**
 * Extrae el mensaje real devuelto por una Edge Function de Supabase.
 * Cuando la función devuelve HTTP 4xx/5xx, supabase.functions.invoke() asigna
 * error.message = "Edge Function returned a non-2xx status code" y guarda la
 * respuesta original (con el JSON { error: "..." }) en error.context.
 */
export async function getEdgeFunctionErrorMessage(
  error: any,
  data?: any,
  fallback = 'Error desconocido en el servidor'
): Promise<string> {
  let rawMessage: string | undefined = data?.error;

  if (!rawMessage && error?.context) {
    try {
      const response: Response =
        typeof error.context.clone === 'function' ? error.context.clone() : error.context;

      if (typeof response.text === 'function') {
        const text = await response.text();
        if (text) {
          try {
            const parsed = JSON.parse(text);
            rawMessage = parsed?.error || parsed?.message || text;
          } catch {
            rawMessage = text;
          }
        }
      }
    } catch {
      // Fallback al mensaje por defecto del error si no se puede leer el stream
    }
  }

  const finalMessage = rawMessage || error?.message || fallback;
  return formatEmailServiceError(finalMessage);
}

function formatEmailServiceError(message: string): string {
  const lower = message.toLowerCase();

  if (lower.includes('daily email sending quota')) {
    return 'Se ha alcanzado el límite diario de envío de correos en Resend. Espera a que se reinicie la cuota diaria o amplía el plan en Resend.';
  }

  if (lower.includes('monthly email sending quota')) {
    return 'Se ha alcanzado el límite mensual de envío de correos en Resend. Es necesario ampliar el plan o esperar al próximo ciclo.';
  }

  if (lower.includes('invalid `to` field')) {
    return 'La dirección de correo electrónico del destinatario no tiene un formato válido.';
  }

  if (
    lower.includes('api key is invalid') ||
    lower.includes('missing resend_api_key') ||
    lower.includes('resend_api_key no configurada')
  ) {
    return 'La clave API de Resend no es válida o no está configurada en Supabase.';
  }

  return message;
}
