/**
 * Cliente HTTP para comunicarse con el Proveedor Autorizado de Certificación (PAC).
 * En producción, la URL base apuntará al servidor del PAC real.
 */

// Usamos la URL local para probar con el simulador que creamos
require('dotenv').config();
const PAC_BASE_URL = process.env.PAC_BASE_URL || 'http://localhost:3010/api/pac';

/**
 * Envía los datos del documento al PAC para ser firmado.
 * @param {Object} datosFactura - JSON con los datos de la factura/nota.
 * @param {String} tipoDocumento - 'factura', 'nota_credito' o 'nota_debito'.
 * @returns {Promise<Object>} - Retorna los datos de aprobación (Firma, QR, etc).
 */
async function enviarDocumentoAlPAC(datosFactura, tipoDocumento) {
    try {
        const payload = {
            tipo_documento: tipoDocumento,
            datos_cifrados: datosFactura
        };

        const response = await fetch(`${PAC_BASE_URL}/firmar-documento`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(`HTTP Status: ${response.status} - ${response.statusText}`);
        }

        const result = await response.json();
        
        if (!result.success) {
            throw new Error(result.error || result.mensaje || 'Error desconocido del PAC');
        }

        return result.datos_aprobacion;
    } catch (error) {
        console.error("Error en la comunicación con el PAC:", error);
        throw error;
    }
}

module.exports = {
    enviarDocumentoAlPAC
};
