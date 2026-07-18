function initUserSession() {
    // 1. Session verification
    const userData = sessionStorage.getItem("loggedUser");
    if (!userData) {
        window.location.href = "index.html";
        return;
    }
    
    const user = JSON.parse(userData);
    
    // Set user profile details
    const nameEl = document.getElementById("employee-name");
    const roleEl = document.getElementById("employee-role");
    
    if(nameEl) nameEl.textContent = user.nombre;
    if(roleEl) roleEl.textContent = user.rol === 'admin' ? 'Administrador' : 'Facturador';
    
    // 2. Role constraints
    if (user.rol === 'facturador') {
        // Ocultar botones de navegación no permitidos
        const btnLibroVentas = document.getElementById('btn-nav-libro-ventas');
        if (btnLibroVentas) btnLibroVentas.remove();
        
        const btnUsuarios = document.getElementById('btn-nav-usuarios');
        if (btnUsuarios) btnUsuarios.remove();
        
        // Quitar opciones de Notas de Crédito y Débito en Facturación
        const selectTipoDoc = document.getElementById('tipo-documento');
        if (selectTipoDoc) {
            Array.from(selectTipoDoc.options).forEach(opt => {
                if (opt.value === 'nota_credito' || opt.value === 'nota_debito') {
                    opt.remove();
                }
            });
        }

        // Historiales solo lectura (deshabilitar switches y botones dentro de los paneles de historial)
        const panelesHistorial = ['ventana-historial', 'ventana-historial-notas', 'ventana-historial-guias'];
        panelesHistorial.forEach(id => {
            const panel = document.getElementById(id);
            if (panel) {
                const inputsHistorial = panel.querySelectorAll('input, select, button.btn-emitir, button.btn-agregar-fila, button.btn-eliminar-fila');
                inputsHistorial.forEach(el => {
                    if (el.tagName === 'BUTTON') {
                        el.style.display = 'none';
                    } else if (el.tagName === 'SELECT' || el.type === 'checkbox') {
                        el.disabled = true;
                    } else {
                        el.readOnly = true;
                    }
                });
            }
        });
    }
}

async function cerrarSesion() {
    try {
        await fetch('/api/logout', { method: 'POST' });
        sessionStorage.clear();
        window.location.href = 'index.html';
    } catch (error) {
        console.error("Error al cerrar sesión:", error);
        sessionStorage.clear();
        window.location.href = 'index.html';
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        initUserSession();
        agregarEtiquetasInputs();
        checkOfflineStatus();
    });
} else {
    initUserSession();
    agregarEtiquetasInputs();
    checkOfflineStatus();
}

function checkOfflineStatus() {
    setInterval(async () => {
        try {
            const res = await fetch('/api/status');
            const data = await res.json();
            const banner = document.getElementById('offline-banner');
            if (banner) {
                if (data.status === 'offline') {
                    banner.style.display = 'block';
                } else {
                    banner.style.display = 'none';
                }
            }
        } catch (e) {
            // Si el servidor completo no responde, asumimos offline total
            const banner = document.getElementById('offline-banner');
            if (banner) banner.style.display = 'block';
        }
    }, 5000); // Chequear cada 5 segundos
}

function agregarEtiquetasInputs() {
    const elementos = document.querySelectorAll('.grid-form .input-bordeado, .grid-form select');
    
    elementos.forEach(el => {
        if (el.type === 'hidden' || el.type === 'checkbox') return;
        if (el.previousElementSibling && el.previousElementSibling.tagName === 'LABEL') return;
        if (el.id === 'fecha-emision') return; // Ya se sobreentiende y no es rellenable manual
        
        let texto = el.getAttribute('placeholder');
        if (!texto && el.tagName === 'SELECT') {
            const defaultOpt = el.querySelector('option[disabled]');
            if (defaultOpt) texto = defaultOpt.textContent;
            else if (el.options.length > 0) texto = el.options[0].textContent;
        }
        
        // Excepciones para texto más corto o claro
        if(el.id && el.id.includes('doc-tipo')) texto = 'Tipo Doc.';
        if(el.value && el.value.includes('Actividad Económica')) return; // Es de solo lectura con texto explícito
        
        if (texto) {
            const wrapper = document.createElement('div');
            wrapper.style.display = 'flex';
            wrapper.style.flexDirection = 'column';
            wrapper.style.gap = '5px';
            wrapper.className = 'input-label-wrapper';
            
            // Preservar grid-column
            if (el.style.gridColumn) {
                wrapper.style.gridColumn = el.style.gridColumn;
                el.style.gridColumn = ''; // Quitarlo del input para que aplique al wrapper
            }
            
            // Si el elemento o su contenedor directo estaban ocultos, manejamos su visibilidad
            if (el.style.display === 'none') {
                wrapper.style.display = 'none';
            }
            
            const label = document.createElement('label');
            label.textContent = texto;
            label.style.fontSize = '12px';
            label.style.fontWeight = 'bold';
            label.style.color = 'var(--color-fuerte-2)';
            label.style.marginLeft = '2px';
            
            el.parentNode.insertBefore(wrapper, el);
            wrapper.appendChild(label);
            wrapper.appendChild(el);
        }
    });
}

function toggleMenu() {
    const sidebar = document.getElementById('sidebar-menu');
    sidebar.classList.toggle('active');
}

function limpiarTodosLosFormularios() {
    // 1. Limpiar todos los campos de formulario
    document.querySelectorAll('form').forEach(f => f.reset());
    
    // 2. Restaurar la vista de Facturación al estado inicial
    const tipoDoc = document.getElementById('tipo-documento');
    if (tipoDoc) {
        tipoDoc.value = 'factura';
        if (typeof cambiarTipoDocumento === 'function') {
            cambiarTipoDocumento();
        }
    }
    
    // 3. Restaurar la tabla de servicios a una fila vacía
    const tbody = document.getElementById('tbody-servicios');
    if (tbody) {
        tbody.innerHTML = `
            <tr>
                <td><input type="text" class="input-tabla" placeholder="Ej. 10"></td>
                <td>
                    <select class="input-tabla concepto-select" onchange="onConceptoChange(this)">
                        <option value="flete">Flete Envío Estándar</option>
                        <option value="franqueo">Franqueo Postal</option>
                        <option value="gastos">Gastos administrativos</option>
                        <option value="otros">Otros Servicios</option>
                    </select>
                </td>
                <td><input type="number" class="input-tabla cant-input" value="1" min="1" step="0.01" oninput="calcularTotales()"></td>
                <td><input type="number" class="input-tabla precio-input" placeholder="0.00" step="0.01" oninput="calcularTotales()"></td>
                <td>
                    <select class="input-tabla alicuota-select" onchange="calcularTotales()">
                        <option value="E">Exento (E)</option>
                        <option value="G">General 16%</option>
                        <option value="R">Reducida 8%</option>
                        <option value="A">Ampliada 31%</option>
                    </select>
                </td>
                <td><input type="text" class="input-tabla monto-input" value="0.00" readonly></td>
                <td style="text-align: center;"><button type="button" class="btn-eliminar-fila" onclick="eliminarFila(this)"><i class="fas fa-trash"></i></button></td>
            </tr>
        `;
        if (typeof calcularTotales === 'function') {
            calcularTotales();
        }
    }
}

function cerrarTodosLosPaneles() {
    limpiarTodosLosFormularios();
    const pEnvios = document.getElementById('ventana-guia-envios');
    if(pEnvios) pEnvios.classList.remove('activo');
    const pFact = document.getElementById('ventana-facturacion');
    if(pFact) pFact.classList.remove('activo');
    const pHist = document.getElementById('ventana-historial');
    if(pHist) pHist.classList.remove('activo');
    const pHistNotas = document.getElementById('ventana-historial-notas');
    if(pHistNotas) pHistNotas.classList.remove('activo');
    const pHistGuias = document.getElementById('ventana-historial-guias');
    if(pHistGuias) pHistGuias.classList.remove('activo');
    const pLibro = document.getElementById('ventana-libro-ventas');
    if(pLibro) pLibro.classList.remove('activo');
    const pUsuarios = document.getElementById('ventana-usuarios');
    if(pUsuarios) pUsuarios.classList.remove('activo');
}

