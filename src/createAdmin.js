const db = require('./db');
const bcrypt = require('bcrypt');

async function createAdmin() {
    try {
        const hashedPassword = await bcrypt.hash('admin', 10);
        await db.query(
            "INSERT INTO usuarios (username, password_hash, nombre_completo, rol, activo) VALUES (?, ?, ?, ?, ?)",
            ['admin', hashedPassword, 'Administrador', 'admin', 1]
        );
        console.log("Usuario 'admin' (contraseña: 'admin') creado exitosamente.");
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            console.log("El usuario 'admin' ya existe.");
        } else {
            console.error("Error creando el usuario:", error);
        }
    }
    process.exit();
}

createAdmin();
