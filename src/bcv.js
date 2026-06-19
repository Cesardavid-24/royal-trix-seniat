const https = require('https');

require('dotenv').config();

async function obtenerTasaBCV() {
    return new Promise((resolve, reject) => {
        const url = process.env.BCV_API_URL || 'https://ve.dolarapi.com/v1/dolares/oficial';
        https.get(url, (res) => {
            let data = '';

            res.on('data', (chunk) => {
                data += chunk;
            });

            res.on('end', () => {
                try {
                    const parsedData = JSON.parse(data);
                    if (parsedData && parsedData.promedio) {
                        resolve(parsedData.promedio);
                    } else {
                        reject(new Error("Formato inesperado de la API BCV"));
                    }
                } catch (e) {
                    reject(e);
                }
            });

        }).on('error', (err) => {
            reject(err);
        });
    });
}

module.exports = {
    obtenerTasaBCV
};