function abrirFacturacion() {
    cerrarTodosLosPaneles();
    const panel = document.getElementById('ventana-facturacion');
    if(panel) panel.classList.add('activo');
    
    const sidebar = document.getElementById('sidebar-menu');
    if (sidebar && sidebar.classList.contains('active')) {
        sidebar.classList.remove('active');
    }
    
    const el = document.getElementById('fecha-emision');
    if (el && !el.value) {
        const now = new Date();
        el.value = now.toLocaleString('es-VE');
    }
    
    // Obtener los números correlativos de SENIAT
    const tipoDoc = document.getElementById('tipo-documento') ? document.getElementById('tipo-documento').value : 'factura';
    fetch(`/api/correlativos?tipo=${tipoDoc}`)
        .then(res => res.json())
        .then(data => {
            const numDoc = document.getElementById('num-documento');
            const numControl = document.getElementById('num-control');
            if (numDoc) numDoc.value = `N° Documento: ${data.numero_factura}`;
            if (numControl) numControl.value = `N° Control: ${data.numero_control}`;
        })
        .catch(err => console.error("Error cargando correlativos:", err));

    // Obtener la tasa BCV oficial
    fetch('/api/bcv')
        .then(res => res.json())
        .then(data => {
            const tasaInput = document.getElementById('tasa-bcv');
            if (tasaInput && data.tasa) {
                tasaInput.value = data.tasa;
                calcularTotales(); // recalcular en caso de que dependa de la tasa en el futuro
            }
        })
        .catch(err => console.error("Error cargando tasa BCV:", err));
}

function cerrarFacturacion() {
    const panel = document.getElementById('ventana-facturacion');
    if(panel) panel.classList.remove('activo');
}

function toggleBoton(boton) {
    boton.classList.toggle('activo');
}

function abrirHistorial() {
    cerrarTodosLosPaneles();
    const panel = document.getElementById('ventana-historial');
    if(panel) panel.classList.add('activo');
    
    const sidebar = document.getElementById('sidebar-menu');
    if (sidebar && sidebar.classList.contains('active')) {
        sidebar.classList.remove('active');
    }
    
    // Cargar historial
    cargarHistorialFacturas();
}

function cargarHistorialFacturas() {
    fetch('/api/facturas')
        .then(res => res.json())
        .then(data => {
            const container = document.querySelector('#ventana-historial .lista-registros');
            if (!container) return;

            container.innerHTML = ''; // Limpiar contenido estático

            if (!data || data.length === 0) {
                container.innerHTML = '<div style="text-align: center; padding: 30px; color: var(--color-texto); font-size: 16px;">No hay facturas registradas en el sistema.</div>';
                return;
            }

            data.forEach(fact => {
                let tipoLabel = 'FACT';
                let colorTipo = 'var(--color-fuerte-2)';
                if (fact.tipo_documento === 'nota_credito') {
                    tipoLabel = 'NOTA CR';
                    colorTipo = 'var(--color-dorado)';
                } else if (fact.tipo_documento === 'nota_debito') {
                    tipoLabel = 'NOTA DB';
                    colorTipo = 'var(--color-fuerte-1)';
                }

                const fechaStr = new Date(fact.fecha_emision).toLocaleString('es-VE');
                const isProcesada = fact.estado === 'procesada';
                const numDoc = String(fact.numero_factura).padStart(6, '0'); // asegurar formato

                const btn = document.createElement('button');
                btn.className = 'btn-registro-factura btn-facturas';
                btn.onclick = () => verFacturaGuardada(numDoc);
                let anularBtn = '';
                if (fact.estado !== 'anulada_total' && fact.tipo_documento === 'factura') {
                    anularBtn = `<button class="btn-anular-fact" onclick="anularFactura('${numDoc}')" title="Anular Factura" style="background:none; border:none; color:#ff4d4d; cursor:pointer; font-size:16px;"><i class="fas fa-ban"></i></button>`;
                }

                btn.innerHTML = `
                    <span class="col-tipo font-bold" style="color: ${colorTipo};">${tipoLabel}</span>
                    <span class="col-num font-bold">#${numDoc}</span>
                    <span class="col-fecha">${fechaStr}</span>
                    <span class="col-nombre">${fact.cliente_nombre}</span>
                    <span class="col-total font-bold">${parseFloat(fact.total_documento).toFixed(2)}</span>
                    <span class="col-iva font-bold">${parseFloat(fact.monto_iva || 0).toFixed(2)}</span>
                    <div class="col-estado" onclick="event.stopPropagation()" style="display: flex; align-items: center; justify-content: center; gap: 10px;">
                         <label class="switch-procesada" title="Estado Procesada">
                             <input type="checkbox" ${isProcesada ? 'checked' : ''} onchange="cambiarEstadoFactura(this, '${numDoc}')">
                             <span class="slider"></span>
                         </label>
                         ${anularBtn}
                     </div>
                `;
                container.appendChild(btn);
            });
        })
        .catch(err => {
            console.error("Error cargando historial de facturas:", err);
            const container = document.querySelector('#ventana-historial .lista-registros');
            if (container) {
                container.innerHTML = '<div style="text-align: center; padding: 20px; color: red;">Error al cargar el historial de facturas.</div>';
            }
        });
}

function cerrarHistorial() {
    const panel = document.getElementById('ventana-historial');
    if(panel) panel.classList.remove('activo');
}

function abrirHistorialNotas() {
    cerrarTodosLosPaneles();
    const panel = document.getElementById('ventana-historial-notas');
    if(panel) panel.classList.add('activo');
    
    const sidebar = document.getElementById('sidebar-menu');
    if (sidebar && sidebar.classList.contains('active')) {
        sidebar.classList.remove('active');
    }
    
    // Cargar historial
    cargarHistorialNotas();
}

function cargarHistorialNotas() {
    fetch('/api/notas')
        .then(res => res.json())
        .then(data => {
            const container = document.getElementById('lista-historial-notas');
            if (!container) return;

            container.innerHTML = ''; // Limpiar contenido estático

            if (!data || data.length === 0) {
                container.innerHTML = '<div style="text-align: center; padding: 30px; color: var(--color-texto); font-size: 16px;">No hay notas registradas en el sistema.</div>';
                return;
            }

            data.forEach(nota => {
                let tipoLabel = nota.tipo_documento === 'nota_credito' ? 'NOTA CR' : 'NOTA DB';
                let colorTipo = nota.tipo_documento === 'nota_credito' ? 'var(--color-dorado)' : 'var(--color-fuerte-1)';

                const fechaStr = new Date(nota.fecha_emision).toLocaleString('es-VE');
                const isProcesada = nota.estado === 'procesada';
                const numDoc = String(nota.numero_factura).padStart(6, '0'); // asegurar formato

                const btn = document.createElement('button');
                btn.className = 'btn-registro-factura';
                btn.onclick = () => verNotaGuardada(numDoc);
                btn.innerHTML = `
                    <span class="col-tipo font-bold" style="color: ${colorTipo};">${tipoLabel}</span>
                    <span class="col-num font-bold">#${numDoc}</span>
                    <span class="col-fecha">${fechaStr}</span>
                    <span class="col-nombre">${nota.cliente_nombre}</span>
                    <span class="col-total font-bold">${parseFloat(nota.total_documento).toFixed(2)}</span>
                    <div class="col-estado" onclick="event.stopPropagation()">
                         <label class="switch-procesada">
                             <input type="checkbox" ${isProcesada ? 'checked' : ''} onchange="cambiarEstadoNota(this, '${numDoc}')">
                             <span class="slider"></span>
                         </label>
                     </div>
                `;
                container.appendChild(btn);
            });
        })
        .catch(err => {
            console.error("Error cargando historial de notas:", err);
            const container = document.getElementById('lista-historial-notas');
            if (container) {
                container.innerHTML = '<div style="text-align: center; padding: 20px; color: red;">Error al cargar el historial de notas.</div>';
            }
        });
}

function cerrarHistorialNotas() {
    const panel = document.getElementById('ventana-historial-notas');
    if(panel) panel.classList.remove('activo');
}

function cambiarEstadoNota(checkbox, numeroNota) {
    const nuevoEstado = checkbox.checked ? 'procesada' : 'anulada';
    // Opcional: Implementar un endpoint si se necesita cambiar el estado de una nota.
    console.log(`Cambiando estado de nota ${numeroNota} a ${nuevoEstado}`);
}

