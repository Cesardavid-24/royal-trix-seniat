require('dotenv').config();
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3010;
const db = require('./db');
const bcrypt = require('bcrypt');
const correlativos = require('./correlativos');
const bcv = require('./bcv');
const pacSimulator = require('./pacSimulator');
const session = require('express-session');

app.use(express.json()); // Permitir recepción de JSON

// Configuración de la sesión
app.use(session({
    secret: process.env.SESSION_SECRET || 'secreto_super_seguro_123',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false } // false para http (localhost), true para https
}));

// Proteger el acceso a las pantallas mediante URL
app.get('/dashboard.html', (req, res, next) => {
    if (!req.session.user) {
        return res.redirect('/');
    }
    next();
});

// Configurar el simulador PAC
app.use('/api/pac', pacSimulator);

// Configurar el middleware para servir archivos estáticos desde la carpeta 'public'
app.use(express.static(path.join(__dirname, '../public')));

// Ruta principal que entrega la página de login (index.html)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Endpoints para gestión de usuarios
app.get('/api/usuarios', async (req, res) => {
    try {
        const [rows] = await db.query("SELECT id, username, nombre_completo, rol, activo FROM usuarios");
        res.json(rows);
    } catch (error) {
        console.error("Error al obtener usuarios:", error);
        res.status(500).json({ error: "Error en el servidor al obtener los usuarios" });
    }
});

app.post('/api/usuarios', async (req, res) => {
    try {
        const { username, password, nombre_completo, rol } = req.body;
        if (!username || !password || !nombre_completo || !rol) {
            return res.status(400).json({ error: "Faltan datos requeridos (username, password, nombre_completo, rol)" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await db.query("INSERT INTO usuarios (username, password_hash, nombre_completo, rol, activo) VALUES (?, ?, ?, ?, ?)", [username, hashedPassword, nombre_completo, rol, 1]);
        res.status(201).json({ message: "Usuario creado exitosamente" });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: "El usuario ya existe" });
        }
        console.error("Error al registrar usuario:", error);
        res.status(500).json({ error: "Error en el servidor al registrar el usuario" });
    }
});

// Endpoint para hacer login
app.post('/api/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            return res.status(400).json({ error: "Faltan datos de usuario o contraseña" });
        }

        const [rows] = await db.query("SELECT * FROM usuarios WHERE username = ?", [username]);
        if (rows.length === 0) {
            return res.status(401).json({ error: "Usuario no encontrado" });
        }

        const user = rows[0];
        const isMatch = await bcrypt.compare(password, user.password_hash);

        if (!isMatch) {
            return res.status(401).json({ error: "Contraseña incorrecta" });
        }

        // Login exitoso, guardar en sesión
        req.session.user = { 
            username: user.username, 
            nombre: user.nombre_completo, 
            rol: user.rol, 
            activo: user.activo 
        };

        res.status(200).json({
            message: "Login exitoso",
            user: req.session.user
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error en el servidor al hacer login" });
    }
});

// Endpoint para cerrar sesión
app.post('/api/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) {
            return res.status(500).json({ error: 'No se pudo cerrar la sesión' });
        }
        res.clearCookie('connect.sid');
        return res.status(200).json({ message: 'Sesión cerrada correctamente' });
    });
});

// Endpoint para buscar cliente por documento
app.get('/api/clientes/buscar/:doc', async (req, res) => {
    try {
        const doc = req.params.doc;
        const [rows] = await db.query("SELECT * FROM clientes WHERE numero_documento = ?", [doc]);
        if (rows.length > 0) {
            res.json(rows[0]);
        } else {
            res.status(404).json({ error: "Cliente no encontrado" });
        }
    } catch (error) {
        console.error("Error buscando cliente:", error);
        res.status(500).json({ error: "Error interno del servidor" });
    }
});

