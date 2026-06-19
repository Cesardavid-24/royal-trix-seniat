const db = require('./db');

async function inicializarCorrelativos() {
    try {
        const createTableQuery = `
            CREATE TABLE IF NOT EXISTS correlativos_seniat (
                id INT AUTO_INCREMENT PRIMARY KEY,
                tipo_documento VARCHAR(20) UNIQUE,
                ultimo_numero INT DEFAULT 0
            )
        `;
        await db.query(createTableQuery);

        // Insertar valores iniciales para todos los tipos si no existen
        const tipos = ['factura', 'nota_credito', 'nota_debito', 'control'];
        for (const tipo of tipos) {
            const [rows] = await db.query(`SELECT * FROM correlativos_seniat WHERE tipo_documento = ?`, [tipo]);
            if (rows.length === 0) {
                await db.query(`INSERT INTO correlativos_seniat (tipo_documento, ultimo_numero) VALUES (?, 0)`, [tipo]);
            }
            
            // Sincronizar el valor inicial a SQLite
            const actualVal = rows.length > 0 ? rows[0].ultimo_numero : 0;
            await db.sqliteRun(`INSERT OR REPLACE INTO correlativos_offline (tipo_documento, ultimo_numero) VALUES (?, ?)`, [tipo, actualVal]);
        }
    } catch (e) {
        console.warn("No se pudieron inicializar correlativos en MariaDB (posiblemente offline). Usando SQLite local.");
    }
}

// Llamamos a la inicialización al cargar el módulo
inicializarCorrelativos().catch(console.error);

async function obtenerSiguienteCorrelativo(tipo_documento = 'factura') {
    let sigDoc = 1;
    let sigCtrl = 1;

    if (db.getStatus() === 'online') {
        const [rowsDoc] = await db.query(`SELECT ultimo_numero FROM correlativos_seniat WHERE tipo_documento = ?`, [tipo_documento]);
        if (rowsDoc.length > 0) sigDoc = rowsDoc[0].ultimo_numero + 1;

        const [rowsCtrl] = await db.query(`SELECT ultimo_numero FROM correlativos_seniat WHERE tipo_documento = 'control'`);
        if (rowsCtrl.length > 0) sigCtrl = rowsCtrl[0].ultimo_numero + 1;
    } else {
        // MODO OFFLINE: Leer de SQLite
        const rowsDoc = await db.sqliteQuery(`SELECT ultimo_numero FROM correlativos_offline WHERE tipo_documento = ?`, [tipo_documento]);
        if (rowsDoc.length > 0) sigDoc = rowsDoc[0].ultimo_numero + 1;

        const rowsCtrl = await db.sqliteQuery(`SELECT ultimo_numero FROM correlativos_offline WHERE tipo_documento = 'control'`);
        if (rowsCtrl.length > 0) sigCtrl = rowsCtrl[0].ultimo_numero + 1;
    }

    const numDocStr = String(sigDoc).padStart(6, '0');
    const numControlStr = `00-${String(sigCtrl).padStart(6, '0')}`;

    return {
        numero_factura: numDocStr,
        numero_control: numControlStr,
        numero_entero: sigDoc,
        control_entero: sigCtrl
    };
}

async function avanzarCorrelativo(tipo_documento = 'factura') {
    if (db.getStatus() === 'online') {
        await db.query(`UPDATE correlativos_seniat SET ultimo_numero = ultimo_numero + 1 WHERE tipo_documento = ?`, [tipo_documento]);
        await db.query(`UPDATE correlativos_seniat SET ultimo_numero = ultimo_numero + 1 WHERE tipo_documento = 'control'`);
        
        // Sincronizar el avance a SQLite para mantener la paridad por si se cae
        await db.sqliteRun(`UPDATE correlativos_offline SET ultimo_numero = ultimo_numero + 1 WHERE tipo_documento = ?`, [tipo_documento]);
        await db.sqliteRun(`UPDATE correlativos_offline SET ultimo_numero = ultimo_numero + 1 WHERE tipo_documento = 'control'`);
    } else {
        // Avanzar solo en SQLite local
        await db.sqliteRun(`UPDATE correlativos_offline SET ultimo_numero = ultimo_numero + 1 WHERE tipo_documento = ?`, [tipo_documento]);
        await db.sqliteRun(`UPDATE correlativos_offline SET ultimo_numero = ultimo_numero + 1 WHERE tipo_documento = 'control'`);
    }
}

module.exports = {
    obtenerSiguienteCorrelativo,
    avanzarCorrelativo
};