function verNotaGuardada(numeroNota) {
    // Reutilizar la lógica de cargar detalle, pero para notas
    fetch(`/api/notas/detalles/${numeroNota}`)
        .then(res => res.json())
        .then(data => {
            if (data.error) {
                alert("Error: " + data.error);
                return;
            }
            abrirFacturacion();
            
            // Rellenar formulario con datos de la nota
            const tipoDoc = document.getElementById('tipo-documento');
            if(tipoDoc) tipoDoc.value = data.tipo_documento;
            
            const reqRef = document.getElementById('requiere-referencia');
            if (reqRef) {
                reqRef.style.display = 'block';
                const inputRef = document.getElementById('factura-afectada');
                if (inputRef) {
                    inputRef.value = data.factura_afectada_numero;
                    // Llenar el motivo en el textarea
                    setTimeout(() => {
                        const motivoText = document.getElementById('motivo-nota');
                        if (motivoText) motivoText.value = data.motivo || '';
                    }, 100);
                }
            }

            const docTipoSelect = document.getElementById('factura-cliente-doc-tipo');
            if(docTipoSelect) docTipoSelect.value = data.cliente_doc_tipo;
            
            const docNum = document.getElementById('factura-cliente-doc-numero');
            if(docNum) docNum.value = data.cliente_doc_numero;
            
            const nombre = document.getElementById('factura-cliente-nombre');
            if(nombre) nombre.value = data.razon_social;
            
            const dir = document.getElementById('factura-cliente-direccion');
            if(dir) dir.value = data.direccion_fiscal;
            
            const tlf = document.getElementById('factura-cliente-telefono');
            if(tlf) tlf.value = data.telefono || '';
            
            const email = document.getElementById('factura-cliente-correo');
            if(email) email.value = data.email || '';

            const tbody = document.getElementById('tbody-servicios');
            if (tbody && data.detalles && data.detalles.length > 0) {
                tbody.innerHTML = '';
                data.detalles.forEach(det => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td><input type="text" class="input-tabla" value="${det.concepto || ''}"></td>
                        <td>
                            <select class="input-tabla concepto-select" onchange="onConceptoChange(this)">
                                <option value="flete" ${det.servicio_codigo === 'flete' ? 'selected' : ''}>Flete Envío Estándar</option>
                                <option value="franqueo" ${det.servicio_codigo === 'franqueo' ? 'selected' : ''}>Franqueo Postal</option>
                                <option value="gastos" ${det.servicio_codigo === 'gastos' ? 'selected' : ''}>Gastos administrativos</option>
                                <option value="otros" ${det.servicio_codigo === 'otros' ? 'selected' : ''}>Otros Servicios</option>
                            </select>
                        </td>
                        <td><input type="number" class="input-tabla cant-input" value="${det.cantidad}" min="1" step="0.01" oninput="calcularTotales()"></td>
                        <td><input type="number" class="input-tabla precio-input" value="${det.precio_unitario}" step="0.01" oninput="calcularTotales()"></td>
                        <td>
                            <select class="input-tabla alicuota-select" onchange="calcularTotales()">
                                <option value="E" ${det.alicuota_aplicada === 'E' ? 'selected' : ''}>Exento (E)</option>
                                <option value="G" ${det.alicuota_aplicada === 'G' ? 'selected' : ''}>General 16%</option>
                                <option value="R" ${det.alicuota_aplicada === 'R' ? 'selected' : ''}>Reducida 8%</option>
                                <option value="A" ${det.alicuota_aplicada === 'A' ? 'selected' : ''}>Ampliada 31%</option>
                            </select>
                        </td>
                        <td><input type="text" class="input-tabla monto-input" value="${det.monto_renglon}" readonly></td>
                        <td style="text-align: center;"><button type="button" class="btn-eliminar-fila" onclick="eliminarFila(this)"><i class="fas fa-trash"></i></button></td>
                    `;
                    tbody.appendChild(tr);
                });
                calcularTotales();
            }
        })
        .catch(err => console.error("Error cargando detalles de la nota:", err));
}

function abrirHistorialGuias() {
    cerrarTodosLosPaneles();
    const panel = document.getElementById('ventana-historial-guias');
    if(panel) panel.classList.add('activo');
    
    const sidebar = document.getElementById('sidebar-menu');
    if (sidebar && sidebar.classList.contains('active')) {
        sidebar.classList.remove('active');
    }
    
    cargarHistorialGuias();
}

function cargarHistorialGuias() {
    fetch('/api/guias')
        .then(res => res.json())
        .then(data => {
            const container = document.getElementById('lista-guias');
            if (!container) return;

            container.innerHTML = ''; 

            if (!data || data.length === 0) {
                container.innerHTML = '<div style="text-align: center; padding: 30px; color: var(--color-texto); font-size: 16px;">No hay guías registradas en el sistema.</div>';
                return;
            }

            data.forEach(guia => {
                const fechaStr = new Date(guia.fecha_emision).toLocaleString('es-VE');
                const isProcesada = guia.estado === 'procesada';
                const numDoc = guia.numero_guia ? String(guia.numero_guia).padStart(6, '0') : String(guia.id).padStart(6, '0');

                const btn = document.createElement('button');
                btn.className = 'btn-registro-factura';
                btn.onclick = () => alert("Visualizando Guía N° " + numDoc);
                btn.innerHTML = `
                    <span class="col-tipo font-bold" style="color: var(--color-fuerte-1);">GUÍA</span>
                    <span class="col-num font-bold">#${numDoc}</span>
                    <span class="col-fecha">${fechaStr}</span>
                    <span class="col-nombre" title="${guia.remitente_nombre}">${guia.remitente_nombre}</span>
                    <span class="col-total font-bold">${parseFloat(guia.subtotal).toFixed(2)}</span>
                    <div class="col-estado" onclick="event.stopPropagation()">
                         <label class="switch-procesada">
                             <input type="checkbox" ${isProcesada ? 'checked' : ''}>
                             <span class="slider"></span>
                         </label>
                     </div>
                `;
                container.appendChild(btn);
            });
        })
        .catch(err => {
            console.error("Error cargando historial de guías:", err);
            const container = document.getElementById('lista-guias');
            if (container) {
                container.innerHTML = '<div style="text-align: center; padding: 20px; color: red;">Error al cargar el historial de guías.</div>';
            }
        });
}

function cerrarHistorialGuias() {
    const panel = document.getElementById('ventana-historial-guias');
    if(panel) panel.classList.remove('activo');
}

function abrirGuiaEnvios() {
    cerrarTodosLosPaneles();
    const panel = document.getElementById('ventana-guia-envios');
    if(panel) panel.classList.add('activo');
    
    const sidebar = document.getElementById('sidebar-menu');
    if (sidebar && sidebar.classList.contains('active')) {
        sidebar.classList.remove('active');
    }
}

function cerrarGuiaEnvios() {
    const panel = document.getElementById('ventana-guia-envios');
    if(panel) panel.classList.remove('activo');
}

function abrirLibroVentas() {
    cerrarTodosLosPaneles();
    const panel = document.getElementById('ventana-libro-ventas');
    if(panel) panel.classList.add('activo');
    
    const sidebar = document.getElementById('sidebar-menu');
    if (sidebar && sidebar.classList.contains('active')) {
        sidebar.classList.remove('active');
    }
    
    cargarLibroVentas();
}

function cargarLibroVentas() {
    fetch('/api/libro-ventas')
        .then(res => res.json())
        .then(data => {
            const tbody = document.querySelector('#ventana-libro-ventas tbody');
            if (!tbody) return;
            tbody.innerHTML = '';
            
            data.forEach(row => {
                const fecha = new Date(row.fecha_emision).toLocaleDateString('es-VE');
                const rif = `${row.cliente_tipo_doc}-${row.cliente_num_doc}`;
                
                let numFactura = '-';
                let numNota = '-';
                let factAfectada = '-';
                
                if (row.tipo_documento === 'factura') {
                    numFactura = String(row.numero_factura).padStart(6, '0');
                } else {
                    numNota = String(row.numero_factura).padStart(6, '0');
                    if (row.factura_afectada_numero) {
                        factAfectada = String(row.factura_afectada_numero).padStart(6, '0');
                    }
                }
                
                const numControl = row.numero_control;
                let signo = (row.tipo_documento === 'nota_credito') ? -1 : 1;
                
                const formatNum = (num) => (parseFloat(num) * signo).toFixed(2);
                
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${fecha}</td>
                    <td>${rif}</td>
                    <td>${row.razon_social}</td>
                    <td>${numFactura}</td>
                    <td>${numControl}</td>
                    <td>${numNota}</td>
                    <td>${factAfectada}</td>
                    <td style="color: ${signo < 0 ? 'red' : 'inherit'}">${formatNum(row.total_documento)}</td>
                    <td style="color: ${signo < 0 ? 'red' : 'inherit'}">${formatNum(row.subtotal_exento)}</td>
                    <td style="color: ${signo < 0 ? 'red' : 'inherit'}">${formatNum(row.subtotal_base)}</td>
                    <td style="color: ${signo < 0 ? 'red' : 'inherit'}">${formatNum(row.monto_iva)}</td>
                    <td style="color: ${signo < 0 ? 'red' : 'inherit'}">${formatNum(row.monto_igtf)}</td>
                `;
                tbody.appendChild(tr);
            });
        })
        .catch(err => console.error("Error cargando libro de ventas:", err));
}

function cerrarLibroVentas() {
    const panel = document.getElementById('ventana-libro-ventas');
    if(panel) panel.classList.remove('activo');
}

function verFacturaGuardada(numeroFactura) {
    alert("Cargando la factura #" + numeroFactura + " para su visualización...");
}

