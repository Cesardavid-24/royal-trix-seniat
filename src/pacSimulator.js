const express = require('express');
const crypto = require('crypto');
const router = express.Router();

/**
 * Ruta simulada del Proveedor Autorizado de Certificación (PAC) del SENIAT.
 * Simula la recepción de un documento (Factura, Nota de Crédito o Nota de Débito),
 * su firma electrónica y la generación de datos para el QR.
 */
router.post('/firmar-documento', (req, res) => {
    try {
        // En una implementación real, el frontend o el backend envía el JSON
        // cifrado o el payload con los datos del documento
        const { datos_cifrados, tipo_documento, hash_documento } = req.body;

        // Validar que vengan los datos mínimos
        if (!tipo_documento) {
            return res.status(400).json({ 
                success: false,
                error: "Falta especificar el tipo_documento (factura, nota_credito, nota_debito)" 
            });
        }

        // Simular un ligero tiempo de procesamiento de red (500ms)
        setTimeout(() => {
            // 1. Simular la obtención o generación del Hash
            // Si no envían el hash, lo calculamos basado en el contenido cifrado o un string aleatorio
            const hashToSign = hash_documento || crypto.createHash('sha256').update(JSON.stringify(datos_cifrados || Date.now())).digest('hex');

            // 2. Simular la generación de una Firma Digital (Sello del proveedor)
            // Se usa HMAC simulando que el PAC usa una llave privada para firmar el Hash
            const firmaDigitalSimulator = crypto.createHmac('sha256', 'LLAVE_SECRETA_PAC_SIMULADOR')
                                              .update(hashToSign)
                                              .digest('base64');

            // 3. Generar un correlativo/identificador único de aprobación del proveedor
            const idDocumentoPac = 'PAC-' + crypto.randomBytes(6).toString('hex').toUpperCase();

            // 4. Generar la data del código QR
            // La Providencia del SENIAT indica que el QR debe llevar a una URL o contener info clave
            // Aquí simulamos la URL de validación que se incrustará en el QR del PDF
            const baseUrl = process.env.PAC_SIMULATOR_URL || 'https://simulador-pac.seniat.gob.ve/verificar';
            const urlQR = `${baseUrl}?id=${idDocumentoPac}&hash=${hashToSign.substring(0,10)}`;

            // 5. Responder al sistema con los datos aprobados
            res.status(200).json({
                success: true,
                mensaje: `${tipo_documento.replace('_', ' ').toUpperCase()} procesada y aprobada con éxito.`,
                datos_aprobacion: {
                    estado_pac: 'aprobado',
                    id_documento_pac: idDocumentoPac,
                    hash_documento: hashToSign,
                    firma_digital: firmaDigitalSimulator,
                    qr_data: urlQR, // Esto es lo que el frontend o backend usará para pintar el QR
                    fecha_aprobacion: new Date().toISOString()
                }
            });
        }, 500);

    } catch (error) {
        console.error("Error en el simulador PAC:", error);
        res.status(500).json({ success: false, error: "Error interno en el servidor PAC simulado" });
    }
});

module.exports = router;
