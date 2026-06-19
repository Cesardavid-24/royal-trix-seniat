const mysql = require('mysql2/promise');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

require('dotenv').config();
// Creamos el pool de conexiones apuntando a MariaDB
const pool = mysql.createPool(process.env.DB_URI || 'mysql://root:@localhost:3306/sistema_facturacion');

let isOnline = true;

// Inicializamos la base de datos local SQLite para contingencia
const localDbPath = path.join(__dirname, '../offline.sqlite');
const localDb = new sqlite3.Database(localDbPath, (err) => {
    if (err) console.error("Error inicializando SQLite local:", err.message);
    else console.log("Base de datos local SQLite iniciada.");
});

// Crear tablas de contingencia
localDb.run(`
    CREATE TABLE IF NOT EXISTS offline_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        endpoint TEXT,
        payload TEXT,
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
`);

localDb.run(`
    CREATE TABLE IF NOT EXISTS correlativos_offline (
        tipo_documento TEXT PRIMARY KEY,
        ultimo_numero INTEGER DEFAULT 0
    )
`);

// Verificación inicial de MariaDB
pool.getConnection()
    .then(connection => {
        console.log("Conexión a MariaDB exitosa (sistema_facturacion).");
        connection.release();
    })
    .catch(error => {
        console.error("Error conectando a MariaDB al iniciar:", error.message);
        isOnline = false;
    });

// Ping periódico para detectar conexión/desconexión
setInterval(async () => {
    try {
        const conn = await pool.getConnection();
        conn.release();
        if (!isOnline) {
            console.log("Conexión a MariaDB recuperada. Modo ONLINE.");
            isOnline = true;
        }
    } catch (e) {
        if (isOnline) {
            console.warn("Se perdió la conexión a MariaDB. Cambiando a Modo OFFLINE.");
            isOnline = false;
        }
    }
}, 5000);

const getStatus = () => isOnline ? 'online' : 'offline';

const query = async (sql, params) => {
    if (!isOnline) throw new Error("SISTEMA_OFFLINE");
    return pool.query(sql, params);
};

const getConnection = async () => {
    if (!isOnline) throw new Error("SISTEMA_OFFLINE");
    return pool.getConnection();
};

const enqueueOffline = (endpoint, payload) => {
    return new Promise((resolve, reject) => {
        const stmt = localDb.prepare("INSERT INTO offline_queue (endpoint, payload) VALUES (?, ?)");
        stmt.run(endpoint, JSON.stringify(payload), function(err) {
            if (err) reject(err);
            else resolve(this.lastID);
        });
        stmt.finalize();
    });
};

const sqliteQuery = (sql, params = []) => {
    return new Promise((resolve, reject) => {
        localDb.all(sql, params, (err, rows) => {
            if (err) reject(err);
            else resolve(rows);
        });
    });
};

const sqliteRun = (sql, params = []) => {
    return new Promise((resolve, reject) => {
        localDb.run(sql, params, function(err) {
            if (err) reject(err);
            else resolve(this);
        });
    });
};

module.exports = { 
    pool, 
    query, 
    getConnection, 
    getStatus, 
    enqueueOffline, 
    sqliteQuery, 
    sqliteRun 
};