async function anularFactura(numeroFactura) {
    const motivo = prompt(`Ingrese el motivo para anular la factura #${numeroFactura} (Se emitirá una Nota de Crédito automáticamente):`);
    if (!motivo) return;

    try {
        const response = await fetch('/api/facturas/anular', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ numero_factura: numeroFactura, motivo: motivo })
        });

        const result = await response.json();
        
        if (response.ok) {
            alert(`Factura ${numeroFactura} anulada. ${result.message} (#${result.nota_numero})`);
            cargarHistorialFacturas(); // Recargar la lista
        } else {
            alert(`Error al anular: ${result.error}`);
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Error de conexión al intentar anular la factura.');
    }
}

function cambiarEstadoFactura(checkbox, numeroFactura) {
    if (checkbox.checked) {
        console.log("La factura #" + numeroFactura + " ha sido marcada como PROCESADA.");
    } else {
        console.log("La factura #" + numeroFactura + " ha sido marcada como PENDIENTE.");
    }
}

function agregarFilaServicio() {
    const tbody = document.getElementById('tbody-servicios');
    if(!tbody) return;
    
    const newRow = document.createElement('tr');
    newRow.innerHTML = `
        <td><input type="text" class="input-tabla" placeholder="Ej. 10"></td>
        <td>
            <select class="input-tabla concepto-select" onchange="onConceptoChange(this)">
                <option value="flete">Flete Envío Estándar</option>
                <option value="franqueo">Franqueo Postal</option>
                <option value="gastos">Gastos administrativos</option>
                <option value="otros">Otros Servicios</option>
            </select>
        </td>
        <td><input type="number" class="input-tabla cant-input" value="1" min="1" step="0.01" oninput="calcularTotales()"></td>
        <td><input type="number" class="input-tabla precio-input" placeholder="0.00" step="0.01" oninput="calcularTotales()"></td>
        <td>
            <select class="input-tabla alicuota-select" onchange="calcularTotales()">
                <option value="E">Exento (E)</option>
                <option value="G">General 16%</option>
                <option value="R">Reducida 8%</option>
                <option value="A">Ampliada 31%</option>
            </select>
        </td>
        <td><input type="text" class="input-tabla monto-input" value="0.00" readonly></td>
        <td style="text-align: center;"><button type="button" class="btn-eliminar-fila" onclick="eliminarFila(this)"><i class="fas fa-trash"></i></button></td>
    `;
    tbody.appendChild(newRow);
    
    const userData = sessionStorage.getItem("loggedUser");
    if(userData) {
        const user = JSON.parse(userData);
        if(user.role === 'facturador') {
            const selects = newRow.querySelectorAll('select');
            const inputs = newRow.querySelectorAll('input');
            const btns = newRow.querySelectorAll('button');
            selects.forEach(s => s.disabled = true);
            inputs.forEach(i => i.readOnly = true);
            btns.forEach(b => b.style.display = 'none');
        }
    }
    
    calcularTotales();
}

function eliminarFila(btn) {
    const tbody = document.getElementById('tbody-servicios');
    if (tbody.querySelectorAll('tr').length > 1) {
        const row = btn.closest('tr');
        row.remove();
        calcularTotales();
    } else {
        alert("La factura debe tener al menos un ítem.");
    }
}

function onConceptoChange(selectElement) {
    const row = selectElement.closest('tr');
    const concepto = selectElement.value;
    const cantInput = row.querySelector('.cant-input');
    const alicuotaSelect = row.querySelector('.alicuota-select');

    if (concepto === 'franqueo') {
        // Guardar el valor anterior antes de ocultarlo y ponerlo en 1
        if (cantInput.style.display !== 'none') {
            cantInput.setAttribute('data-prev-val', cantInput.value);
        }
        cantInput.style.display = 'none';
        cantInput.value = 1;
        alicuotaSelect.value = 'E';
        alicuotaSelect.disabled = true;
    } else {
        // Restaurar campo de cantidad
        cantInput.style.display = 'inline-block';
        if (cantInput.hasAttribute('data-prev-val')) {
            cantInput.value = cantInput.getAttribute('data-prev-val');
            cantInput.removeAttribute('data-prev-val');
        }
        
        // Flete: alicuota generalmente G (16%)
        if (concepto === 'flete') {
            alicuotaSelect.value = 'G'; 
        }
        
        alicuotaSelect.disabled = false;
    }
    
    calcularTotales();
}

function calcularTotales() {
    const tbody = document.getElementById('tbody-servicios');
    if(!tbody) return;
    
    const rows = tbody.querySelectorAll('tr');
    
    let subtotalExento = 0;
    let subtotalGravable = 0;
    let franqueoPostal = 0;
    
    rows.forEach(row => {
        const cant = parseFloat(row.querySelector('.cant-input').value) || 0;
        const precio = parseFloat(row.querySelector('.precio-input').value) || 0;
        const alicuota = row.querySelector('.alicuota-select').value;
        const concepto = row.querySelector('.concepto-select').value;
        
        const monto = cant * precio;
        row.querySelector('.monto-input').value = monto.toFixed(2);
        
        if (concepto === 'franqueo') {
             franqueoPostal += monto;
        } else if (alicuota === 'E') {
            subtotalExento += monto;
        } else if (alicuota === 'G') {
            subtotalGravable += monto;
        } else if (alicuota === 'R') {
            subtotalGravable += monto;
        } else if (alicuota === 'A') {
            subtotalGravable += monto;
        }
    });
    
    let iva = 0;
    rows.forEach(row => {
        const cant = parseFloat(row.querySelector('.cant-input').value) || 0;
        const precio = parseFloat(row.querySelector('.precio-input').value) || 0;
        const alicuota = row.querySelector('.alicuota-select').value;
        const concepto = row.querySelector('.concepto-select').value;
        const monto = cant * precio;
        
        if (concepto !== 'franqueo') {
            if (alicuota === 'G') iva += monto * 0.16;
            if (alicuota === 'R') iva += monto * 0.08;
            if (alicuota === 'A') iva += monto * 0.31;
        }
    });
    
    const totalSinIgtf = subtotalExento + subtotalGravable + iva + franqueoPostal;
    
    const modalidadPago = document.getElementById('modalidad-pago');
    const esDivisas = modalidadPago && modalidadPago.value === 'divisas';
    const igtf = esDivisas ? totalSinIgtf * 0.03 : 0;
    
    const totalFinal = totalSinIgtf + igtf;
    
    // Obtener la tasa BCV para convertir los totales de la tabla (en USD) a Bolívares
    const tasaInput = document.getElementById('tasa-bcv');
    const tasaBcv = parseFloat(tasaInput && tasaInput.value ? tasaInput.value : 1);

    // Determinar la moneda y el factor de conversión (SENIAT exige totales en moneda nacional)
    const monedaStr = 'Bs.';
    const factorConversion = tasaBcv;

    if(document.getElementById('tot-exento')) document.getElementById('tot-exento').value = (subtotalExento * factorConversion).toFixed(2) + ' ' + monedaStr;
    if(document.getElementById('tot-base')) document.getElementById('tot-base').value = (subtotalGravable * factorConversion).toFixed(2) + ' ' + monedaStr;
    if(document.getElementById('tot-iva')) document.getElementById('tot-iva').value = (iva * factorConversion).toFixed(2) + ' ' + monedaStr;
    if(document.getElementById('tot-franqueo')) document.getElementById('tot-franqueo').value = (franqueoPostal * factorConversion).toFixed(2) + ' ' + monedaStr;
    if(document.getElementById('tot-sin-igtf')) document.getElementById('tot-sin-igtf').value = (totalSinIgtf * factorConversion).toFixed(2) + ' ' + monedaStr;
    if(document.getElementById('tot-igtf')) document.getElementById('tot-igtf').value = (igtf * factorConversion).toFixed(2) + ' ' + monedaStr;
    if(document.getElementById('tot-final')) document.getElementById('tot-final').value = (totalFinal * factorConversion).toFixed(2) + ' ' + monedaStr;
}