// Endpoint para guardar una guía de envío
app.post('/api/guias', async (req, res) => {
    try {
        const data = req.body;

        if (db.getStatus() === 'offline') {
            const tempId = (Date.now() % 100000) + 900000; // ID temporal de 6 dígitos
            data.temp_id = tempId;
            await db.enqueueOffline('/api/guias', data);
            return res.status(201).json({
                message: "Guía guardada en modo offline",
                numero_guia: tempId,
                offline: true
            });
        }

        const numeroGuiaOffline = data.temp_id ? String(data.temp_id).padStart(6, '0') : null;

        const sql = `
            INSERT INTO guias_envio (
                remitente_tipo, remitente_doc_tipo, remitente_doc_numero, remitente_nombre, remitente_telefono, remitente_direccion,
                destinatario_doc_tipo, destinatario_doc_numero, destinatario_nombre, destinatario_telefono, modalidad_entrega, destinatario_direccion,
                tipo_envio, cantidad_cajas, peso_fisico, largo, ancho, alto, peso_volumetrico, peso_facturable, descripcion_contenido,
                valor_declarado, cobro_destino, tarifa_kilo, subtotal, iva, total_pagar, numero_guia
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        const values = [
            data.remitente_tipo, data.remitente_doc_tipo, data.remitente_doc_numero, data.remitente_nombre, data.remitente_telefono, data.remitente_direccion,
            data.destinatario_doc_tipo, data.destinatario_doc_numero, data.destinatario_nombre, data.destinatario_telefono, data.modalidad_entrega, data.destinatario_direccion,
            data.tipo_envio, data.cantidad_cajas, data.peso_fisico, data.largo, data.ancho, data.alto, data.peso_volumetrico, data.peso_facturable, data.descripcion_contenido,
            data.valor_declarado, data.cobro_destino, data.tarifa_kilo, data.subtotal, data.iva, data.total_pagar, numeroGuiaOffline
        ];

        const [result] = await db.query(sql, values);
        
        let numeroGuiaFinal = numeroGuiaOffline;
        if (!numeroGuiaFinal) {
            numeroGuiaFinal = String(result.insertId).padStart(6, '0');
            await db.query('UPDATE guias_envio SET numero_guia = ? WHERE id = ?', [numeroGuiaFinal, result.insertId]);
        }

        res.status(201).json({
            message: "Guía guardada exitosamente",
            numero_guia: numeroGuiaFinal
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error en el servidor al guardar la guía" });
    }
});

// Endpoint para obtener los números correlativos
app.get('/api/correlativos', async (req, res) => {
    try {
        const tipo = req.query.tipo || 'factura';
        const datos = await correlativos.obtenerSiguienteCorrelativo(tipo);
        res.json(datos);
    } catch (error) {
        console.error("Error obteniendo correlativos:", error);
        res.status(500).json({ error: "Error interno del servidor al obtener correlativos" });
    }
});

// Endpoint para obtener la tasa BCV
app.get('/api/bcv', async (req, res) => {
    try {
        const tasa = await bcv.obtenerTasaBCV();
        res.json({ tasa });
    } catch (error) {
        console.error("Error obteniendo tasa BCV:", error);
        res.status(500).json({ error: "Error interno del servidor al obtener la tasa BCV" });
    }
});

// Endpoint para historial de guias
app.get('/api/guias', async (req, res) => {
    try {
        const query = `
            SELECT 
                id, 
                numero_guia,
                remitente_nombre, 
                destinatario_nombre, 
                fecha_emision, 
                subtotal, 
                estado 
            FROM guias_envio 
            ORDER BY fecha_emision DESC
        `;
        const [rows] = await db.query(query);
        res.json(rows);
    } catch (error) {
        console.error("Error obteniendo historial de guías:", error);
        res.status(500).json({ error: "Error interno del servidor al obtener historial de guías" });
    }
});

// Endpoint para libro de ventas
app.get('/api/libro-ventas', async (req, res) => {
    try {
        const query = `
            SELECT 
                fecha_emision,
                cliente_tipo_doc,
                cliente_num_doc,
                razon_social,
                numero_factura,
                numero_control,
                tipo_documento,
                factura_afectada_numero,
                total_documento,
                subtotal_exento,
                subtotal_base,
                monto_iva,
                monto_igtf
            FROM (
                SELECT 
                    f.fecha_emision,
                    c.tipo_documento AS cliente_tipo_doc,
                    c.numero_documento AS cliente_num_doc,
                    c.razon_social,
                    f.numero_factura,
                    f.numero_control,
                    f.tipo_documento,
                    NULL AS factura_afectada_numero,
                    f.total_documento,
                    f.subtotal_exento,
                    f.subtotal_base,
                    f.monto_iva,
                    f.monto_igtf
                FROM facturas f
                JOIN clientes c ON f.cliente_id = c.id
                
                UNION ALL
                
                SELECT 
                    n.fecha_emision,
                    c.tipo_documento AS cliente_tipo_doc,
                    c.numero_documento AS cliente_num_doc,
                    c.razon_social,
                    n.nro_documento AS numero_factura,
                    n.nro_control AS numero_control,
                    n.tipo_nota AS tipo_documento,
                    fa.numero_factura AS factura_afectada_numero,
                    n.total_documento,
                    n.subtotal_exento,
                    n.subtotal_base,
                    n.monto_iva,
                    n.monto_igtf
                FROM notas_fiscales n
                JOIN clientes c ON n.cliente_id = c.id
                JOIN facturas fa ON n.id_factura_afectada = fa.id
            ) AS libro
            ORDER BY fecha_emision DESC
        `;
        const [rows] = await db.query(query);
        res.json(rows);
    } catch (error) {
        console.error("Error obteniendo libro de ventas:", error);
        res.status(500).json({ error: "Error interno del servidor al obtener libro de ventas" });
    }
});

// Endpoint para buscar facturas por coincidencia (Autocompletado)
app.get('/api/facturas/buscar', async (req, res) => {
    try {
        const queryStr = req.query.q || '';
        const sql = `
            SELECT f.numero_factura, c.razon_social, f.total_documento, f.estado 
            FROM facturas f
            JOIN clientes c ON f.cliente_id = c.id
            WHERE f.numero_factura LIKE ? AND f.tipo_documento = 'factura' AND f.estado != 'anulada_total'
            ORDER BY f.fecha_emision DESC LIMIT 10
        `;
        const [rows] = await db.query(sql, ['%' + queryStr + '%']);
        res.json(rows);
    } catch (error) {
        console.error("Error buscando facturas:", error);
        res.status(500).json({ error: "Error en el servidor al buscar facturas" });
    }
});

// Endpoint para obtener todos los detalles de una factura específica
app.get('/api/facturas/detalles/:numero', async (req, res) => {
    try {
        const numero = req.params.numero;
        // Obtener cabecera y cliente
        const [factRows] = await db.query(`
            SELECT f.*, c.tipo_documento AS cliente_doc_tipo, c.numero_documento AS cliente_doc_numero, 
                   c.razon_social, c.direccion_fiscal, c.telefono, c.email
            FROM facturas f
            JOIN clientes c ON f.cliente_id = c.id
            WHERE f.numero_factura = ? AND f.tipo_documento = 'factura'
        `, [numero]);

        if (factRows.length === 0) {
            return res.status(404).json({ error: "Factura no encontrada" });
        }
        
        const factura = factRows[0];

        // Obtener detalles (renglones)
        const [detRows] = await db.query(`
            SELECT fd.*, s.codigo AS servicio_codigo
            FROM factura_detalles fd
            JOIN servicios s ON fd.servicio_id = s.id
            WHERE fd.factura_id = ?
        `, [factura.id]);

        factura.detalles = detRows;
        res.json(factura);
    } catch (error) {
        console.error("Error obteniendo detalles de factura:", error);
        res.status(500).json({ error: "Error en el servidor al obtener detalles" });
    }
});

// Endpoint para historial de facturas
app.get('/api/facturas', async (req, res) => {
    try {
        const query = `
            SELECT 
                f.id, 
                f.tipo_documento, 
                f.numero_factura, 
                f.fecha_emision, 
                c.razon_social AS cliente_nombre, 
                f.total_documento, 
                f.monto_iva,
                f.estado 
            FROM facturas f 
            JOIN clientes c ON f.cliente_id = c.id 
            ORDER BY f.fecha_emision DESC
        `;
        const [rows] = await db.query(query);
        res.json(rows);
    } catch (error) {
        console.error("Error obteniendo historial de facturas:", error);
        res.status(500).json({ error: "Error interno del servidor al consultar facturas" });
    }
});

// Endpoint para historial de notas fiscales
app.get('/api/notas', async (req, res) => {
    try {
        const query = `
            SELECT 
                n.id_nota as id, 
                n.tipo_nota as tipo_documento, 
                n.nro_documento as numero_factura, 
                n.fecha_emision, 
                c.razon_social AS cliente_nombre, 
                n.total_documento, 
                n.estado 
            FROM notas_fiscales n 
            JOIN clientes c ON n.cliente_id = c.id 
            ORDER BY n.fecha_emision DESC
        `;
        const [rows] = await db.query(query);
        res.json(rows);
    } catch (error) {
        console.error("Error obteniendo historial de notas:", error);
        res.status(500).json({ error: "Error interno del servidor al consultar notas" });
    }
});

// Endpoint para obtener todos los detalles de una nota específica
app.get('/api/notas/detalles/:numero', async (req, res) => {
    try {
        const numero = req.params.numero;
        const [notaRows] = await db.query(`
            SELECT n.*, c.tipo_documento AS cliente_doc_tipo, c.numero_documento AS cliente_doc_numero, 
                   c.razon_social, c.direccion_fiscal, c.telefono, c.email, fa.numero_factura AS factura_afectada_numero
            FROM notas_fiscales n
            JOIN clientes c ON n.cliente_id = c.id
            JOIN facturas fa ON n.id_factura_afectada = fa.id
            WHERE n.nro_documento = ?
        `, [numero]);

        if (notaRows.length === 0) {
            return res.status(404).json({ error: "Nota no encontrada" });
        }
        
        const nota = notaRows[0];

        const [detRows] = await db.query(`
            SELECT nd.*, s.codigo AS servicio_codigo
            FROM nota_detalles nd
            JOIN servicios s ON nd.servicio_id = s.id
            WHERE nd.nota_id = ?
        `, [nota.id_nota]);

        nota.detalles = detRows;
        // Adaptación para que funcione con generarFacturaPDF y otras funciones
        nota.tipo_documento = nota.tipo_nota;
        nota.numero_factura = nota.nro_documento;
        nota.numero_control = nota.nro_control;
        res.json(nota);
    } catch (error) {
        console.error("Error obteniendo detalles de nota:", error);
        res.status(500).json({ error: "Error en el servidor al obtener detalles de nota" });
    }
});

// Endpoint para procesar y guardar la factura
app.post('/api/facturas', async (req, res) => {
    const data = req.body;

    if (db.getStatus() === 'offline') {
        try {
            const tipoDoc = data.tipo_documento || 'factura';
            const correlativosData = await correlativos.obtenerSiguienteCorrelativo(tipoDoc);
            
            // Asignar los correlativos localmente antes de encolar
            data.numero_factura_asignado = correlativosData.numero_factura;
            data.numero_control_asignado = correlativosData.numero_control;
            
            await db.enqueueOffline('/api/facturas', data);
            await correlativos.avanzarCorrelativo(tipoDoc);
            
            return res.status(201).json({
                message: "Guardado en Modo Offline",
                offline: true,
                numero_factura: correlativosData.numero_factura,
                numero_control: correlativosData.numero_control
            });
        } catch (e) {
            console.error("Error guardando factura offline:", e);
            return res.status(500).json({ error: "Error interno guardando en modo offline" });
        }
    }

    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        // 1. Guardar o actualizar Cliente
        const { tipo_documento, numero_documento, razon_social, direccion_fiscal, telefono, email } = data.cliente;
        let [clientRows] = await conn.query('SELECT id FROM clientes WHERE numero_documento = ?', [numero_documento]);
        let clienteId;
        if (clientRows.length > 0) {
            clienteId = clientRows[0].id;
            await conn.query('UPDATE clientes SET razon_social=?, direccion_fiscal=?, telefono=?, email=? WHERE id=?',
                [razon_social, direccion_fiscal, telefono, email, clienteId]);
        } else {
            const [result] = await conn.query('INSERT INTO clientes (tipo_documento, numero_documento, razon_social, direccion_fiscal, telefono, email) VALUES (?, ?, ?, ?, ?, ?)',
                [tipo_documento, numero_documento, razon_social, direccion_fiscal, telefono, email]);
            clienteId = result.insertId;
        }

        // 2. Guardar Tasa BCV si no existe para la fecha
        const hoy = new Date().toISOString().split('T')[0];
        let [tasaRows] = await conn.query('SELECT id FROM tasas_bcv WHERE fecha = ?', [hoy]);
        let tasaBcvId;
        if (tasaRows.length > 0) {
            tasaBcvId = tasaRows[0].id;
        } else {
            const [result] = await conn.query('INSERT INTO tasas_bcv (fecha, tasa_usd) VALUES (?, ?)', [hoy, data.tasa_bcv]);
            tasaBcvId = result.insertId;
        }

        // 2.5 Validar Notas de Crédito/Débito
        let facturaAfectadaId = null;
        if (data.tipo_documento === 'nota_credito' || data.tipo_documento === 'nota_debito') {
            if (!data.factura_afectada_numero) {
                await conn.rollback();
                return res.status(400).json({ error: "Debe indicar el número de la factura afectada." });
            }
            if (!data.motivo) {
                await conn.rollback();
                return res.status(400).json({ error: "Debe indicar el motivo de la nota." });
            }

            const [factRows] = await conn.query('SELECT id, total_documento, estado FROM facturas WHERE numero_factura = ? AND tipo_documento = "factura"', [data.factura_afectada_numero]);
            if (factRows.length === 0) {
                await conn.rollback();
                return res.status(400).json({ error: "Factura original no encontrada en el sistema." });
            }
            
            facturaAfectadaId = factRows[0].id;
            const originalTotal = parseFloat(factRows[0].total_documento);
            
            if (data.tipo_documento === 'nota_credito') {
                const [notasAnteriores] = await conn.query('SELECT SUM(total_documento) as sum_notas FROM notas_fiscales WHERE id_factura_afectada = ? AND tipo_nota = "nota_credito"', [facturaAfectadaId]);
                const sumaNotas = parseFloat(notasAnteriores[0].sum_notas) || 0;
                const nuevoMonto = parseFloat(data.totales.total_documento);
                
                if (sumaNotas + nuevoMonto > originalTotal) {
                    await conn.rollback();
                    return res.status(400).json({ error: `El monto total excede el de la factura original. Factura: ${originalTotal}, Notas previas: ${sumaNotas}, Nueva nota: ${nuevoMonto}` });
                }
                
                const nuevoEstado = (sumaNotas + nuevoMonto >= originalTotal) ? 'anulada_total' : 'con_nota_credito';
                await conn.query('UPDATE facturas SET estado = ? WHERE id = ?', [nuevoEstado, facturaAfectadaId]);
            } else if (data.tipo_documento === 'nota_debito') {
                await conn.query('UPDATE facturas SET estado = ? WHERE id = ?', ['con_nota_debito', facturaAfectadaId]);
            }
        }

        // 3. Generar Correlativos
        const { obtenerSiguienteCorrelativo, avanzarCorrelativo } = require('./correlativos');
        const tipoDoc = data.tipo_documento || 'factura';
        let numeroFactura = data.numero_factura_asignado;
        let numeroControl = data.numero_control_asignado;
        
        if (!numeroFactura || !numeroControl) {
            const correlativosData = await obtenerSiguienteCorrelativo(tipoDoc);
            numeroFactura = correlativosData.numero_factura;
            numeroControl = correlativosData.numero_control;
        }

        // 4. Insertar Documento
        const fechaEmision = new Date();
        const { subtotal_exento, subtotal_base, monto_iva, monto_franqueo, monto_igtf, total_documento } = data.totales;
        let documentoId;
        let tablaMaestra;
        let tablaDetalles;
        let idColumna;

        if (data.tipo_documento === 'factura') {
            const [facturaRes] = await conn.query(`
                INSERT INTO facturas (
                    tipo_documento, numero_factura, numero_control, fecha_emision,
                    cliente_id, usuario_id, tasa_bcv_id, condicion_pago, modalidad_pago,
                    subtotal_exento, subtotal_base, monto_iva, monto_franqueo, monto_igtf, total_documento, estado, guia_id
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'procesada', ?)
            `, [
                data.tipo_documento, numeroFactura, numeroControl, fechaEmision,
                clienteId, 1, tasaBcvId, data.condicion_pago, data.modalidad_pago,
                subtotal_exento, subtotal_base, monto_iva, monto_franqueo, monto_igtf, total_documento, data.guia_id || null
            ]);
            documentoId = facturaRes.insertId;
            tablaMaestra = 'facturas';
            tablaDetalles = 'factura_detalles';
            idColumna = 'factura_id';
        } else {
            const [notaRes] = await conn.query(`
                INSERT INTO notas_fiscales (
                    tipo_nota, nro_documento, nro_control, id_factura_afectada,
                    cliente_id, usuario_id, tasa_bcv_id, fecha_emision, motivo,
                    subtotal_exento, subtotal_base, monto_iva, monto_igtf, monto_franqueo, total_documento, estado
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'procesada')
            `, [
                data.tipo_documento, numeroFactura, numeroControl, facturaAfectadaId,
                clienteId, 1, tasaBcvId, fechaEmision, data.motivo,
                subtotal_exento, subtotal_base, monto_iva, monto_igtf, monto_franqueo, total_documento
            ]);
            documentoId = notaRes.insertId;
            tablaMaestra = 'notas_fiscales';
            tablaDetalles = 'nota_detalles';
            idColumna = 'nota_id';
        }

        // 5. Insertar Detalles
        for (const det of data.detalles) {
            // Verificar o crear servicio
            let [srvRows] = await conn.query('SELECT id FROM servicios WHERE codigo = ?', [det.concepto]);
            let servicioId;
            if (srvRows.length > 0) {
                servicioId = srvRows[0].id;
            } else {
                let srvDesc = det.concepto;
                if (det.concepto === 'flete') srvDesc = 'Flete Envío Estándar';
                if (det.concepto === 'franqueo') srvDesc = 'Franqueo Postal';
                if (det.concepto === 'gastos') srvDesc = 'Gastos Administrativos';
                if (det.concepto === 'otros') srvDesc = 'Otros Servicios';

                const [insSrv] = await conn.query('INSERT INTO servicios (codigo, descripcion, precio_referencial, tipo_alicuota, es_franqueo_postal) VALUES (?, ?, ?, ?, ?)',
                    [det.concepto, srvDesc, det.precio_unitario, det.alicuota_aplicada, det.concepto === 'franqueo' ? 1 : 0]);
                servicioId = insSrv.insertId;
            }

            await conn.query(`
                INSERT INTO ${tablaDetalles} (
                    ${idColumna}, servicio_id, concepto, cantidad, precio_unitario, alicuota_aplicada, monto_renglon
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
            `, [documentoId, servicioId, det.concepto, det.cantidad, det.precio_unitario, det.alicuota_aplicada, det.monto_renglon]);
        }

        // 6. Integración con el PAC (Proveedor Autorizado)
        const { enviarDocumentoAlPAC } = require('./pacClient');

        // Armamos el JSON que queremos enviar y firmar
        const datosParaPAC = {
            numero_documento_cliente: data.cliente.numero_documento,
            numero_factura: numeroFactura,
            numero_control: numeroControl,
            fecha_emision: fechaEmision.toISOString(),
            total_documento: total_documento,
            detalles: data.detalles
        };

        // Enviar al PAC
        const datosAprobacion = await enviarDocumentoAlPAC(datosParaPAC, tipoDoc);

        // 7. Actualizar la factura en la BD con los datos del PAC
        const idCampoParaActualizar = tablaMaestra === 'facturas' ? 'id' : 'id_nota';
        await conn.query(`
            UPDATE ${tablaMaestra} 
            SET estado_pac = ?, 
                id_documento_pac = ?, 
                hash_documento = ?, 
                firma_digital = ?, 
                qr_data = ?
            WHERE ${idCampoParaActualizar} = ?
        `, [
            datosAprobacion.estado_pac,
            datosAprobacion.id_documento_pac,
            datosAprobacion.hash_documento,
            datosAprobacion.firma_digital,
            datosAprobacion.qr_data,
            documentoId
        ]);

        // 8. Incrementar Correlativos
        await avanzarCorrelativo(tipoDoc);

        await conn.commit();

        // 9. Responder al Frontend incluyendo la data del QR y Firma
        res.json({
            success: true,
            numero_factura: numeroFactura,
            numero_control: numeroControl,
            fecha_emision: fechaEmision.toISOString(),
            qr_data: datosAprobacion.qr_data,
            firma_digital: datosAprobacion.firma_digital,
            id_documento_pac: datosAprobacion.id_documento_pac
        });
    } catch (error) {
        await conn.rollback();
        console.error("Error procesando factura:", error);
        res.status(500).json({ error: "Error interno al procesar la factura: " + error.message });
    } finally {
        conn.release();
    }
});

// Endpoint para consultar estado de conexión
app.get('/api/status', (req, res) => {
    res.json({ status: db.getStatus() });
});

// Proceso de sincronización en segundo plano
setInterval(async () => {
    if (db.getStatus() === 'online') {
        try {
            const rows = await db.sqliteQuery("SELECT id, endpoint, payload FROM offline_queue WHERE status = 'pending' ORDER BY id ASC LIMIT 5");
            if (rows.length > 0) {
                console.log(`Iniciando sincronización de ${rows.length} registros offline...`);
                for (const row of rows) {
                    const payload = JSON.parse(row.payload);
                    try {
                        // Usar el módulo http nativo para no depender de node-fetch
                        const http = require('http');
                        const dataString = JSON.stringify(payload);
                        
                        const options = {
                            hostname: 'localhost',
                            port: PORT,
                            path: row.endpoint,
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'Content-Length': Buffer.byteLength(dataString)
                            }
                        };

                        await new Promise((resolve) => {
                            const request = http.request(options, (response) => {
                                let body = '';
                                response.on('data', chunk => body += chunk);
                                response.on('end', async () => {
                                    if (response.statusCode >= 200 && response.statusCode < 300) {
                                        await db.sqliteRun("UPDATE offline_queue SET status = 'synced' WHERE id = ?", [row.id]);
                                        console.log(`[SYNC] Registro ID ${row.id} (${row.endpoint}) sincronizado con éxito.`);
                                    } else {
                                        console.error(`[SYNC] Error en registro ID ${row.id} (${row.endpoint}): ${body}`);
                                        await db.sqliteRun("UPDATE offline_queue SET status = 'failed' WHERE id = ?", [row.id]);
                                    }
                                    resolve();
                                });
                            });
                            
                            request.on('error', (e) => {
                                console.error(`[SYNC] Excepción procesando ID ${row.id}:`, e.message);
                                resolve();
                            });
                            
                            request.write(dataString);
                            request.end();
                        });
                    } catch (err) {
                        console.error(`[SYNC] Excepción procesando ID ${row.id}:`, err);
                    }
                }
            }
        } catch (e) {
            console.error("Error consultando la cola offline:", e);
        }
    }
}, 15000); // Revisar cada 15 segundos

// Endpoint para anular factura (generar nota de crédito automática)
app.post('/api/facturas/anular', async (req, res) => {
    const { numero_factura, motivo } = req.body;
    if (!numero_factura || !motivo) return res.status(400).json({ error: 'Faltan datos requeridos' });
    
    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();
        const [factRows] = await conn.query('SELECT * FROM facturas WHERE numero_factura = ? AND tipo_documento = "factura"', [numero_factura]);
        if (factRows.length === 0) {
            await conn.rollback();
            return res.status(404).json({ error: 'Factura no encontrada' });
        }
        const factura = factRows[0];
        if (factura.estado === 'anulada_total') {
            await conn.rollback();
            return res.status(400).json({ error: 'La factura ya se encuentra anulada' });
        }

        const { obtenerSiguienteCorrelativo, avanzarCorrelativo } = require('./correlativos');
        const correlativosData = await obtenerSiguienteCorrelativo('nota_credito');
        const fechaEmision = new Date();

        const [notaRes] = await conn.query(
            `INSERT INTO notas_fiscales (
                tipo_nota, nro_documento, nro_control, id_factura_afectada,
                cliente_id, usuario_id, tasa_bcv_id, fecha_emision, motivo,
                subtotal_exento, subtotal_base, monto_iva, monto_igtf, monto_franqueo, total_documento, estado
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'procesada')`,
            ['nota_credito', correlativosData.numero_factura, correlativosData.numero_control, factura.id,
             factura.cliente_id, factura.usuario_id, factura.tasa_bcv_id, fechaEmision, motivo,
             factura.subtotal_exento, factura.subtotal_base, factura.monto_iva, factura.monto_igtf, factura.monto_franqueo, factura.total_documento]
        );

        const [detRows] = await conn.query('SELECT * FROM factura_detalles WHERE factura_id = ?', [factura.id]);
        for (const det of detRows) {
            await conn.query(
                `INSERT INTO nota_detalles (nota_id, servicio_id, concepto, cantidad, precio_unitario, alicuota_aplicada, monto_renglon) 
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [notaRes.insertId, det.servicio_id, det.concepto, det.cantidad, det.precio_unitario, det.alicuota_aplicada, det.monto_renglon]
            );
        }

        await conn.query('UPDATE facturas SET estado = ? WHERE id = ?', ['anulada_total', factura.id]);
        await avanzarCorrelativo('nota_credito');
        await conn.commit();

        res.json({ message: 'Factura anulada exitosamente con nota de crédito', nota_numero: correlativosData.numero_factura });
    } catch (error) {
        await conn.rollback();
        console.error('Error anulando factura:', error);
        res.status(500).json({ error: 'Error interno al anular factura' });
    } finally {
        conn.release();
    }
});

app.listen(PORT, () => {
    console.log(`Servidor de facturación iniciado en http://localhost:${PORT}`);
});