// Función para manejar el cambio de Tipo de Documento
function cambiarTipoDocumento() {
    const tipo = document.getElementById('tipo-documento').value;
    const campoAfectada = document.getElementById('factura-afectada');
    const campoMotivo = document.getElementById('motivo-nota');
    const contenedorAfectada = document.getElementById('contenedor-afectada');
    const labelTotal = document.querySelector('.highlight-input').previousElementSibling;
    
    if (tipo === 'nota_credito' || tipo === 'nota_debito') {
        if(contenedorAfectada) contenedorAfectada.style.display = 'block';
        campoAfectada.style.display = 'block';
        campoAfectada.disabled = false;
        
        if (campoMotivo) {
            const wrapper = campoMotivo.closest('.input-label-wrapper');
            if (wrapper) wrapper.style.display = 'flex';
            campoMotivo.style.display = 'block';
            campoMotivo.disabled = false;
        }
        
        // Cambiar el texto de total dependiendo del documento
        if (tipo === 'nota_credito') {
            labelTotal.textContent = "Total Nota de Crédito sin IGTF Bs.";
        } else {
            labelTotal.textContent = "Total Nota de Débito sin IGTF Bs.";
        }
    } else {
        if(contenedorAfectada) contenedorAfectada.style.display = 'none';
        campoAfectada.style.display = 'none';
        campoAfectada.disabled = true;
        campoAfectada.value = ''; // Limpiar el valor
        
        if (campoMotivo) {
            const wrapper = campoMotivo.closest('.input-label-wrapper');
            if (wrapper) wrapper.style.display = 'none';
            campoMotivo.style.display = 'none';
            campoMotivo.disabled = true;
            campoMotivo.value = '';
        }
        labelTotal.textContent = "Total Factura sin IGTF Bs.";
    }

    // Actualizar correlativos al cambiar tipo de documento
    fetch(`/api/correlativos?tipo=${tipo}`)
        .then(res => res.json())
        .then(data => {
            const numDoc = document.getElementById('num-documento');
            const numControl = document.getElementById('num-control');
            if (numDoc) numDoc.value = `N° Documento: ${data.numero_factura}`;
            if (numControl) numControl.value = `N° Control: ${data.numero_control}`;
        })
        .catch(err => console.error("Error cargando correlativos:", err));
}

let busquedaTimeout;
function buscarFacturasAfectadas() {
    clearTimeout(busquedaTimeout);
    const input = document.getElementById('factura-afectada');
    const dropdown = document.getElementById('dropdown-facturas');
    const query = input.value.trim();

    if (query.length < 2) {
        dropdown.style.display = 'none';
        return;
    }

    busquedaTimeout = setTimeout(() => {
        fetch('/api/facturas/buscar?q=' + encodeURIComponent(query))
            .then(res => res.json())
            .then(data => {
                dropdown.innerHTML = '';
                if (data.length === 0) {
                    dropdown.style.display = 'none';
                    return;
                }
                
                data.forEach(fact => {
                    const item = document.createElement('div');
                    item.style.padding = '8px 12px';
                    item.style.cursor = 'pointer';
                    item.style.borderBottom = '1px solid #eee';
                    item.innerHTML = `<strong>#${String(fact.numero_factura).padStart(6, '0')}</strong> - ${fact.razon_social} (${fact.total_documento} Bs.)`;
                    
                    item.onmouseover = () => item.style.backgroundColor = '#f0f0f0';
                    item.onmouseout = () => item.style.backgroundColor = 'white';
                    
                    item.onclick = () => {
                        input.value = fact.numero_factura;
                        dropdown.style.display = 'none';
                        cargarDatosFacturaAfectada(fact.numero_factura);
                    };
                    
                    dropdown.appendChild(item);
                });
                dropdown.style.display = 'block';
            })
            .catch(err => console.error('Error buscando facturas:', err));
    }, 300);
}

function cargarDatosFacturaAfectada(numeroFactura) {
    fetch('/api/facturas/detalles/' + encodeURIComponent(numeroFactura))
        .then(res => res.json())
        .then(data => {
            if (data.error) {
                alert("Error: " + data.error);
                return;
            }
            
            // Llenar datos del cliente
            const docTipoSelect = document.getElementById('factura-cliente-doc-tipo');
            if(docTipoSelect) docTipoSelect.value = data.cliente_doc_tipo;
            
            const docNum = document.getElementById('factura-cliente-doc-numero');
            if(docNum) docNum.value = data.cliente_doc_numero;
            
            const nombre = document.getElementById('factura-cliente-nombre');
            if(nombre) nombre.value = data.razon_social;
            
            const dir = document.getElementById('factura-cliente-direccion');
            if(dir) dir.value = data.direccion_fiscal;
            
            const tlf = document.getElementById('factura-cliente-telefono');
            if(tlf) tlf.value = data.telefono || '';
            
            const email = document.getElementById('factura-cliente-correo');
            if(email) email.value = data.email || '';

            // Llenar detalles de servicios
            const tbody = document.getElementById('tbody-servicios');
            if (tbody && data.detalles && data.detalles.length > 0) {
                tbody.innerHTML = '';
                data.detalles.forEach(det => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td><input type="text" class="input-tabla" value="${det.concepto || ''}"></td>
                        <td>
                            <select class="input-tabla concepto-select" onchange="onConceptoChange(this)">
                                <option value="flete" ${det.servicio_codigo === 'flete' ? 'selected' : ''}>Flete Envío Estándar</option>
                                <option value="franqueo" ${det.servicio_codigo === 'franqueo' ? 'selected' : ''}>Franqueo Postal</option>
                                <option value="gastos" ${det.servicio_codigo === 'gastos' ? 'selected' : ''}>Gastos administrativos</option>
                                <option value="otros" ${det.servicio_codigo === 'otros' ? 'selected' : ''}>Otros Servicios</option>
                            </select>
                        </td>
                        <td><input type="number" class="input-tabla cant-input" value="${det.cantidad}" min="1" step="0.01" oninput="calcularTotales()"></td>
                        <td><input type="number" class="input-tabla precio-input" value="${det.precio_unitario}" step="0.01" oninput="calcularTotales()"></td>
                        <td>
                            <select class="input-tabla alicuota-select" onchange="calcularTotales()">
                                <option value="E" ${det.alicuota_aplicada === 'E' ? 'selected' : ''}>Exento (E)</option>
                                <option value="G" ${det.alicuota_aplicada === 'G' ? 'selected' : ''}>General 16%</option>
                                <option value="R" ${det.alicuota_aplicada === 'R' ? 'selected' : ''}>Reducida 8%</option>
                                <option value="A" ${det.alicuota_aplicada === 'A' ? 'selected' : ''}>Ampliada 31%</option>
                            </select>
                        </td>
                        <td><input type="text" class="input-tabla monto-input" value="${det.monto_renglon}" readonly></td>
                        <td style="text-align: center;"><button type="button" class="btn-eliminar-fila" onclick="eliminarFila(this)"><i class="fas fa-trash"></i></button></td>
                    `;
                    tbody.appendChild(tr);
                });
                calcularTotales();
            }
        })
        .catch(err => console.error("Error cargando detalles de la factura:", err));
}

// Función para calcular la guía de envíos
function calcularGuia() {
    const cantidad = parseFloat(document.getElementById('guia-cantidad').value) || 1;
    const peso = parseFloat(document.getElementById('guia-peso').value) || 0;
    const largo = parseFloat(document.getElementById('guia-largo').value) || 0;
    const ancho = parseFloat(document.getElementById('guia-ancho').value) || 0;
    const alto = parseFloat(document.getElementById('guia-alto').value) || 0;
    const tarifa = parseFloat(document.getElementById('guia-tarifa').value) || 0;
    
    // Cálculos
    const peso_fisico = peso * cantidad;
    const peso_volumetrico = ((largo * ancho * alto) / 5000) * cantidad;
    
    // El peso facturable es el mayor entre el físico y el volumétrico.
    // Además, se establece un mínimo de 1 kg (muy común en agencias de encomienda reales).
    const peso_facturable = Math.max(peso_fisico, peso_volumetrico, 1);
    
    const subtotal = peso_facturable * tarifa; // en dólares
    
    // Actualizar interfaz
    document.getElementById('guia-peso-vol').value = peso_volumetrico.toFixed(2);
    document.getElementById('guia-subtotal').value = subtotal.toFixed(2);
}
window.toggleDireccionDestino = function() {
    const modalidad = document.getElementById('destinatario-modalidad');
    const campoDireccion = document.getElementById('destinatario-direccion');
    
    if (!campoDireccion || !modalidad) return;
    
    if (modalidad.value === 'domicilio') {
        campoDireccion.style.display = 'block';
        campoDireccion.style.gridColumn = '1 / -1';
        campoDireccion.style.width = '100%';
        campoDireccion.style.visibility = 'visible';
        campoDireccion.required = true;
    } else {
        campoDireccion.style.display = 'none';
        campoDireccion.style.gridColumn = '1 / -1';
        campoDireccion.required = false;
        campoDireccion.value = '';
    }
}

async function generarGuiaPDF() {
    // Validar form
    const form = document.getElementById('form-guia-envios');
    if (!form.checkValidity()) {
        form.reportValidity();
        return;
    }

    const cantidad_cajas_val = parseInt(document.getElementById('guia-cantidad').value) || 1;
    const peso_unitario = parseFloat(document.getElementById('guia-peso').value) || 0;
    const peso_fisico_total = peso_unitario * cantidad_cajas_val;
    const peso_vol_total = parseFloat(document.getElementById('guia-peso-vol').value) || 0;
    const peso_facturable_final = Math.max(peso_fisico_total, peso_vol_total, 1);

    // Recolectar datos
    const data = {
        remitente_tipo: document.getElementById('remitente-tipo').value,
        remitente_doc_tipo: document.getElementById('remitente-doc-tipo').value,
        remitente_doc_numero: document.getElementById('remitente-doc-numero').value,
        remitente_nombre: document.getElementById('remitente-nombre').value,
        remitente_telefono: document.getElementById('remitente-tlf').value,
        remitente_direccion: document.getElementById('remitente-direccion').value,
        
        destinatario_doc_tipo: document.getElementById('destinatario-doc-tipo').value,
        destinatario_doc_numero: document.getElementById('destinatario-doc-numero').value,
        destinatario_nombre: document.getElementById('destinatario-nombre').value,
        destinatario_telefono: document.getElementById('destinatario-tlf').value,
        modalidad_entrega: document.getElementById('destinatario-modalidad').value,
        destinatario_direccion: document.getElementById('destinatario-direccion').value,
        
        tipo_envio: document.getElementById('guia-tipo').value,
        cantidad_cajas: cantidad_cajas_val,
        peso_fisico: peso_fisico_total,
        largo: parseFloat(document.getElementById('guia-largo').value) || 0,
        ancho: parseFloat(document.getElementById('guia-ancho').value) || 0,
        alto: parseFloat(document.getElementById('guia-alto').value) || 0,
        peso_volumetrico: peso_vol_total,
        peso_facturable: peso_facturable_final,
        descripcion_contenido: document.getElementById('guia-descripcion').value,
        valor_declarado: parseFloat(document.getElementById('guia-valor').value) || 0,
        cobro_destino: document.getElementById('check-cobro-destino').checked,
        tarifa_kilo: parseFloat(document.getElementById('guia-tarifa').value) || 0,
        
        subtotal: parseFloat(document.getElementById('guia-subtotal').value) || 0,
        iva: 0,
        total_pagar: 0
    };

    try {
        const response = await fetch('/api/guias', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        if (!response.ok) throw new Error("Error guardando la guía");
        const result = await response.json();
        
        await generarPDFDoc(data, result.numero_guia);
        alert("Guía generada y guardada exitosamente. N° " + result.numero_guia);
        
        form.reset();
        calcularGuia();

        if (data.peso_fisico > data.peso_volumetrico) {
            prepararFacturaDesdeGuia(data, result.numero_guia);
        } else {
            cerrarGuiaEnvios();
        }
    } catch (error) {
        console.error(error);
        alert("Hubo un error al procesar la guía.");
    }
}

function obtenerBase64ImagenLogo(url) {
    return new Promise((resolve, reject) => {
        let img = new Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
            let canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            let ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = error => reject(error);
        img.src = url;
    });
}

async function generarPDFDoc(data, numeroGuia) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    // Configuración de fuentes y colores
    doc.setFont("helvetica");
    
    // Encabezado Fiscal
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("Logística y Envíos Royal Trix, C.A.", 105, 20, null, null, "center");
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("Nombre Comercial: Royal Trix", 105, 26, null, null, "center");
    doc.text("RIF: J-50148293-8", 105, 31, null, null, "center");
    doc.text("Avenida Las Industrias, Manzana B, Galpón 4, Zona Industrial I", 105, 36, null, null, "center");
    doc.text("Barquisimeto, Estado Lara. Zona Postal 3001.", 105, 41, null, null, "center");
    doc.text("Teléfono: 0251-555-4321 | Correo: administracion@royaltrix.com.ve", 105, 46, null, null, "center");
    
    // Línea separadora
    doc.setLineWidth(0.5);
    doc.line(14, 50, 196, 50);
    
    // Número de Guía y Fecha
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(`GUÍA DE ENVÍO N° ${String(numeroGuia).padStart(6, '0')}`, 14, 60);
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    const fecha = new Date().toLocaleString('es-VE');
    doc.text(`Fecha de Emisión: ${fecha}`, 130, 60);
    
    // Datos del Remitente
    doc.setFont("helvetica", "bold");
    doc.text("Datos del Remitente:", 14, 70);
    doc.setFont("helvetica", "normal");
    doc.text(`Nombre/Razón Social: ${data.remitente_nombre}`, 14, 76);
    doc.text(`Doc: ${data.remitente_doc_tipo}-${data.remitente_doc_numero}`, 14, 81);
    doc.text(`Teléfono: ${data.remitente_telefono}`, 14, 86);
    doc.text(`Dirección: ${data.remitente_direccion}`, 14, 91);
    
    // Datos del Destinatario
    doc.setFont("helvetica", "bold");
    doc.text("Datos del Destinatario:", 110, 70);
    doc.setFont("helvetica", "normal");
    doc.text(`Nombre/Razón Social: ${data.destinatario_nombre}`, 110, 76);
    doc.text(`Doc: ${data.destinatario_doc_tipo}-${data.destinatario_doc_numero}`, 110, 81);
    doc.text(`Teléfono: ${data.destinatario_telefono}`, 110, 86);
    doc.text(`Modalidad: ${data.modalidad_entrega === 'domicilio' ? 'Entrega a Domicilio' : 'Retiro en Agencia'}`, 110, 91);
    if(data.modalidad_entrega === 'domicilio') {
        doc.text(`Dirección: ${data.destinatario_direccion}`, 110, 96);
    }
    
    // Detalles del Paquete
    doc.autoTable({
        startY: 105,
        head: [['Cant', 'Tipo', 'Contenido', 'Peso Fís.', 'Medidas (cm)', 'Peso Vol.', 'Val. Declarado']],
        body: [
            [
                data.cantidad_cajas,
                data.tipo_envio,
                data.descripcion_contenido,
                `${data.peso_fisico.toFixed(2)} kg`,
                `${data.largo}x${data.ancho}x${data.alto}`,
                `${data.peso_volumetrico.toFixed(2)} kg`,
                `USD ${data.valor_declarado.toFixed(2)}`
            ]
        ],
        theme: 'grid',
        headStyles: { fillColor: [44, 62, 80] }
    });
    
    let finalY = doc.lastAutoTable.finalY + 10;
    
    // Costos
    doc.setFont("helvetica", "bold");
    doc.text("Detalle de Facturación:", 14, finalY);
    
    doc.autoTable({
        startY: finalY + 5,
        margin: { left: 100 },
        body: [
            ['Peso Facturable:', `${data.peso_facturable.toFixed(2)} kg`],
            ['Tarifa por Kilo:', `USD ${data.tarifa_kilo.toFixed(2)}`],
            ['Subtotal (Base Imponible):', `USD ${data.subtotal.toFixed(2)}`]
        ],
        theme: 'plain',
        styles: { halign: 'right' },
        columnStyles: { 0: { fontStyle: 'bold' } }
    });
    
    // Cobro a destino
    if(data.cobro_destino) {
        doc.setFontSize(14);
        doc.setTextColor(255, 0, 0);
        doc.text("*** COBRO EN DESTINO ***", 105, doc.lastAutoTable.finalY + 15, null, null, "center");
        doc.setTextColor(0, 0, 0);
    }
    
    // Logo al final de la guía
    try {
        const logo = await obtenerBase64ImagenLogo('logo2.png');
        let logoY = doc.lastAutoTable.finalY + 25;
        if(data.cobro_destino) logoY += 15;
        doc.addImage(logo, 'PNG', 80, logoY, 50, 50);
    } catch(e) {
        console.error("Error cargando logo en PDF de Guia:", e);
    }

    // Pie de página
    doc.setFontSize(8);
    doc.setFont("helvetica", "italic");
    doc.text("Actividad Económica: 5310 - Gracias por confiar en nosotros.", 105, 285, null, null, "center");

    doc.save(`Guia_RoyalTrix_${String(numeroGuia).padStart(6, '0')}.pdf`);
}

function prepararFacturaDesdeGuia(data, numeroGuia) {
    // 0. Preparar la vista (limpia e inicializa el panel de facturación)
    abrirFacturacion();

    // 1. Determinar cliente según cobro a destino
    const cliente = data.cobro_destino ? {
        doc_tipo: data.destinatario_doc_tipo,
        doc_numero: data.destinatario_doc_numero,
        nombre: data.destinatario_nombre,
        direccion: data.destinatario_direccion || 'No especificada',
        telefono: data.destinatario_telefono || ''
    } : {
        doc_tipo: data.remitente_doc_tipo,
        doc_numero: data.remitente_doc_numero,
        nombre: data.remitente_nombre,
        direccion: data.remitente_direccion,
        telefono: data.remitente_telefono || ''
    };

    // 2. Llenar datos en el formulario de factura
    const docTipoSelect = document.getElementById('factura-cliente-doc-tipo');
    const docNumInput = document.getElementById('factura-cliente-doc-numero');
    const nombreInput = document.getElementById('factura-cliente-nombre');
    const direccionInput = document.getElementById('factura-cliente-direccion');
    const telefonoInput = document.getElementById('factura-cliente-telefono');
    const correoInput = document.getElementById('factura-cliente-correo');
    
    if (docTipoSelect) docTipoSelect.value = cliente.doc_tipo;
    if (docNumInput) docNumInput.value = cliente.doc_numero;
    if (nombreInput) nombreInput.value = cliente.nombre;
    if (direccionInput) direccionInput.value = cliente.direccion;
    if (telefonoInput) telefonoInput.value = cliente.telefono;
    if (correoInput) correoInput.value = ''; // Guía no tiene correo, dejar en blanco o llenar manual

    // Condición de pago
    const condicionPago = document.getElementById('condicion-pago');
    if (condicionPago) {
        condicionPago.value = data.cobro_destino ? 'cod' : 'contado';
    }

    // 3. Obtener la tasa BCV (solo para forzar recalculación de los totales a Bs)
    const tasaInput = document.getElementById('tasa-bcv');
    const tasaBcv = parseFloat(tasaInput && tasaInput.value ? tasaInput.value : 1);

    // 4. Reemplazar la tabla de servicios con el ítem de la guía (Manteniendo valores en USD)
    const tbody = document.getElementById('tbody-servicios');
    if (tbody) {
        tbody.innerHTML = ''; // Eliminar filas anteriores
        
        const newRow = document.createElement('tr');
        newRow.innerHTML = `
            <td><input type="text" class="input-tabla" value="GUIA-${String(numeroGuia).padStart(6, '0')}"></td>
            <td>
                <select class="input-tabla concepto-select" onchange="onConceptoChange(this)">
                    <option value="flete" selected>Flete Envío Estándar</option>
                    <option value="franqueo">Franqueo Postal</option>
                    <option value="gastos">Gastos administrativos</option>
                    <option value="otros">Otros Servicios</option>
                </select>
            </td>
            <td><input type="number" class="input-tabla cant-input" value="${data.peso_facturable}" min="1" step="0.01" oninput="calcularTotales()"></td>
            <td><input type="number" class="input-tabla precio-input" value="${data.tarifa_kilo.toFixed(2)}" step="0.01" oninput="calcularTotales()"></td>
            <td>
                <select class="input-tabla alicuota-select" onchange="calcularTotales()">
                    <option value="E">Exento (E)</option>
                    <option value="G" selected>General 16%</option>
                    <option value="R">Reducida 8%</option>
                    <option value="A">Ampliada 31%</option>
                </select>
            </td>
            <td><input type="text" class="input-tabla monto-input" value="${data.subtotal.toFixed(2)}" readonly></td>
            <td style="text-align: center;"><button type="button" class="btn-eliminar-fila" onclick="eliminarFila(this)"><i class="fas fa-trash"></i></button></td>
        `;
        tbody.appendChild(newRow);
    }
    
    // 5. Calcular totales del formulario de factura
    calcularTotales();
}

async function procesarFactura() {
    const cliente = {
        tipo_documento: document.getElementById('factura-cliente-doc-tipo').value,
        numero_documento: document.getElementById('factura-cliente-doc-numero').value,
        razon_social: document.getElementById('factura-cliente-nombre').value,
        direccion_fiscal: document.getElementById('factura-cliente-direccion').value,
        telefono: document.getElementById('factura-cliente-telefono') ? document.getElementById('factura-cliente-telefono').value : '',
        email: document.getElementById('factura-cliente-correo') ? document.getElementById('factura-cliente-correo').value : ''
    };

    const tasaBcvInput = parseFloat(document.getElementById('tasa-bcv').value) || 1;

    const detalles = [];
    const rows = document.querySelectorAll('#tbody-servicios tr');
    rows.forEach(row => {
        const p_unit_usd = parseFloat(row.querySelector('.precio-input').value) || 0;
        const m_renglon_usd = parseFloat(row.querySelector('.monto-input').value) || 0;
        detalles.push({
            codigo: row.querySelector('.input-tabla').value || '',
            concepto: row.querySelector('.concepto-select').value,
            cantidad: parseFloat(row.querySelector('.cant-input').value) || 0,
            precio_unitario: p_unit_usd * tasaBcvInput,
            alicuota_aplicada: row.querySelector('.alicuota-select').value,
            monto_renglon: m_renglon_usd * tasaBcvInput
        });
    });

    const modalidadPago = document.getElementById('modalidad-pago').value;
    const esDivisas = modalidadPago === 'divisas';

    // Función auxiliar para extraer el número real sin texto de " Bs." o " USD"
    const extr = (id) => {
        const val = document.getElementById(id).value;
        return parseFloat(val.replace(/[^\d.-]/g, '')) || 0;
    };

    const totales = {
        subtotal_exento: extr('tot-exento'),
        subtotal_base: extr('tot-base'),
        monto_iva: extr('tot-iva'),
        monto_franqueo: extr('tot-franqueo'),
        monto_igtf: extr('tot-igtf'),
        total_documento: extr('tot-final'),
        es_divisas: esDivisas
    };

    const guiaIdInput = document.querySelector('#tbody-servicios .input-tabla[value^="GUIA-"]');
    const guiaIdStr = guiaIdInput ? guiaIdInput.value.replace('GUIA-', '') : null;
    const guiaId = guiaIdStr ? parseInt(guiaIdStr, 10) : null;

    const payload = {
        tipo_documento: document.getElementById('tipo-documento').value,
        factura_afectada_numero: document.getElementById('factura-afectada') ? document.getElementById('factura-afectada').value : null,
        motivo: document.getElementById('motivo-nota') ? document.getElementById('motivo-nota').value : null,
        condicion_pago: document.getElementById('condicion-pago').value,
        modalidad_pago: modalidadPago,
        actividad_economica: "5310", // Hardcoded temporalmente como en el UI
        tasa_bcv: parseFloat(document.getElementById('tasa-bcv').value) || 1,
        guia_id: guiaId,
        cliente,
        detalles,
        totales
    };

    try {
        const response = await fetch('/api/facturas', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        
        const data = await response.json();
        
        if (response.ok) {
            alert('Factura Procesada Exitosamente. Nro: ' + data.numero_factura);
            payload.numero_factura = data.numero_factura;
            payload.numero_control = data.numero_control;
            payload.fecha_emision = data.fecha_emision;
            payload.qr_data = data.qr_data;
            payload.firma_digital = data.firma_digital;
            
            await generarFacturaPDF(payload);
            cerrarFacturacion();
        } else {
            alert('Error al procesar: ' + data.error);
        }
    } catch (err) {
        console.error('Error:', err);
        alert('Error de conexión al procesar la factura.');
    }
}

async function generarFacturaPDF(data) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    try {
        const logo = await obtenerBase64ImagenLogo('logo2.png');
        doc.addImage(logo, 'PNG', 14, 15, 30, 30);
    } catch(e) {
        console.error("Error cargando logo en Factura:", e);
    }
    
    // Encabezado derecho
    doc.setFontSize(10);
    const fechaObj = new Date(data.fecha_emision);
    const fechaStr = fechaObj.toLocaleDateString('es-VE', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const horaStr = fechaObj.toLocaleTimeString('es-VE');
    
    const isNota = data.tipo_documento !== 'factura';
    let tipoLabel = 'FACTURA FISCAL';
    if (isNota) tipoLabel = data.tipo_documento === 'nota_credito' ? 'NOTA DE CRÉDITO' : 'NOTA DE DÉBITO';
    
    doc.text(tipoLabel, 130, 20);
    doc.text(`Nro. Documento: ${data.numero_factura}`, 130, 25);
    doc.text(`Nro. Control: ${data.numero_control}`, 130, 30);
    doc.text(`Fecha de Emisión: ${fechaStr}`, 130, 35);
    doc.text(`Hora de Emisión: ${horaStr}`, 130, 40);
    doc.text(`Condición de Pago: ${data.condicion_pago.toUpperCase()}`, 130, 45);
    doc.text(`Método de Pago: ${data.modalidad_pago === 'divisas' ? 'DIVISAS' : 'BOLÍVARES'}`, 130, 50);
    doc.text(`Código de Actividad: ${data.actividad_economica}`, 130, 55);
    doc.text(`Tasa BCV: Bs. ${data.tasa_bcv.toFixed(4)}`, 130, 60);
    
    // Subtítulo (Datos Cliente)
    doc.setFontSize(10);
    doc.text(`Cliente: ${data.cliente.razon_social}`, 14, 65);
    doc.text(`RIF/C.I: ${data.cliente.tipo_documento}-${data.cliente.numero_documento}`, 14, 70);
    
    // Manejo de saltos de línea para la dirección
    const direccionLineas = doc.splitTextToSize(`Dirección: ${data.cliente.direccion_fiscal}`, 100);
    doc.text(direccionLineas, 14, 75);
    
    // Calculamos el espacio vertical (aprox 4.5 pts por línea)
    let nextY = 75 + (direccionLineas.length * 4.5);
    
    let contacto = [];
    if (data.cliente.telefono) contacto.push(`Tel: ${data.cliente.telefono}`);
    if (data.cliente.email) contacto.push(`Correo: ${data.cliente.email}`);
    
    if (contacto.length > 0) {
        doc.text(contacto.join(' | '), 14, nextY);
        nextY += 5;
    }
    
    if (isNota) {
        doc.setFont("helvetica", "bold");
        doc.text(`Afecta a la Factura Nro: ${data.factura_afectada_numero}`, 14, nextY);
        nextY += 5;
        doc.setFont("helvetica", "normal");
        const motivoLineas = doc.splitTextToSize(`Motivo: ${data.motivo}`, 100);
        doc.text(motivoLineas, 14, nextY);
        nextY += (motivoLineas.length * 4.5) + 2;
    }
    
    // Tabla
    const tableData = data.detalles.map(d => [
        d.codigo || '-',
        d.concepto === 'flete' ? 'Flete Envío Estándar' : (d.concepto === 'franqueo' ? 'Franqueo Postal' : d.concepto),
        d.cantidad.toFixed(2),
        d.precio_unitario.toFixed(2),
        d.alicuota_aplicada,
        d.monto_renglon.toFixed(2)
    ]);
    
    const moneda = 'Bs.'; // Según SENIAT, la factura fiscal debe ir expresada en moneda nacional.
    
    const tableStartY = Math.max(90, nextY + 8);

    doc.autoTable({
        startY: tableStartY,
        head: [['Cod / Nro. Guía', 'Concepto', 'Cant.', `Precio Unit.`, 'Alícuota', `Monto`]],
        body: tableData,
        theme: 'striped',
        styles: { fontSize: 9 }
    });
    
    // Totales abajo a la derecha
    const finalY = doc.lastAutoTable.finalY + 10;
    
    doc.autoTable({
        startY: finalY,
        margin: { left: 90 },
        body: [
            [`Subtotal Exento ${moneda}:`, data.totales.subtotal_exento.toFixed(2)],
            [`Subtotal Gravable ${moneda}:`, data.totales.subtotal_base.toFixed(2)],
            [`IVA (16.0%) ${moneda}:`, data.totales.monto_iva.toFixed(2)],
            [`Franqueo Postal (E) ${moneda}:`, data.totales.monto_franqueo.toFixed(2)],
            [`Total sin IGTF ${moneda}:`, (data.totales.total_documento - data.totales.monto_igtf).toFixed(2)],
            [`IGTF (3.0%) ${moneda}:`, data.totales.monto_igtf.toFixed(2)],
            [`TOTAL ${moneda}:`, data.totales.total_documento.toFixed(2)]
        ],
        theme: 'plain',
        styles: { halign: 'right', fontSize: 10 },
        columnStyles: { 0: { fontStyle: 'bold' } }
    });
    
    // Pie de página y Código QR
    const pageHeight = doc.internal.pageSize.height;
    
    if (data.qr_data) {
        try {
            // Generar QR en base64
            const qrBase64 = await QRCode.toDataURL(data.qr_data, { margin: 1, width: 100 });
            // Agregar al PDF en la parte inferior izquierda (x: 14, y: pageHeight - 35, width: 25, height: 25)
            doc.addImage(qrBase64, 'PNG', 14, pageHeight - 35, 25, 25);
            
            // Agregar un texto pequeño con la firma o identificador debajo del QR
            doc.setFontSize(6);
            doc.text(`Firma Digital: ${data.firma_digital ? data.firma_digital.substring(0, 30) + '...' : ''}`, 14, pageHeight - 8);
        } catch (e) {
            console.error("Error generando QR para el PDF:", e);
        }
    }
    
    doc.setFontSize(8);
    // Movemos este texto un poco más a la derecha para que no choque con el QR
    doc.text("Sujeto a retención y cobro según Providencia Administrativa vigente del SENIAT.", 42, pageHeight - 15);
    
    doc.save(`Factura_${data.numero_factura}.pdf`);
}

// --- GESTIÓN DE USUARIOS ---
function abrirUsuarios() {
    cerrarTodosLosPaneles();
    const panel = document.getElementById('ventana-usuarios');
    if(panel) panel.classList.add('activo');
    
    const sidebar = document.getElementById('sidebar-menu');
    if (sidebar && sidebar.classList.contains('active')) {
        sidebar.classList.remove('active');
    }
    
    cargarUsuarios();
}

function cerrarUsuarios() {
    const panel = document.getElementById('ventana-usuarios');
    if(panel) panel.classList.remove('activo');
}

function cargarUsuarios() {
    fetch('/api/usuarios')
        .then(res => res.json())
        .then(data => {
            const tbody = document.getElementById('tbody-usuarios');
            if (!tbody) return;
            tbody.innerHTML = '';
            
            data.forEach(user => {
                const tr = document.createElement('tr');
                const rolHTML = user.rol === 'admin' 
                    ? `<span class="col-tipo font-bold" style="color: var(--color-dorado);">ADMIN</span>` 
                    : `<span class="col-tipo font-bold" style="color: var(--color-fuerte-2);">FACTURADOR</span>`;
                tr.innerHTML = `
                    <td>${user.username}</td>
                    <td>${user.nombre_completo}</td>
                    <td>${rolHTML}</td>
                    <td style="font-weight: bold; ${user.activo ? 'color: green;' : 'color: red;'}">${user.activo ? 'ACTIVO' : 'INACTIVO'}</td>
                `;
                tbody.appendChild(tr);
            });
        })
        .catch(err => console.error("Error cargando usuarios:", err));
}

function inicializarEventosUsuarios() {
    const formUsuario = document.getElementById('form-crear-usuario');
    if (formUsuario && !formUsuario.hasAttribute('data-event-attached')) {
        formUsuario.setAttribute('data-event-attached', 'true');
        formUsuario.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const username = document.getElementById('nuevo-username').value;
            const password = document.getElementById('nuevo-password').value;
            const nombre = document.getElementById('nuevo-nombre').value;
            const rol = document.getElementById('nuevo-rol').value;
            
            try {
                const response = await fetch('/api/usuarios', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, password, nombre_completo: nombre, rol })
                });
                
                const data = await response.json();
                
                if (response.ok) {
                    alert(data.message);
                    formUsuario.reset();
                    cargarUsuarios(); // Recargar la tabla
                } else {
                    alert(data.error || 'Error al crear usuario');
                }
            } catch (err) {
                console.error("Error:", err);
                alert("Hubo un problema comunicándose con el servidor.");
            }
        });
    }
}

function configurarAutocompletadoCliente(inputIdPrefix) {
    const docInput = document.getElementById(`${inputIdPrefix}-doc-numero`);
    if (!docInput) return;

    docInput.addEventListener('input', async () => {
        let doc = docInput.value.trim();
        // Remove points and dashes just in case
        doc = doc.replace(/[^0-9]/g, '');
        if (doc.length < 4) return; 

        try {
            const response = await fetch(`/api/clientes/buscar/${doc}`);
            if (response.ok) {
                const cliente = await response.json();
                
                const tipoSelect = document.getElementById(`${inputIdPrefix}-doc-tipo`);
                const nombreInput = document.getElementById(`${inputIdPrefix}-nombre`);
                const tlfInput = document.getElementById(`${inputIdPrefix}-tlf`);
                const dirInput = document.getElementById(`${inputIdPrefix}-direccion`);
                const correoInput = document.getElementById(`${inputIdPrefix}-correo`);
                
                const tipoClienteSelect = document.getElementById(`${inputIdPrefix}-tipo`);
                
                if (tipoSelect && cliente.tipo_documento) tipoSelect.value = cliente.tipo_documento;
                if (nombreInput && cliente.razon_social) nombreInput.value = cliente.razon_social;
                if (tlfInput && cliente.telefono) tlfInput.value = cliente.telefono;
                if (dirInput && cliente.direccion_fiscal) dirInput.value = cliente.direccion_fiscal;
                if (correoInput && cliente.email) correoInput.value = cliente.email;
                
                if (tipoClienteSelect && cliente.tipo_documento) {
                    if (cliente.tipo_documento === 'V' || cliente.tipo_documento === 'E') {
                        tipoClienteSelect.value = 'natural';
                    } else {
                        tipoClienteSelect.value = 'juridico';
                    }
                }
            }
        } catch (error) {
            console.error('Error al buscar cliente:', error);
        }
    });
}

function inicializarEventosAdicionales() {
    configurarAutocompletadoCliente('remitente');
    configurarAutocompletadoCliente('destinatario');
    configurarAutocompletadoCliente('factura-cliente');
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        inicializarEventosUsuarios();
        inicializarEventosAdicionales();
    });
} else {
    inicializarEventosUsuarios();
    inicializarEventosAdicionales();
}
